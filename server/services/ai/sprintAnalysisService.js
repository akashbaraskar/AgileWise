const { Type } = require('../../config/gemini');
const ProjectMember = require('../../models/ProjectMember');
const { SprintPlan, SPRINT_ANALYSIS_CATEGORIES } = require('../../models/SprintPlan');
const { TeamCapacity } = require('../../models/TeamCapacity');
const { Sprint } = require('../../models/Sprint');
const { Task } = require('../../models/Task');
const AppError = require('../../utils/AppError');
const { computeWorkloadSummary } = require('../../utils/capacityAndWorkload');
const { sprintPlanAnalysisResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  SPRINT_ANALYSIS_SYSTEM_INSTRUCTION,
  buildSprintAnalysisPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const SPRINT_ANALYSIS_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['overallHealthScore', 'summary', 'issues'],
  properties: {
    overallHealthScore: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'category',
          'severity',
          'title',
          'description',
          'affectedSprintNumbers',
          'affectedTaskCodes',
          'affectedStoryCodes',
          'suggestedSolution',
        ],
        properties: {
          category: { type: Type.STRING, enum: SPRINT_ANALYSIS_CATEGORIES },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          affectedSprintNumbers: { type: Type.ARRAY, items: { type: Type.INTEGER } },
          affectedTaskCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
          affectedStoryCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedSolution: { type: Type.STRING },
        },
      },
    },
  },
};

/**
 * Runs an advisory AI audit on the project's Sprint Plan, Capacity, and Task Allocations.
 * Does not modify sprint or task records automatically.
 */
async function analyzeSprintPlan(project, userId) {
  const [sprintPlan, teamCapacity, sprints, tasks, members] = await Promise.all([
    SprintPlan.findOne({ projectId: project._id }).lean(),
    TeamCapacity.findOne({ projectId: project._id }).lean(),
    Sprint.find({ projectId: project._id, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId: project._id, approvalStatus: { $ne: 'rejected' } })
      .populate('userStoryId', 'code title')
      .sort({ createdAt: 1 })
      .lean(),
    ProjectMember.find({ projectId: project._id }).populate('userId', 'name email').lean(),
  ]);

  if (!sprintPlan || sprints.length === 0) {
    throw new AppError(
      'Generate the sprint plan before running AI sprint risk analysis.',
      400,
      'SPRINT_PLAN_REQUIRED'
    );
  }

  const workloadSummary = computeWorkloadSummary({ sprints, tasks, teamCapacity, members });

  const prompt = buildSprintAnalysisPrompt({
    project,
    sprintPlan,
    teamCapacity,
    sprints,
    tasks,
    workloadSummary,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'sprint_plan_analysis',
    scopeKey: 'project',
    systemInstruction: SPRINT_ANALYSIS_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: SPRINT_ANALYSIS_GEMINI_SCHEMA,
    zodSchema: sprintPlanAnalysisResponseSchema,
    contextLabel: 'Sprint plan analysis',
    inputSummary: {
      sprintCount: sprints.length,
      taskCount: tasks.length,
    },
    testContext: {
      projectId: String(project._id),
      sprints,
      tasks,
    },
    persistFn: async (validated, log) => {
      const issues = (validated.issues || []).map((issue) => ({
        ...issue,
        status: 'advisory',
      }));

      const updatedPlan = await SprintPlan.findOneAndUpdate(
        { projectId: project._id },
        {
          $set: {
            latestAnalysis: {
              analyzedAt: new Date(),
              analyzedBy: userId,
              aiGenerationLogId: log._id,
              overallHealthScore: validated.overallHealthScore,
              summary: validated.summary,
              issues,
            },
          },
        },
        { returnDocument: 'after' }
      ).lean();

      return {
        generatedIds: [updatedPlan._id],
        payload: {
          analysis: updatedPlan.latestAnalysis,
          sprintPlan: updatedPlan,
        },
      };
    },
  });
}

module.exports = {
  analyzeSprintPlan,
};
