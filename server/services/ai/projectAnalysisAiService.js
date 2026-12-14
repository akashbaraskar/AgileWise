const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  PROJECT_ANALYSIS_SYSTEM_INSTRUCTION,
  buildProjectAnalysisPrompt,
} = require('./promptTemplates');
const { projectAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const { ProjectAnalysis } = require('../../models/ProjectAnalysis');

const projectAnalysisGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    overallHealth: { type: Type.STRING, enum: ['on_track', 'at_risk', 'critical', 'insufficient_data'] },
    executiveSummary: { type: Type.STRING },
    healthExplanation: { type: Type.STRING },
    majorDeliveryRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
    technicalBottlenecks: { type: Type.ARRAY, items: { type: Type.STRING } },
    teamWorkloadConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
    scheduleConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
    scopeManagementConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
    qualityConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingRequirementCoverage: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'] },
          supportingMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
          affectedArtifacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedAction: { type: Type.STRING },
          expectedBenefit: { type: Type.STRING },
          confidenceNote: { type: Type.STRING },
        },
        required: [
          'title',
          'description',
          'severity',
          'supportingMetrics',
          'affectedArtifacts',
          'suggestedAction',
          'expectedBenefit',
          'confidenceNote',
        ],
      },
    },
    suggestedUpcomingPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
    forecastNarrative: { type: Type.STRING },
    forecastAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    forecastRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
    forecastUncertaintyNote: { type: Type.STRING },
  },
  required: [
    'overallHealth',
    'executiveSummary',
    'healthExplanation',
    'majorDeliveryRisks',
    'technicalBottlenecks',
    'teamWorkloadConcerns',
    'scheduleConcerns',
    'scopeManagementConcerns',
    'qualityConcerns',
    'missingRequirementCoverage',
    'recommendations',
    'suggestedUpcomingPriorities',
    'forecastNarrative',
    'forecastAssumptions',
    'forecastRisks',
    'forecastUncertaintyNote',
  ],
};

async function generateProjectAnalysisWithAi({
  project,
  userId,
  summary,
  progress,
  health,
  velocity,
  coverage,
  forecast,
  roleWorkloads,
  blockedTaskCodes,
  overdueTaskCodes,
}) {
  const prompt = buildProjectAnalysisPrompt({
    project,
    summary,
    progress,
    health,
    velocity,
    coverage,
    forecast,
    roleWorkloads,
    blockedTaskCodes,
    overdueTaskCodes,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'project_analysis',
    scopeKey: `project:${project._id}`,
    systemInstruction: PROJECT_ANALYSIS_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: projectAnalysisGeminiSchema,
    zodSchema: projectAnalysisResponseSchema,
    contextLabel: 'Project Analytics & Forecast Analysis',
    inputSummary: {
      totalTasks: summary.totalTasks,
      completedTasks: summary.completedTasks,
      healthStatus: health.status,
      remainingStoryPoints: forecast.remainingStoryPoints,
    },
    testContext: { projectKey: project.key },
    persistFn: async (parsed, log) => {
      const analysis = await ProjectAnalysis.create({
        projectId: project._id,
        overallHealth: parsed.overallHealth,
        executiveSummary: parsed.executiveSummary,
        healthExplanation: parsed.healthExplanation,
        majorDeliveryRisks: parsed.majorDeliveryRisks,
        technicalBottlenecks: parsed.technicalBottlenecks,
        teamWorkloadConcerns: parsed.teamWorkloadConcerns,
        scheduleConcerns: parsed.scheduleConcerns,
        scopeManagementConcerns: parsed.scopeManagementConcerns,
        qualityConcerns: parsed.qualityConcerns,
        missingRequirementCoverage: parsed.missingRequirementCoverage,
        recommendations: parsed.recommendations.map((r) => ({ ...r, status: 'advisory' })),
        suggestedUpcomingPriorities: parsed.suggestedUpcomingPriorities,
        forecastAnalysis: {
          baselineRemainingSprints: forecast.estimatedRemainingSprints,
          baselineForecastDate: forecast.currentForecastCompletionDate || '',
          narrative: parsed.forecastNarrative,
          assumptions: parsed.forecastAssumptions,
          forecastRisks: parsed.forecastRisks,
          uncertaintyNote: parsed.forecastUncertaintyNote,
        },
        metricsSnapshot: { summary, progress, health, forecast },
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
  generateProjectAnalysisWithAi,
};
