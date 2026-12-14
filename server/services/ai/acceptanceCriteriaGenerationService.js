const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { Requirement } = require('../../models/Requirement');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria, formatGwtStatement } = require('../../models/AcceptanceCriteria');
const AppError = require('../../utils/AppError');
const { acceptanceCriteriaGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  ACCEPTANCE_CRITERIA_SYSTEM_INSTRUCTION,
  buildAcceptanceCriteriaPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const ACCEPTANCE_CRITERIA_ITEM_PROPERTIES = {
  title: { type: Type.STRING },
  given: { type: Type.STRING },
  when: { type: Type.STRING },
  then: { type: Type.STRING },
};

const ACCEPTANCE_CRITERIA_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['criteriaByStory'],
  properties: {
    criteriaByStory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['userStoryCode', 'criteria'],
        properties: {
          userStoryCode: { type: Type.STRING },
          criteria: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['title', 'given', 'when', 'then'],
              properties: ACCEPTANCE_CRITERIA_ITEM_PROPERTIES,
            },
          },
        },
      },
    },
  },
};

const ACCEPTANCE_CRITERIA_REFINEMENT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['criteriaByStory'],
  properties: {
    criteriaByStory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['userStoryCode', 'criteria'],
        properties: {
          userStoryCode: { type: Type.STRING },
          criteria: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['action', 'title', 'given', 'when', 'then'],
              properties: {
                action: { type: Type.STRING, enum: ['create', 'update'] },
                targetCriteriaCode: { type: Type.STRING, nullable: true },
                ...ACCEPTANCE_CRITERIA_ITEM_PROPERTIES,
              },
            },
          },
        },
      },
    },
  },
};

function populateCriterion(criterionId) {
  return AcceptanceCriteria.findById(criterionId)
    .populate('userStoryId', 'code title approvalStatus')
    .populate('epicId', 'code title')
    .populate('relatedRequirementIds', 'code title')
    .lean();
}

/**
 * Generates Given-When-Then Acceptance Criteria strictly for approved User Stories.
 * Supports optional additionalInput refinement while protecting approved/edited criteria.
 */
