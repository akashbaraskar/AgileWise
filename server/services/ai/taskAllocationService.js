const { Type } = require('../../config/gemini');
const ProjectMember = require('../../models/ProjectMember');
const { TeamCapacity } = require('../../models/TeamCapacity');
const { Task } = require('../../models/Task');
const { TaskAllocation } = require('../../models/TaskAllocation');
const AppError = require('../../utils/AppError');
const { taskAllocationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  TASK_ALLOCATION_SYSTEM_INSTRUCTION,
  buildTaskAllocationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const TASK_ALLOCATION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['allocations'],
  properties: {
    allocations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'taskCode',
          'recommendedRole',
          'suggestedAssigneeEmail',
          'assignmentRationale',
          'workloadImpact',
        ],
        properties: {
          taskCode: { type: Type.STRING },
          recommendedRole: { type: Type.STRING },
          suggestedAssigneeEmail: { type: Type.STRING, nullable: true },
          assignmentRationale: { type: Type.STRING },
          workloadImpact: { type: Type.STRING },
        },
      },
    },
  },
};

/**
 * Generates or updates AI Task Allocation recommendations across actual project members
 * and recommended roles. Never invents fake users; leaves assignee empty when no eligible member exists.
 */
async function generateTaskAllocations(
  project,
  userId,
  { sprintId = null, confirmOverwrite = false } = {}
) {
  const taskFilter = { projectId: project._id, approvalStatus: { $ne: 'rejected' } };
  if (sprintId) taskFilter.sprintId = sprintId;

  const [tasks, teamCapacity, members, existingAllocations] = await Promise.all([
    Task.find(taskFilter).sort({ createdAt: 1 }).lean(),
    TeamCapacity.findOne({ projectId: project._id }).lean(),
    ProjectMember.find({ projectId: project._id })
      .populate('userId', 'name email isActive')
      .lean(),
    TaskAllocation.find({ projectId: project._id }).lean(),
  ]);

  if (tasks.length === 0) {
    throw new AppError(
      'Generate tasks before generating task allocation recommendations.',
      400,
      'TASKS_REQUIRED'
    );
  }

  const allocByTaskId = new Map(existingAllocations.map((a) => [String(a.taskId), a]));
  const tasksToAllocate = tasks.filter((t) => {
    const existing = allocByTaskId.get(String(t._id));
    if (!existing) return true;
    if (existing.approvalStatus === 'approved') return false;
    if (existing.generationStatus === 'edited' && !confirmOverwrite) return false;
    return true;
  });

  if (tasksToAllocate.length === 0) {
    throw new AppError(
      'All matching tasks already have approved or manually edited allocations.',
      400,
      'NO_TASKS_TO_ALLOCATE'
    );
  }

  const memberByEmail = new Map();
  for (const m of members) {
    if (m.userId?.email && m.userId.isActive !== false) {
      memberByEmail.set(m.userId.email.toLowerCase(), m);
    }
  }
  const taskByCode = new Map(tasksToAllocate.map((t) => [t.code.toUpperCase(), t]));

  const prompt = buildTaskAllocationPrompt({
    project,
    teamCapacity,
    registeredMembers: members,
    tasks: tasksToAllocate,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'task_allocation_generation',
    scopeKey: sprintId ? `alloc:${sprintId}` : 'project',
    systemInstruction: TASK_ALLOCATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: TASK_ALLOCATION_GEMINI_SCHEMA,
    zodSchema: taskAllocationResponseSchema,
    contextLabel: 'Task allocation generation',
    inputSummary: { taskCount: tasksToAllocate.length, memberCount: members.length },
    testContext: {
      projectId: String(project._id),
      tasks: tasksToAllocate,
      members,
    },
    persistFn: async (validated, log) => {
      const updatedIds = [];

      for (const rec of validated.allocations) {
        const task = taskByCode.get(String(rec.taskCode || '').trim().toUpperCase());
        if (!task) continue;

        const suggestedEmail = rec.suggestedAssigneeEmail
          ? String(rec.suggestedAssigneeEmail).trim().toLowerCase()
          : null;
        const matchedMember = suggestedEmail ? memberByEmail.get(suggestedEmail) : null;
        const suggestedUserId = matchedMember ? matchedMember.userId._id : null;

        await Task.findByIdAndUpdate(task._id, {
          $set: {
            recommendedTeamRole: rec.recommendedRole || task.recommendedTeamRole,
            assigneeId: suggestedUserId,
            assignmentStatus: suggestedUserId ? 'assigned' : 'unassigned',
            updatedBy: userId,
          },
        });

        const alloc = await TaskAllocation.findOneAndUpdate(
          { projectId: project._id, taskId: task._id },
          {
            $set: {
              sprintId: task.sprintId,
              recommendedRole: rec.recommendedRole || task.recommendedTeamRole,
              suggestedAssigneeId: suggestedUserId,
              assignedMemberId: suggestedUserId,
              estimatedHours: task.estimatedHours,
              assignmentRationale: rec.assignmentRationale,
              workloadImpact: rec.workloadImpact,
              generationStatus: 'generated',
              approvalStatus: 'pending_review',
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
            $setOnInsert: {
              projectId: project._id,
              taskId: task._id,
            },
          },
          { upsert: true, returnDocument: 'after' }
        );
        updatedIds.push(alloc._id);
      }

      const allocations = await TaskAllocation.find({ projectId: project._id })
        .populate('taskId', 'code title category estimatedHours priority executionStatus')
        .populate('suggestedAssigneeId', 'name email')
        .populate('assignedMemberId', 'name email')
        .lean();

      return {
        generatedIds: updatedIds,
        payload: { allocations },
      };
    },
  });
}

module.exports = {
  generateTaskAllocations,
};
