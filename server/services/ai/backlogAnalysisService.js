const { Type } = require('../../config/gemini');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { BacklogItem } = require('../../models/BacklogItem');
const { ProductBacklog, BACKLOG_ANALYSIS_CATEGORIES } = require('../../models/ProductBacklog');
const AppError = require('../../utils/AppError');
const { backlogAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  BACKLOG_ANALYSIS_SYSTEM_INSTRUCTION,
  buildBacklogAnalysisPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const BACKLOG_ANALYSIS_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['overallHealthScore', 'summary', 'recommendations'],
  properties: {
    overallHealthScore: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'category',
          'severity',
          'title',
          'description',
          'affectedCodes',
          'suggestedAction',
        ],
        properties: {
          category: { type: Type.STRING, enum: BACKLOG_ANALYSIS_CATEGORIES },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          affectedCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedAction: { type: Type.STRING },
        },
      },
    },
  },
};

/**
 * Runs an advisory AI audit on the project's existing Product Backlog without
 * modifying any backlog item records automatically.
 */
async function analyzeProductBacklog(project, userId) {
  const [plan, approvedRequirements, approvedEpics, backlogItems, productBacklog] =
    await Promise.all([
      ProjectPlan.findOne({ projectId: project._id }).lean(),
      Requirement.find({
        projectId: project._id,
        $or: [{ approvalStatus: 'approved' }, { status: 'approved' }],
      })
        .sort({ createdAt: 1 })
        .lean(),
      Epic.find({ projectId: project._id, approvalStatus: 'approved' })
        .sort({ createdAt: 1 })
        .lean(),
      BacklogItem.find({ projectId: project._id })
        .populate('userStoryId', 'code title')
        .populate('epicId', 'code title')
        .populate('dependencies.prerequisiteStoryId', 'code title')
        .sort({ implementationOrder: 1, createdAt: 1 })
        .lean(),
      ProductBacklog.findOne({ projectId: project._id }).lean(),
    ]);

  if (backlogItems.length === 0) {
    throw new AppError(
      'Generate the product backlog before running AI backlog analysis.',
      400,
      'BACKLOG_EMPTY'
    );
  }

  const prompt = buildBacklogAnalysisPrompt({
    project,
    plan,
    approvedRequirements,
    approvedEpics,
    backlogItems,
    mvpScopeSummary: productBacklog?.mvpScopeSummary || null,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'product_backlog_analysis',
    scopeKey: 'project',
    systemInstruction: BACKLOG_ANALYSIS_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: BACKLOG_ANALYSIS_GEMINI_SCHEMA,
    zodSchema: backlogAnalysisResponseSchema,
    contextLabel: 'Product backlog analysis',
    inputSummary: {
      backlogItemCount: backlogItems.length,
    },
    testContext: {
      projectId: String(project._id),
      backlogItems,
    },
    persistFn: async (validated, log) => {
      const recommendations = (validated.recommendations || []).map((rec) => ({
        ...rec,
        status: 'advisory',
      }));

      const updatedBacklog = await ProductBacklog.findOneAndUpdate(
        { projectId: project._id },
        {
          $set: {
            latestAnalysis: {
              analyzedAt: new Date(),
              analyzedBy: userId,
              aiGenerationLogId: log._id,
              overallHealthScore: validated.overallHealthScore,
              summary: validated.summary,
              recommendations,
            },
          },
          $setOnInsert: { projectId: project._id },
        },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      return {
        generatedIds: [updatedBacklog._id],
        payload: {
          analysis: updatedBacklog.latestAnalysis,
          productBacklog: updatedBacklog,
        },
      };
    },
  });
}

module.exports = {
  analyzeProductBacklog,
};
