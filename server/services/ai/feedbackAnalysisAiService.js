const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  FEEDBACK_ANALYSIS_SYSTEM_INSTRUCTION,
  buildFeedbackAnalysisPrompt,
} = require('./promptTemplates');
const { feedbackAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const { StakeholderFeedback } = require('../../models/StakeholderFeedback');

const feedbackAnalysisGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    suggestedPriority: { type: Type.STRING, enum: ['must', 'should', 'could', 'wont', 'unset'] },
    duplicateFeedbackCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    relatedRequirementCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    relatedStoryCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedBacklogAction: { type: Type.STRING },
    confidenceNote: { type: Type.STRING },
  },
  required: [
    'summary',
    'suggestedPriority',
    'duplicateFeedbackCodes',
    'relatedRequirementCodes',
    'relatedStoryCodes',
    'recommendedBacklogAction',
    'confidenceNote',
  ],
};

async function analyzeStakeholderFeedbackWithAi({
  project,
  userId,
  feedbackItem,
  requirements,
  stories,
  existingFeedback,
}) {
  const prompt = buildFeedbackAnalysisPrompt({
    feedbackItem,
    requirements,
    stories,
    existingFeedback,
  });

  const validReqCodes = new Set(requirements.map((r) => r.code));
  const validStoryCodes = new Set(stories.map((s) => s.code));
  const validFeedbackCodes = new Set(existingFeedback.map((f) => f.code));

  return runStageGeneration({
    project,
    userId,
    stage: 'stakeholder_feedback_analysis',
    scopeKey: `feedback:${feedbackItem._id}`,
    systemInstruction: FEEDBACK_ANALYSIS_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: feedbackAnalysisGeminiSchema,
    zodSchema: feedbackAnalysisResponseSchema,
    contextLabel: 'Stakeholder Feedback Analysis',
    inputSummary: { feedbackCode: feedbackItem.code, category: feedbackItem.category },
    testContext: { feedbackCode: feedbackItem.code },
    persistFn: async (parsed, log) => {
      const updated = await StakeholderFeedback.findOneAndUpdate(
        { _id: feedbackItem._id, projectId: project._id },
        {
          $set: {
            aiTriage: {
              summary: parsed.summary,
              suggestedPriority: parsed.suggestedPriority,
              duplicateFeedbackCodes: parsed.duplicateFeedbackCodes.filter((c) => validFeedbackCodes.has(c)),
              relatedRequirementCodes: parsed.relatedRequirementCodes.filter((c) => validReqCodes.has(c)),
              relatedStoryCodes: parsed.relatedStoryCodes.filter((c) => validStoryCodes.has(c)),
              recommendedBacklogAction: parsed.recommendedBacklogAction,
              confidenceNote: parsed.confidenceNote,
              decisionStatus: 'pending_review',
              aiGenerationLogId: log._id,
              analyzedAt: new Date(),
            },
          },
        },
        { new: true }
      ).populate('authorId', 'name email');

      return {
        generatedIds: [feedbackItem._id],
        payload: { feedback: updated.toJSON() },
      };
    },
  });
}

module.exports = {
  analyzeStakeholderFeedbackWithAi,
};
