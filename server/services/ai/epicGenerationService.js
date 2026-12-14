const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const AppError = require('../../utils/AppError');
const { epicGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  EPIC_SYSTEM_INSTRUCTION,
  buildEpicGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const EPIC_ITEM_PROPERTIES = {
  title: { type: Type.STRING },
  description: { type: Type.STRING },
  businessValue: { type: Type.STRING },
  relatedRequirementCodes: {
    type: Type.ARRAY,
    items: { type: Type.STRING },
  },
  suggestedPriority: {
    type: Type.STRING,
    enum: ['must', 'should', 'could', 'wont'],
  },
  missingInfoNotes: {
    type: Type.ARRAY,
    items: { type: Type.STRING },
  },
};

const EPIC_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['epics', 'insufficientContextWarnings'],
  properties: {
    epics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'title',
          'description',
          'businessValue',
          'relatedRequirementCodes',
          'suggestedPriority',
          'missingInfoNotes',
        ],
        properties: EPIC_ITEM_PROPERTIES,
      },
    },
    insufficientContextWarnings: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
};

const EPIC_REFINEMENT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['epics', 'insufficientContextWarnings'],
  properties: {
    epics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'action',
          'title',
          'description',
          'businessValue',
          'relatedRequirementCodes',
          'suggestedPriority',
          'missingInfoNotes',
        ],
        properties: {
          action: { type: Type.STRING, enum: ['create', 'update'] },
          targetEpicCode: { type: Type.STRING, nullable: true },
          ...EPIC_ITEM_PROPERTIES,
        },
      },
    },
    insufficientContextWarnings: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
};

function populateEpic(epicId) {
  return Epic.findById(epicId)
    .populate('relatedRequirementIds', 'code title status category')
    .populate('createdBy', 'name email')
    .lean();
}

/**
 * Generates candidate Epics strictly from the approved project plan and approved requirements.
 * Supports optional additionalInput refinement while preserving existing IDs, preventing duplicates,
 * and protecting approved/edited Epics from silent overwrites.
 */
