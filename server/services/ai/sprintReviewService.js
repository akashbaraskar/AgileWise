const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  SPRINT_REVIEW_SYSTEM_INSTRUCTION,
  buildSprintReviewPrompt,
} = require('./promptTemplates');
const { sprintReviewResponseSchema } = require('../../validators/workflowAiSchemas');
const { SprintReview } = require('../../models/SprintReview');

const sprintReviewGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    goalAssessment: { type: Type.STRING, enum: ['achieved', 'partially_achieved', 'not_achieved'] },
    summary: { type: Type.STRING },
    achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
    incompleteWorkSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
    carryoverRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    retrospectiveInsights: {
      type: Type.OBJECT,
      properties: {
        wentWell: { type: Type.ARRAY, items: { type: Type.STRING } },
        needsImprovement: { type: Type.ARRAY, items: { type: Type.STRING } },
        actionItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              ownerRole: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
            },
            required: ['title', 'ownerRole', 'priority'],
          },
        },
      },
      required: ['wentWell', 'needsImprovement', 'actionItems'],
    },
  },
  required: [
    'goalAssessment',
    'summary',
    'achievements',
    'incompleteWorkSummary',
    'carryoverRecommendations',
    'retrospectiveInsights',
  ],
};

async function generateSprintReviewWithAi({
  project,
  sprint,
  userId,
  metrics,
  completedStories,
  incompleteStories,
  tasksSummary,
  blockers,
}) {
  const prompt = buildSprintReviewPrompt({
    project,
    sprint,
    metrics,
    completedStories,
    incompleteStories,
    tasksSummary,
    blockers,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'sprint_review',
    scopeKey: `sprint:${sprint._id}`,
    systemInstruction: SPRINT_REVIEW_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: sprintReviewGeminiSchema,
    zodSchema: sprintReviewResponseSchema,
    contextLabel: 'Sprint Review & Retrospective',
    inputSummary: {
      sprintId: String(sprint._id),
      completedTasks: metrics.completedTasks,
      totalTasks: metrics.totalTasks,
    },
    testContext: { sprintCode: sprint.code },
    persistFn: async (parsed, log) => {
      const existing = await SprintReview.findOne({ projectId: project._id, sprintId: sprint._id });
      const payload = {
        projectId: project._id,
        sprintId: sprint._id,
        goalAssessment: parsed.goalAssessment,
        summary: parsed.summary,
        achievements: parsed.achievements,
        incompleteWorkSummary: parsed.incompleteWorkSummary,
        carryoverRecommendations: parsed.carryoverRecommendations,
        retrospectiveInsights: parsed.retrospectiveInsights,
        deliveryMetricsSnapshot: metrics,
        aiGenerationLogId: log._id,
        generatedBy: userId,
      };

      const review = existing
        ? await SprintReview.findByIdAndUpdate(
            existing._id,
            { $set: payload },
            { new: true, runValidators: true }
          )
        : await SprintReview.create({ ...payload, developerFeedback: [] });

      return {
        generatedIds: [review._id],
        payload: { review: review.toJSON() },
      };
    },
  });
}

module.exports = {
  generateSprintReviewWithAi,
};
