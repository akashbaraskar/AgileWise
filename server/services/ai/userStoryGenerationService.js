const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory, formatUserStoryDescription } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const AppError = require('../../utils/AppError');
const { userStoryGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  USER_STORY_SYSTEM_INSTRUCTION,
  buildUserStoryGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const USER_STORY_ITEM_PROPERTIES = {
  epicCode: { type: Type.STRING },
  title: { type: Type.STRING },
  userRole: { type: Type.STRING },
  goal: { type: Type.STRING },
  businessBenefit: { type: Type.STRING },
  relatedRequirementCodes: {
    type: Type.ARRAY,
    items: { type: Type.STRING },
  },
  suggestedPriority: {
    type: Type.STRING,
    enum: ['must', 'should', 'could', 'wont'],
  },
  estimatedStoryPoints: {
    type: Type.INTEGER,
    nullable: true,
  },
};

const USER_STORY_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['stories'],
  properties: {
    stories: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'epicCode',
          'title',
          'userRole',
          'goal',
          'businessBenefit',
          'relatedRequirementCodes',
          'suggestedPriority',
          'estimatedStoryPoints',
        ],
        properties: USER_STORY_ITEM_PROPERTIES,
      },
    },
  },
};

const USER_STORY_REFINEMENT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['stories'],
  properties: {
    stories: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'action',
          'epicCode',
          'title',
          'userRole',
          'goal',
          'businessBenefit',
          'relatedRequirementCodes',
          'suggestedPriority',
          'estimatedStoryPoints',
        ],
        properties: {
          action: { type: Type.STRING, enum: ['create', 'update'] },
          targetStoryCode: { type: Type.STRING, nullable: true },
          ...USER_STORY_ITEM_PROPERTIES,
        },
      },
    },
  },
};

function populateStory(storyId) {
  return UserStory.findById(storyId)
    .populate('epicId', 'code title approvalStatus')
    .populate('relatedRequirementIds', 'code title status')
    .populate('createdBy', 'name email')
    .lean();
}

/**
 * Generates User Stories strictly from approved Epics and their linked Requirements.
 * Supports optional additionalInput refinement while preserving existing Epic/Requirement
 * relationships, story IDs, and linked Acceptance Criteria.
 */
