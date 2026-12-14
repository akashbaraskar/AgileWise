const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const { visionGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  VISION_GENERATION_SYSTEM_INSTRUCTION,
  buildVisionGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const VISION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'productVision',
    'problemStatement',
    'targetUsers',
    'businessGoals',
    'projectScope',
    'expectedOutcomes',
    'constraints',
    'additionalContext',
  ],
  properties: {
    productVision: { type: Type.STRING },
    problemStatement: { type: Type.STRING },
    targetUsers: { type: Type.STRING },
    businessGoals: { type: Type.STRING },
    projectScope: { type: Type.STRING },
    expectedOutcomes: { type: Type.STRING },
    constraints: { type: Type.STRING },
    additionalContext: { type: Type.STRING },
  },
};

/**
 * Generates or refines Stage 1 Product Vision using Gemini AI.
 */
async function generateProductVision(project, userId, { additionalInput = '' } = {}) {
  const prompt = buildVisionGenerationPrompt({ project, additionalInput });

  return runStageGeneration({
    project,
    userId,
    stage: 'vision_generation',
    scopeKey: 'project',
    systemInstruction: VISION_GENERATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: visionGenerationResponseSchema,
    contextLabel: 'Product vision generation',
    inputSummary: {
      hasAdditionalInput: Boolean(String(additionalInput || '').trim()),
    },
    testContext: { projectId: String(project._id), additionalInput },
    persistFn: async (validated) => {
      const now = new Date();
      const updated = await Project.findByIdAndUpdate(
        project._id,
        {
          $set: {
            'vision.productVision': validated.productVision,
            'vision.problemStatement': validated.problemStatement,
            'vision.targetUsers': validated.targetUsers,
            'vision.businessGoals': validated.businessGoals,
            'vision.projectScope': validated.projectScope,
            'vision.expectedOutcomes': validated.expectedOutcomes,
            'vision.constraints': validated.constraints || '',
            'vision.additionalContext': validated.additionalContext || '',
            'vision.updatedAt': now,
            'vision.updatedBy': userId,
            'workflowMeta.visionUpdatedAt': now,
            'workflowMeta.visionApprovalStatus': 'pending_review',
          },
        },
        { returnDocument: 'after' }
      ).lean();

      const reason = 'Product vision refined with AI — review downstream artifacts if needed.';
      await Promise.all([
        Epic.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
        UserStory.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
        AcceptanceCriteria.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
        BacklogItem.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
      ]);

      return {
        generatedIds: [project._id],
        payload: { project: updated, vision: updated?.vision || validated },
      };
    },
  });
}

module.exports = {
  generateProductVision,
};
