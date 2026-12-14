const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  RISK_RECOMMENDATION_SYSTEM_INSTRUCTION,
  buildRiskRecommendationPrompt,
} = require('./promptTemplates');
const { riskRecommendationResponseSchema } = require('../../validators/workflowAiSchemas');
const Project = require('../../models/Project');
const {
  ProjectRisk,
  RISK_CATEGORIES,
  RISK_SEVERITIES,
  RISK_LIKELIHOODS,
} = require('../../models/ProjectRisk');

const riskRecommendationGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: { type: Type.STRING, enum: RISK_CATEGORIES },
          severity: { type: Type.STRING, enum: RISK_SEVERITIES },
          likelihood: { type: Type.STRING, enum: RISK_LIKELIHOODS },
          potentialImpact: { type: Type.STRING },
          affectedSprintCode: { type: Type.STRING, nullable: true },
          affectedTaskCode: { type: Type.STRING, nullable: true },
          recommendedMitigation: { type: Type.STRING },
        },
        required: [
          'title',
          'description',
          'category',
          'severity',
          'likelihood',
          'potentialImpact',
          'recommendedMitigation',
        ],
      },
    },
  },
  required: ['risks'],
};

async function generateRiskRecommendationsWithAi({
  project,
  userId,
  summary,
  health,
  sprints,
  tasks,
  existingRisks,
}) {
  const blockedTasks = tasks.filter((t) => t.isBlocked || t.executionStatus === 'blocked');
  const prompt = buildRiskRecommendationPrompt({
    project,
    summary,
    health,
    sprints,
    blockedTasks,
    existingRisks,
  });

  const sprintByCode = new Map(sprints.map((s) => [String(s.code).toUpperCase(), s._id]));
  const taskByCode = new Map(tasks.map((t) => [String(t.code).toUpperCase(), t._id]));

  return runStageGeneration({
    project,
    userId,
    stage: 'risk_recommendation',
    scopeKey: `project:${project._id}`,
    systemInstruction: RISK_RECOMMENDATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: riskRecommendationGeminiSchema,
    zodSchema: riskRecommendationResponseSchema,
    contextLabel: 'Project Risk Recommendations',
    inputSummary: { healthStatus: health.status, blockedCount: blockedTasks.length },
    testContext: { projectKey: project.key },
    persistFn: async (parsed, log) => {
      const updatedProj = await Project.findByIdAndUpdate(
        project._id,
        { $inc: { 'counters.risk': parsed.risks.length } },
        { new: true }
      );
      let seq = Math.max(0, (updatedProj?.counters?.risk || parsed.risks.length) - parsed.risks.length);

      const docs = parsed.risks.map((item) => {
        seq += 1;
        return {
          projectId: project._id,
          code: `${project.key}-RSK-${seq}`,
          title: item.title,
          description: item.description,
          category: item.category,
          severity: item.severity,
          likelihood: item.likelihood,
          potentialImpact: item.potentialImpact,
          affectedSprintId: item.affectedSprintCode
            ? sprintByCode.get(String(item.affectedSprintCode).toUpperCase()) || null
            : null,
          affectedTaskId: item.affectedTaskCode
            ? taskByCode.get(String(item.affectedTaskCode).toUpperCase()) || null
            : null,
          recommendedMitigation: item.recommendedMitigation,
          status: 'open',
          sourceType: 'ai_suggested',
          isAiSuggestionPendingReview: true,
          aiGenerationLogId: log._id,
          createdBy: userId,
        };
      });

      const created = await ProjectRisk.insertMany(docs);
      return {
        generatedIds: created.map((r) => r._id),
        payload: { risks: created.map((r) => r.toJSON()) },
      };
    },
  });
}

module.exports = {
  generateRiskRecommendationsWithAi,
};
