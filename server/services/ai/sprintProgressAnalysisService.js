const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  SPRINT_PROGRESS_ANALYSIS_SYSTEM_INSTRUCTION,
  buildSprintProgressAnalysisPrompt,
} = require('./promptTemplates');
const { sprintProgressAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const { SprintAnalysis } = require('../../models/SprintAnalysis');

const sprintProgressAnalysisGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    overallHealth: { type: Type.STRING, enum: ['on_track', 'at_risk', 'critical'] },
    healthScore: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    bottlenecks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'] },
          description: { type: Type.STRING },
          affectedTaskCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['title', 'severity', 'description', 'affectedTaskCodes'],
      },
    },
    atRiskTaskCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          actionType: { type: Type.STRING },
          rationale: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['title', 'actionType', 'rationale', 'priority'],
      },
    },
  },
  required: ['overallHealth', 'healthScore', 'summary', 'bottlenecks', 'atRiskTaskCodes', 'recommendations'],
};

async function analyzeSprintProgressWithAi({
  project,
  sprint,
  userId,
  progress,
  tasks,
  openBlockers,
  memberWorkloads,
  acSummary,
}) {
  const prompt = buildSprintProgressAnalysisPrompt({
    project,
    sprint,
    progress,
    tasks,
    openBlockers,
    memberWorkloads,
    acSummary,
  });

  const validTaskCodes = new Set(tasks.map((t) => t.code));

  return runStageGeneration({
    project,
    userId,
    stage: 'sprint_progress_analysis',
    scopeKey: `sprint:${sprint._id}`,
    systemInstruction: SPRINT_PROGRESS_ANALYSIS_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: sprintProgressAnalysisGeminiSchema,
    zodSchema: sprintProgressAnalysisResponseSchema,
    contextLabel: 'Sprint Progress Analysis',
    inputSummary: {
      sprintId: String(sprint._id),
      totalTasks: progress.totalTasks,
      completedTasks: progress.completedTasks,
      blockedTasks: progress.blockedTasksCount,
    },
    testContext: { sprintCode: sprint.code, totalTasks: progress.totalTasks },
    persistFn: async (parsed, log) => {
      const analysis = await SprintAnalysis.create({
        projectId: project._id,
        sprintId: sprint._id,
        overallHealth: parsed.overallHealth,
        healthScore: parsed.healthScore,
        summary: parsed.summary,
        bottlenecks: parsed.bottlenecks.map((b) => ({
          ...b,
          affectedTaskCodes: (b.affectedTaskCodes || []).filter((c) => validTaskCodes.has(c)),
        })),
        atRiskTaskCodes: (parsed.atRiskTaskCodes || []).filter((c) => validTaskCodes.has(c)),
        recommendations: parsed.recommendations,
        metricsSnapshot: progress,
        aiGenerationLogId: log._id,
        generatedBy: userId,
      });

      return {
        generatedIds: [analysis._id],
        payload: { analysis: analysis.toJSON() },
      };
    },
  });
}

module.exports = {
  analyzeSprintProgressWithAi,
};