async function generateEpics(
  project,
  userId,
  {
    mode = 'append',
    confirmReplace = false,
    additionalInput = '',
    confirmOverwriteApproved = false,
  } = {}
) {
  const trimmedInput = String(additionalInput || '').trim();
  const isRefinement = Boolean(trimmedInput);

  const [plan, requirements] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }).lean(),
    Requirement.find({
      projectId: project._id,
      $or: [{ approvalStatus: 'approved' }, { status: 'approved' }],
    })
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  if (plan && plan.approvalStatus !== 'approved') {
    throw new AppError(
      'Approve the project plan before generating epics.',
      400,
      'PLAN_APPROVAL_REQUIRED'
    );
  }

  if (requirements.length === 0) {
    throw new AppError(
      'At least one approved requirement is required before generating epics.',
      400,
      'APPROVED_REQUIREMENTS_REQUIRED'
    );
  }

  if (!isRefinement && mode === 'replace_all' && !confirmReplace) {
    throw new AppError(
      'Explicit confirmation is required before replacing existing epics.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const existingEpics = await Epic.find({ projectId: project._id })
    .populate('relatedRequirementIds', 'code title')
    .sort({ createdAt: 1 })
    .lean();
  const hasApproved = existingEpics.some((e) => e.approvalStatus === 'approved');
  if (!isRefinement && mode === 'replace_all' && hasApproved && !confirmReplace) {
    throw new AppError(
      'Explicit confirmation is required before replacing approved epics.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const reqByCode = new Map(requirements.map((r) => [r.code.toUpperCase(), r]));
  const prompt = buildEpicGenerationPrompt({
    project,
    plan,
    requirements,
    existingEpics: isRefinement ? existingEpics : [],
    additionalInput: trimmedInput,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'epic_generation',
    scopeKey: 'project',
    systemInstruction: EPIC_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: isRefinement ? EPIC_REFINEMENT_GEMINI_SCHEMA : EPIC_GEMINI_SCHEMA,
    zodSchema: epicGenerationResponseSchema,
    contextLabel: 'Epic generation',
    inputSummary: {
      requirementCount: requirements.length,
      requirementCodes: requirements.map((r) => r.code),
      mode: isRefinement ? 'refine_with_input' : mode,
      hasAdditionalInput: isRefinement,
      existingEpicCount: existingEpics.length,
    },
    testContext: {
      projectId: String(project._id),
      requirements,
      existingEpics: isRefinement ? existingEpics : [],
      additionalInput: trimmedInput,
    },
    persistFn: async (validated, log) => {
      if (!isRefinement && mode === 'replace_unapproved') {
        const unapprovedIds = existingEpics
          .filter((e) => e.approvalStatus !== 'approved')
          .map((e) => e._id);
        if (unapprovedIds.length > 0) {
          await AcceptanceCriteria.deleteMany({
            projectId: project._id,
            epicId: { $in: unapprovedIds },
          });
          await UserStory.deleteMany({
            projectId: project._id,
            epicId: { $in: unapprovedIds },
          });
          await Epic.deleteMany({ _id: { $in: unapprovedIds } });
        }
      } else if (!isRefinement && mode === 'replace_all' && confirmReplace) {
        await AcceptanceCriteria.deleteMany({ projectId: project._id });
        await UserStory.deleteMany({ projectId: project._id });
        await Epic.deleteMany({ projectId: project._id });
      }

      const remainingEpics = await Epic.find({ projectId: project._id }).lean();
      const existingByCode = new Map(
        remainingEpics.map((e) => [String(e.code || '').trim().toUpperCase(), e])
      );
      const existingTitleMap = new Map(
        remainingEpics.map((e) => [e.title.trim().toLowerCase(), String(e._id)])
      );

      const createdEpics = [];
      const updatedEpics = [];
      const proposedUpdates = [];
      let skippedDuplicatesCount = 0;

      for (const item of validated.epics) {
        const linkedReqIds = Array.from(
          new Set(
            (item.relatedRequirementCodes || [])
              .map((c) => reqByCode.get(String(c).trim().toUpperCase())?._id)
              .filter(Boolean)
              .map((id) => String(id))
          )
        );

        const targetCodeKey = String(item.targetEpicCode || '').trim().toUpperCase();
        const existingTarget =
          isRefinement && item.action === 'update' && targetCodeKey
            ? existingByCode.get(targetCodeKey)
            : null;

        if (existingTarget) {
          const existingReqIds = (existingTarget.relatedRequirementIds || []).map((r) =>
            String(r._id || r)
          );
          const mergedReqIds = Array.from(new Set([...existingReqIds, ...linkedReqIds]));
          const nextTitle = item.title.trim();
          const nextTitleLower = nextTitle.toLowerCase();
          const collidingId = existingTitleMap.get(nextTitleLower);
          if (collidingId && collidingId !== String(existingTarget._id)) {
            skippedDuplicatesCount += 1;
            continue;
          }

          const contentChanged =
            nextTitle !== existingTarget.title ||
            item.description.trim() !== existingTarget.description ||
            item.businessValue.trim() !== existingTarget.businessValue;
          const metaChanged =
            (item.suggestedPriority || existingTarget.suggestedPriority) !==
              existingTarget.suggestedPriority ||
            mergedReqIds.length !== existingReqIds.length;

          if (!contentChanged && !metaChanged) {
            continue;
          }

          const isProtected =
            existingTarget.approvalStatus === 'approved' ||
            existingTarget.generationStatus === 'edited';

          if (isProtected && !confirmOverwriteApproved) {
            proposedUpdates.push({
              epicId: String(existingTarget._id),
              code: existingTarget.code,
              approvalStatus: existingTarget.approvalStatus,
              generationStatus: existingTarget.generationStatus,
              current: {
                title: existingTarget.title,
                description: existingTarget.description,
                businessValue: existingTarget.businessValue,
                suggestedPriority: existingTarget.suggestedPriority || 'should',
                relatedRequirementIds: existingReqIds,
              },
              proposed: {
                title: nextTitle,
                description: item.description.trim(),
                businessValue: item.businessValue.trim(),
                suggestedPriority:
                  item.suggestedPriority || existingTarget.suggestedPriority || 'should',
                relatedRequirementIds: mergedReqIds,
                missingInfoNotes: item.missingInfoNotes || [],
              },
            });
            continue;
          }

          await Epic.findByIdAndUpdate(existingTarget._id, {
            $set: {
              title: nextTitle,
              description: item.description.trim(),
              businessValue: item.businessValue.trim(),
              relatedRequirementIds: mergedReqIds,
              suggestedPriority:
                item.suggestedPriority || existingTarget.suggestedPriority || 'should',
              missingInfoNotes: item.missingInfoNotes || existingTarget.missingInfoNotes || [],
              needsReview: true,
              needsReviewReason: 'Refined from additional user input — please review.',
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
          });

          existingTitleMap.delete(existingTarget.title.trim().toLowerCase());
          existingTitleMap.set(nextTitleLower, String(existingTarget._id));

          if (contentChanged) {
            await Promise.all([
              UserStory.updateMany(
                { projectId: project._id, epicId: existingTarget._id },
                {
                  $set: {
                    needsReview: true,
                    needsReviewReason: `Parent epic ${existingTarget.code} was refined from additional input — review child stories.`,
                  },
                }
              ),
              AcceptanceCriteria.updateMany(
                { projectId: project._id, epicId: existingTarget._id },
                {
                  $set: {
                    needsReview: true,
                    needsReviewReason: `Parent epic ${existingTarget.code} was refined from additional input — review acceptance criteria.`,
                  },
                }
              ),
              BacklogItem.updateMany(
                { projectId: project._id, epicId: existingTarget._id },
                {
                  $set: {
                    needsReview: true,
                    needsReviewReason: `Parent epic ${existingTarget.code} was refined from additional input — review affected backlog items.`,
                  },
                }
              ),
            ]);
          }

          await Project.findByIdAndUpdate(project._id, {
            $set: { 'workflowMeta.epicsUpdatedAt': new Date() },
          });

          const populatedUpdated = await populateEpic(existingTarget._id);
          updatedEpics.push(populatedUpdated);
          continue;
        }

        const normalizedTitle = item.title.trim().toLowerCase();
        if (existingTitleMap.has(normalizedTitle)) {
          skippedDuplicatesCount += 1;
          continue;
        }

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.epic': 1 },
            $set: { 'workflowMeta.epicsUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );

        const code = `${updatedProject.key}-EP-${updatedProject.counters.epic}`;
        const epic = await Epic.create({
          projectId: project._id,
          code,
          title: item.title,
          description: item.description,
          businessValue: item.businessValue,
          relatedRequirementIds: linkedReqIds,
          suggestedPriority: item.suggestedPriority || 'should',
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          missingInfoNotes: item.missingInfoNotes || [],
          aiGenerationLogId: log._id,
          createdBy: userId,
          updatedBy: userId,
        });

        existingTitleMap.set(normalizedTitle, String(epic._id));
        const populated = await populateEpic(epic._id);
        createdEpics.push(populated);
      }

      const affectedEpics = [...updatedEpics, ...createdEpics];
      return {
        generatedIds: affectedEpics.map((e) => e._id),
        payload: {
          epics: affectedEpics,
          createdEpics,
          updatedEpics,
          proposedUpdates,
          skippedDuplicatesCount,
          insufficientContextWarnings: validated.insufficientContextWarnings || [],
        },
      };
    },
  });
}

module.exports = {
  generateEpics,
};