async function generateAcceptanceCriteria(
  project,
  userId,
  {
    storyIds = [],
    mode = 'append',
    confirmReplace = false,
    additionalInput = '',
    confirmOverwriteApproved = false,
  } = {}
) {
  const trimmedInput = String(additionalInput || '').trim();
  const isRefinement = Boolean(trimmedInput);

  const storyFilter = { projectId: project._id };
  if (Array.isArray(storyIds) && storyIds.length > 0) {
    storyFilter._id = { $in: storyIds };
  } else {
    storyFilter.approvalStatus = 'approved';
  }

  const candidateStories = await UserStory.find(storyFilter)
    .populate('epicId', 'code title')
    .populate('relatedRequirementIds', 'code title')
    .sort({ createdAt: 1 })
    .lean();

  if (Array.isArray(storyIds) && storyIds.length > 0) {
    if (candidateStories.length !== storyIds.length) {
      throw new AppError('One or more specified user stories were not found in this project.', 404, 'STORY_NOT_FOUND');
    }
    const unapproved = candidateStories.filter((s) => s.approvalStatus !== 'approved');
    if (unapproved.length > 0) {
      throw new AppError(
        `Cannot generate acceptance criteria for unapproved user stories (${unapproved.map((s) => s.code).join(', ')}). Approve stories first.`,
        400,
        'UNAPPROVED_STORY_FORBIDDEN'
      );
    }
  }

  if (candidateStories.length === 0) {
    throw new AppError(
      'At least one approved user story is required before generating acceptance criteria.',
      400,
      'APPROVED_STORIES_REQUIRED'
    );
  }

  if (!isRefinement && mode === 'replace_all' && !confirmReplace) {
    throw new AppError(
      'Explicit confirmation is required before replacing existing acceptance criteria.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const targetStoryIds = candidateStories.map((s) => s._id);
  const [requirements, existingCriteriaForRefinement] = await Promise.all([
    Requirement.find({
      projectId: project._id,
      status: { $ne: 'rejected' },
    }).lean(),
    isRefinement
      ? AcceptanceCriteria.find({ projectId: project._id, userStoryId: { $in: targetStoryIds } })
          .populate('userStoryId', 'code title')
          .sort({ order: 1, createdAt: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  const storyByCode = new Map(candidateStories.map((s) => [s.code.toUpperCase(), s]));
  const scopeKey =
    storyIds.length > 0
      ? `stories:${[...storyIds].map(String).sort().join(',')}`
      : 'project';

  const prompt = buildAcceptanceCriteriaPrompt({
    project,
    approvedStories: candidateStories,
    requirements,
    existingCriteria: existingCriteriaForRefinement,
    additionalInput: trimmedInput,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'acceptance_criteria_generation',
    scopeKey,
    systemInstruction: ACCEPTANCE_CRITERIA_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: isRefinement
      ? ACCEPTANCE_CRITERIA_REFINEMENT_GEMINI_SCHEMA
      : ACCEPTANCE_CRITERIA_GEMINI_SCHEMA,
    zodSchema: acceptanceCriteriaGenerationResponseSchema,
    contextLabel: 'Acceptance criteria generation',
    inputSummary: {
      storyCount: candidateStories.length,
      storyCodes: candidateStories.map((s) => s.code),
      mode: isRefinement ? 'refine_with_input' : mode,
      hasAdditionalInput: isRefinement,
    },
    testContext: {
      projectId: String(project._id),
      approvedStories: candidateStories,
      requirements,
      additionalInput: trimmedInput,
    },
    persistFn: async (validated, log) => {
      if (!isRefinement && mode === 'replace_unapproved') {
        await AcceptanceCriteria.deleteMany({
          projectId: project._id,
          userStoryId: { $in: targetStoryIds },
          approvalStatus: { $ne: 'approved' },
        });
      } else if (!isRefinement && mode === 'replace_all' && confirmReplace) {
        await AcceptanceCriteria.deleteMany({
          projectId: project._id,
          userStoryId: { $in: targetStoryIds },
        });
      }

      const existingCriteria = await AcceptanceCriteria.find({
        projectId: project._id,
        userStoryId: { $in: targetStoryIds },
      })
        .populate('userStoryId', 'code title')
        .lean();

      const existingByCode = new Map(
        existingCriteria.map((c) => [String(c.code || '').trim().toUpperCase(), c])
      );
      const existingStmtMap = new Map(
        existingCriteria.map((c) => [
          `${String(c.userStoryId?._id || c.userStoryId)}::${(c.statement || '').trim().toLowerCase()}`,
          String(c._id),
        ])
      );
      const maxOrderByStory = new Map();
      for (const c of existingCriteria) {
        const key = String(c.userStoryId?._id || c.userStoryId);
        maxOrderByStory.set(key, Math.max(maxOrderByStory.get(key) || 0, c.order || 0));
      }

      const createdCriteria = [];
      const updatedCriteria = [];
      const proposedUpdates = [];
      let skippedDuplicatesCount = 0;

      for (const group of validated.criteriaByStory) {
        const story = storyByCode.get(String(group.userStoryCode || '').trim().toUpperCase());
        if (!story || story.approvalStatus !== 'approved') {
          continue;
        }

        const storyKey = String(story._id);
        let orderCursor = maxOrderByStory.get(storyKey) || 0;
        const epicId = story.epicId?._id || story.epicId;
        const reqIds = (story.relatedRequirementIds || []).map((r) => r._id || r);

        for (const item of group.criteria) {
          const statement = formatGwtStatement(item.given, item.when, item.then);
          const targetCodeKey = String(item.targetCriteriaCode || '').trim().toUpperCase();
          const existingTarget =
            isRefinement && item.action === 'update' && targetCodeKey
              ? existingByCode.get(targetCodeKey)
              : null;

          if (existingTarget) {
            const isProtected =
              existingTarget.approvalStatus === 'approved' ||
              existingTarget.generationStatus === 'edited';

            if (isProtected && !confirmOverwriteApproved) {
              proposedUpdates.push({
                criteriaId: String(existingTarget._id),
                code: existingTarget.code,
                storyCode: story.code,
                approvalStatus: existingTarget.approvalStatus,
                current: {
                  title: existingTarget.title || '',
                  given: existingTarget.given,
                  when: existingTarget.when,
                  then: existingTarget.then,
                },
                proposed: {
                  title: item.title || existingTarget.title || '',
                  given: item.given,
                  when: item.when,
                  then: item.then,
                },
              });
              continue;
            }

            await AcceptanceCriteria.findByIdAndUpdate(existingTarget._id, {
              $set: {
                title: item.title || existingTarget.title || '',
                given: item.given,
                when: item.when,
                then: item.then,
                statement,
                needsReview: true,
                needsReviewReason: 'Refined from additional user input — please review.',
                aiGenerationLogId: log._id,
                updatedBy: userId,
              },
            });
            const populatedUpdated = await populateCriterion(existingTarget._id);
            updatedCriteria.push(populatedUpdated);
            continue;
          }

          const dedupeKey = `${storyKey}::${statement.toLowerCase()}`;
          if (existingStmtMap.has(dedupeKey)) {
            skippedDuplicatesCount += 1;
            continue;
          }
          existingStmtMap.set(dedupeKey, 'pending');
          orderCursor += 1;

          const updatedProject = await Project.findByIdAndUpdate(
            project._id,
            {
              $inc: { 'counters.acceptanceCriteria': 1 },
              $set: { 'workflowMeta.criteriaUpdatedAt': new Date() },
            },
            { returnDocument: 'after' }
          );

          const code = `${updatedProject.key}-AC-${updatedProject.counters.acceptanceCriteria}`;
          const created = await AcceptanceCriteria.create({
            projectId: project._id,
            userStoryId: story._id,
            epicId,
            relatedRequirementIds: reqIds,
            code,
            title: item.title || '',
            given: item.given,
            when: item.when,
            then: item.then,
            statement,
            order: orderCursor,
            generationStatus: 'generated',
            approvalStatus: 'pending_review',
            aiGenerationLogId: log._id,
            createdBy: userId,
            updatedBy: userId,
          });

          const populated = await populateCriterion(created._id);
          createdCriteria.push(populated);
        }

        maxOrderByStory.set(storyKey, orderCursor);
      }

      const affectedCriteria = [...updatedCriteria, ...createdCriteria];
      return {
        generatedIds: affectedCriteria.map((c) => c._id),
        payload: {
          criteria: affectedCriteria,
          createdCriteria,
          updatedCriteria,
          proposedUpdates,
          skippedDuplicatesCount,
        },
      };
    },
  });
}

module.exports = {
  generateAcceptanceCriteria,
};