async function generateUserStories(
  project,
  userId,
  {
    epicIds = [],
    mode = 'append',
    confirmReplace = false,
    additionalInput = '',
    confirmOverwriteApproved = false,
  } = {}
) {
  const trimmedInput = String(additionalInput || '').trim();
  const isRefinement = Boolean(trimmedInput);

  const epicFilter = { projectId: project._id };
  if (Array.isArray(epicIds) && epicIds.length > 0) {
    epicFilter._id = { $in: epicIds };
  } else {
    epicFilter.approvalStatus = 'approved';
  }

  const candidateEpics = await Epic.find(epicFilter)
    .populate('relatedRequirementIds', 'code title rawText sourceType category stakeholderInfo additionalNotes')
    .sort({ createdAt: 1 })
    .lean();

  if (Array.isArray(epicIds) && epicIds.length > 0) {
    if (candidateEpics.length !== epicIds.length) {
      throw new AppError('One or more specified epics were not found in this project.', 404, 'EPIC_NOT_FOUND');
    }
    const unapproved = candidateEpics.filter((e) => e.approvalStatus !== 'approved');
    if (unapproved.length > 0) {
      throw new AppError(
        `Cannot generate user stories from unapproved epics (${unapproved.map((e) => e.code).join(', ')}). Approve epics first.`,
        400,
        'UNAPPROVED_EPIC_FORBIDDEN'
      );
    }
  }

  if (candidateEpics.length === 0) {
    throw new AppError(
      'At least one approved epic is required before generating user stories.',
      400,
      'APPROVED_EPICS_REQUIRED'
    );
  }

  if (!isRefinement && mode === 'replace_all' && !confirmReplace) {
    throw new AppError(
      'Explicit confirmation is required before replacing existing user stories.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const targetEpicIds = candidateEpics.map((e) => e._id);
  const [plan, requirements, existingStoriesForRefinement, existingCriteriaForRefinement] =
    await Promise.all([
      ProjectPlan.findOne({ projectId: project._id }).lean(),
      Requirement.find({
        projectId: project._id,
        status: { $ne: 'rejected' },
      }).lean(),
      isRefinement
        ? UserStory.find({ projectId: project._id })
            .populate('epicId', 'code title approvalStatus')
            .populate('relatedRequirementIds', 'code title')
            .sort({ createdAt: 1 })
            .lean()
        : Promise.resolve([]),
      isRefinement
        ? AcceptanceCriteria.find({ projectId: project._id })
            .populate('userStoryId', 'code')
            .sort({ order: 1, createdAt: 1 })
            .lean()
        : Promise.resolve([]),
    ]);

  const epicByCode = new Map(candidateEpics.map((e) => [e.code.toUpperCase(), e]));
  const reqByCode = new Map(requirements.map((r) => [r.code.toUpperCase(), r]));
  const scopeKey =
    epicIds.length > 0
      ? `epics:${[...epicIds].map(String).sort().join(',')}`
      : 'project';

  const prompt = buildUserStoryGenerationPrompt({
    project,
    plan,
    approvedEpics: candidateEpics,
    requirements,
    existingStories: existingStoriesForRefinement,
    existingCriteria: existingCriteriaForRefinement,
    additionalInput: trimmedInput,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'user_story_generation',
    scopeKey,
    systemInstruction: USER_STORY_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: isRefinement
      ? USER_STORY_REFINEMENT_GEMINI_SCHEMA
      : USER_STORY_GEMINI_SCHEMA,
    zodSchema: userStoryGenerationResponseSchema,
    contextLabel: 'User story generation',
    inputSummary: {
      epicCount: candidateEpics.length,
      epicCodes: candidateEpics.map((e) => e.code),
      mode: isRefinement ? 'refine_with_input' : mode,
      hasAdditionalInput: isRefinement,
      existingStoryCount: existingStoriesForRefinement.length,
      existingCriteriaCount: existingCriteriaForRefinement.length,
    },
    testContext: {
      projectId: String(project._id),
      approvedEpics: candidateEpics,
      requirements,
      existingStories: existingStoriesForRefinement,
      existingCriteria: existingCriteriaForRefinement,
      additionalInput: trimmedInput,
    },
    persistFn: async (validated, log) => {
      if (!isRefinement && mode === 'replace_unapproved') {
        const unapprovedStories = await UserStory.find({
          projectId: project._id,
          epicId: { $in: targetEpicIds },
          approvalStatus: { $ne: 'approved' },
        })
          .select('_id')
          .lean();
        const unapprovedIds = unapprovedStories.map((s) => s._id);
        if (unapprovedIds.length > 0) {
          await AcceptanceCriteria.deleteMany({
            projectId: project._id,
            userStoryId: { $in: unapprovedIds },
          });
          await UserStory.deleteMany({ _id: { $in: unapprovedIds } });
        }
      } else if (!isRefinement && mode === 'replace_all' && confirmReplace) {
        const storyIds = (
          await UserStory.find({
            projectId: project._id,
            epicId: { $in: targetEpicIds },
          })
            .select('_id')
            .lean()
        ).map((s) => s._id);
        if (storyIds.length > 0) {
          await AcceptanceCriteria.deleteMany({
            projectId: project._id,
            userStoryId: { $in: storyIds },
          });
          await UserStory.deleteMany({ _id: { $in: storyIds } });
        }
      }

      const [existingStories, allCriteria] = await Promise.all([
        UserStory.find(
          isRefinement
            ? { projectId: project._id }
            : { projectId: project._id, epicId: { $in: targetEpicIds } }
        )
          .populate('epicId', 'code title')
          .lean(),
        isRefinement
          ? AcceptanceCriteria.find({ projectId: project._id }).select('_id userStoryId').lean()
          : Promise.resolve([]),
      ]);

      const existingByCode = new Map(
        existingStories.map((s) => [String(s.code || '').trim().toUpperCase(), s])
      );
      const existingTitleMap = new Map(
        existingStories.map((s) => [
          `${String(s.epicId?._id || s.epicId)}::${s.title.trim().toLowerCase()}`,
          String(s._id),
        ])
      );
      const criteriaCountByStory = new Map();
      for (const ac of allCriteria) {
        const sId = String(ac.userStoryId);
        criteriaCountByStory.set(sId, (criteriaCountByStory.get(sId) || 0) + 1);
      }

      const createdStories = [];
      const updatedStories = [];
      const proposedUpdates = [];
      let skippedDuplicatesCount = 0;

      for (const item of validated.stories) {
        const linkedReqIds = Array.from(
          new Set(
            (item.relatedRequirementCodes || [])
              .map((c) => reqByCode.get(String(c).trim().toUpperCase())?._id)
              .filter(Boolean)
              .map((id) => String(id))
          )
        );

        const targetCodeKey = String(item.targetStoryCode || '').trim().toUpperCase();
        const existingTarget =
          isRefinement && item.action === 'update' && targetCodeKey
            ? existingByCode.get(targetCodeKey)
            : null;

        if (existingTarget) {
          const preservedEpicId = String(existingTarget.epicId?._id || existingTarget.epicId);
          const existingReqIds = (existingTarget.relatedRequirementIds || []).map((r) =>
            String(r._id || r)
          );
          const mergedReqIds = Array.from(new Set([...existingReqIds, ...linkedReqIds]));
          const nextTitle = item.title.trim();
          const dedupeKey = `${preservedEpicId}::${nextTitle.toLowerCase()}`;
          const collidingId = existingTitleMap.get(dedupeKey);
          if (collidingId && collidingId !== String(existingTarget._id)) {
            skippedDuplicatesCount += 1;
            continue;
          }

          const nextUserRole = item.userRole.trim();
          const nextGoal = item.goal.trim();
          const nextBenefit = item.businessBenefit.trim();
          const nextDescription = formatUserStoryDescription(nextUserRole, nextGoal, nextBenefit);
          const nextPriority = item.suggestedPriority || existingTarget.suggestedPriority || 'should';
          const nextPoints =
            item.estimatedStoryPoints !== undefined && item.estimatedStoryPoints !== null
              ? item.estimatedStoryPoints
              : existingTarget.estimatedStoryPoints ?? null;

          const contentChanged =
            nextTitle !== existingTarget.title ||
            nextUserRole !== existingTarget.userRole ||
            nextGoal !== existingTarget.goal ||
            nextBenefit !== existingTarget.businessBenefit;
          const metaChanged =
            nextPriority !== existingTarget.suggestedPriority ||
            nextPoints !== (existingTarget.estimatedStoryPoints ?? null) ||
            mergedReqIds.length !== existingReqIds.length;

          if (!contentChanged && !metaChanged) {
            continue;
          }

          const criteriaCount = criteriaCountByStory.get(String(existingTarget._id)) || 0;
          const isProtected =
            existingTarget.approvalStatus === 'approved' ||
            existingTarget.generationStatus === 'edited' ||
            criteriaCount > 0;

          if (isProtected && !confirmOverwriteApproved) {
            proposedUpdates.push({
              storyId: String(existingTarget._id),
              code: existingTarget.code,
              epicId: preservedEpicId,
              epicCode: existingTarget.epicId?.code || '',
              approvalStatus: existingTarget.approvalStatus,
              generationStatus: existingTarget.generationStatus,
              hasAcceptanceCriteria: criteriaCount > 0,
              criteriaCount,
              current: {
                title: existingTarget.title,
                userRole: existingTarget.userRole,
                goal: existingTarget.goal,
                businessBenefit: existingTarget.businessBenefit,
                description: existingTarget.description,
                suggestedPriority: existingTarget.suggestedPriority || 'should',
                estimatedStoryPoints: existingTarget.estimatedStoryPoints ?? null,
              },
              proposed: {
                title: nextTitle,
                userRole: nextUserRole,
                goal: nextGoal,
                businessBenefit: nextBenefit,
                description: nextDescription,
                suggestedPriority: nextPriority,
                estimatedStoryPoints: nextPoints,
                relatedRequirementIds: mergedReqIds,
              },
            });
            continue;
          }

          await UserStory.findByIdAndUpdate(existingTarget._id, {
            $set: {
              title: nextTitle,
              userRole: nextUserRole,
              goal: nextGoal,
              businessBenefit: nextBenefit,
              description: nextDescription,
              relatedRequirementIds: mergedReqIds,
              suggestedPriority: nextPriority,
              estimatedStoryPoints: nextPoints,
              needsReview: true,
              needsReviewReason: 'Refined from additional user input — please review.',
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
          });

          existingTitleMap.delete(
            `${preservedEpicId}::${existingTarget.title.trim().toLowerCase()}`
          );
          existingTitleMap.set(dedupeKey, String(existingTarget._id));

          if (contentChanged) {
            await Promise.all([
              AcceptanceCriteria.updateMany(
                { projectId: project._id, userStoryId: existingTarget._id },
                {
                  $set: {
                    needsReview: true,
                    needsReviewReason: `Parent user story ${existingTarget.code} was refined from additional input — review acceptance criteria.`,
                  },
                }
              ),
              BacklogItem.updateMany(
                { projectId: project._id, userStoryId: existingTarget._id },
                {
                  $set: {
                    title: nextTitle,
                    description: nextDescription,
                    needsReview: true,
                    needsReviewReason: `Parent user story ${existingTarget.code} was refined from additional input — review backlog item.`,
                  },
                }
              ),
            ]);
          }

          await Project.findByIdAndUpdate(project._id, {
            $set: { 'workflowMeta.storiesUpdatedAt': new Date() },
          });

          const populatedUpdated = await populateStory(existingTarget._id);
          updatedStories.push(populatedUpdated);
          continue;
        }

        const parentEpic = epicByCode.get(String(item.epicCode || '').trim().toUpperCase());
        if (!parentEpic || parentEpic.approvalStatus !== 'approved') {
          continue;
        }

        const dedupeKey = `${String(parentEpic._id)}::${item.title.trim().toLowerCase()}`;
        if (existingTitleMap.has(dedupeKey)) {
          skippedDuplicatesCount += 1;
          continue;
        }

        let storyReqIds = linkedReqIds;
        if (storyReqIds.length === 0 && Array.isArray(parentEpic.relatedRequirementIds)) {
          storyReqIds = parentEpic.relatedRequirementIds.map((r) => String(r._id || r));
        }

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.story': 1 },
            $set: { 'workflowMeta.storiesUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );

        const code = `${updatedProject.key}-US-${updatedProject.counters.story}`;
        const story = await UserStory.create({
          projectId: project._id,
          epicId: parentEpic._id,
          relatedRequirementIds: storyReqIds,
          code,
          title: item.title,
          userRole: item.userRole,
          goal: item.goal,
          businessBenefit: item.businessBenefit,
          description: formatUserStoryDescription(item.userRole, item.goal, item.businessBenefit),
          suggestedPriority: item.suggestedPriority || parentEpic.suggestedPriority || 'should',
          estimatedStoryPoints: item.estimatedStoryPoints ?? null,
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          aiGenerationLogId: log._id,
          createdBy: userId,
          updatedBy: userId,
        });

        existingTitleMap.set(dedupeKey, String(story._id));
        const populated = await populateStory(story._id);
        createdStories.push(populated);
      }

      if (
        createdStories.length === 0 &&
        updatedStories.length === 0 &&
        proposedUpdates.length === 0 &&
        skippedDuplicatesCount === 0 &&
        validated.stories.length > 0
      ) {
        throw new AppError(
          'Generated stories did not reference any valid approved epics in this project.',
          502,
          'AI_INVALID_RESPONSE'
        );
      }

      const affectedStories = [...updatedStories, ...createdStories];
      return {
        generatedIds: affectedStories.map((s) => s._id),
        payload: {
          stories: affectedStories,
          createdStories,
          updatedStories,
          proposedUpdates,
          skippedDuplicatesCount,
        },
      };
    },
  });
}

module.exports = {
  generateUserStories,
};
