const { Type } = require('../../config/gemini');
const { runStageGeneration } = require('./generationRunner');
const {
  TASK_REALLOCATION_SYSTEM_INSTRUCTION,
  buildTaskReallocationPrompt,
} = require('./promptTemplates');
const { taskReallocationResponseSchema } = require('../../validators/workflowAiSchemas');
const { TaskReallocationRecommendation } = require('../../models/TaskReallocationRecommendation');

const taskReallocationGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          taskCode: { type: Type.STRING },
          toAssigneeEmail: { type: Type.STRING },
          reason: { type: Type.STRING },
          expectedImpact: { type: Type.STRING },
        },
        required: ['taskCode', 'toAssigneeEmail', 'reason', 'expectedImpact'],
      },
    },
  },
  required: ['summary', 'recommendations'],
};

async function generateTaskReallocationWithAi({
  project,
  sprint,
  userId,
  candidateTasks,
  memberWorkloads,
}) {
  const prompt = buildTaskReallocationPrompt({
    project,
    sprint,
    candidateTasks,
    memberWorkloads,
  });

  const taskByCode = new Map(candidateTasks.map((t) => [String(t.code).toUpperCase(), t]));
  const memberByEmail = new Map(
    memberWorkloads
      .filter((m) => m.email)
      .map((m) => [String(m.email).toLowerCase(), m])
  );

  return runStageGeneration({
    project,
    userId,
    stage: 'task_reallocation',
    scopeKey: `sprint:${sprint._id}`,
    systemInstruction: TASK_REALLOCATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: taskReallocationGeminiSchema,
    zodSchema: taskReallocationResponseSchema,
    contextLabel: 'Task Reallocation Recommendations',
    inputSummary: {
      sprintId: String(sprint._id),
      candidateTasksCount: candidateTasks.length,
      membersCount: memberByEmail.size,
    },
    testContext: { sprintCode: sprint.code, candidateTasksCount: candidateTasks.length },
    persistFn: async (parsed, log) => {
      const normalized = [];
      for (const item of parsed.recommendations || []) {
        const task = taskByCode.get(String(item.taskCode).toUpperCase());
        const targetMember = memberByEmail.get(String(item.toAssigneeEmail).toLowerCase());
        if (!task || !targetMember) continue;
        if (task.executionStatus === 'done') continue;
        if (task.assigneeId && String(task.assigneeId._id || task.assigneeId) === String(targetMember.userId)) {
          continue;
        }
        normalized.push({
          taskId: task._id,
          taskCode: task.code,
          taskTitle: task.title,
          fromAssigneeId: task.assigneeId?._id || task.assigneeId || null,
          fromAssigneeName: task.assigneeId?.name || 'Unassigned',
          toAssigneeId: targetMember.userId,
          toAssigneeName: targetMember.name,
          toRole: targetMember.role,
          reason: item.reason,
          expectedImpact: item.expectedImpact,
          status: 'pending',
        });
      }

      const record = await TaskReallocationRecommendation.create({
        projectId: project._id,
        sprintId: sprint._id,
        summary: parsed.summary,
        recommendations: normalized,
        aiGenerationLogId: log._id,
        generatedBy: userId,
      });

      return {
        generatedIds: [record._id],
        payload: { reallocationPlan: record.toJSON() },
      };
    },
  });
}

module.exports = {
  generateTaskReallocationWithAi,
};
