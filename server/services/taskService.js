const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { Sprint } = require('../models/Sprint');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { Task } = require('../models/Task');
const { TaskAllocation } = require('../models/TaskAllocation');
const AppError = require('../utils/AppError');
const { wouldCreateTaskCycle } = require('../utils/dependencyGraph');
const { round1 } = require('../utils/capacityAndWorkload');
const { recalculateSprintMetrics } = require('./sprintService');

function populateTaskQuery(query) {
  return query
    .populate('sprintId', 'code name sprintNumber executionStatus')
    .populate('userStoryId', 'code title approvalStatus')
    .populate('epicId', 'code title')
    .populate('assigneeId', 'name email')
    .populate('dependencies.prerequisiteTaskId', 'code title approvalStatus')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function validateAssigneeInProject(projectId, assigneeId) {
  if (!assigneeId) return null;
  const member = await ProjectMember.findOne({ projectId, userId: assigneeId })
    .populate('userId', 'name email isActive')
    .lean();
  if (!member || !member.userId || member.userId.isActive === false) {
    throw new AppError(
      'Assigned user must be an active member of this project.',
      400,
      'INVALID_TASK_ASSIGNEE'
    );
  }
  return member.userId._id;
}

async function validateTaskDependencies(projectId, currentTaskId, rawDependencies = []) {
  if (!rawDependencies || rawDependencies.length === 0) return [];

  const allProjectTasks = await Task.find({ projectId }).lean();
  const taskById = new Map(allProjectTasks.map((t) => [String(t._id), t]));
  const cleaned = [];
  const seen = new Set();

  for (const dep of rawDependencies) {
    const prereqId = String(dep.prerequisiteTaskId);
    if (currentTaskId && prereqId === String(currentTaskId)) {
      throw new AppError(
        'A task cannot depend on itself.',
        400,
        'SELF_DEPENDENCY_FORBIDDEN'
      );
    }
    if (!taskById.has(prereqId)) {
      throw new AppError(
        'Prerequisite task must belong to this project.',
        400,
        'INVALID_DEPENDENCY_REFERENCE'
      );
    }
    if (seen.has(prereqId)) continue;
    seen.add(prereqId);
    cleaned.push({
      prerequisiteTaskId: prereqId,
      reason: dep.reason || 'Technical prerequisite',
    });
  }

  if (currentTaskId) {
    const cycle = wouldCreateTaskCycle(
      allProjectTasks,
      currentTaskId,
      cleaned.map((d) => d.prerequisiteTaskId)
    );
    if (cycle) {
      throw new AppError(cycle.message, 400, 'CIRCULAR_DEPENDENCY_DETECTED', [
        {
          field: 'dependencies',
          message: `${cycle.message}. ${cycle.resolutionRecommendation}`,
        },
      ]);
    }
  }

  return cleaned;
}

async function listTasks(projectId, query = {}) {
  const filter = { projectId };
  if (query.sprintId) filter.sprintId = query.sprintId;
  if (query.userStoryId) filter.userStoryId = query.userStoryId;
  if (query.recommendedTeamRole) filter.recommendedTeamRole = query.recommendedTeamRole;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (query.unassignedOnly === 'true') {
    filter.assigneeId = null;
  } else if (query.assigneeId) {
    filter.assigneeId = query.assigneeId === 'unassigned' ? null : query.assigneeId;
  }

  const [tasks, allocations] = await Promise.all([
    populateTaskQuery(Task.find(filter).sort({ createdAt: 1 })).lean(),
    TaskAllocation.find({ projectId })
      .populate('suggestedAssigneeId', 'name email')
      .populate('assignedMemberId', 'name email')
      .lean(),
  ]);

  const allocMap = new Map(allocations.map((a) => [String(a.taskId), a]));
  return tasks.map((t) => ({
    ...t,
    allocation: allocMap.get(String(t._id)) || null,
  }));
}

async function createManualTask(projectId, userId, payload) {
  const [sprint, story, backlogItem, criteriaIds] = await Promise.all([
    Sprint.findOne({ _id: payload.sprintId, projectId }),
    UserStory.findOne({ _id: payload.userStoryId, projectId }).lean(),
    BacklogItem.findOne({ projectId, userStoryId: payload.userStoryId }).lean(),
    AcceptanceCriteria.find({ projectId, userStoryId: payload.userStoryId, approvalStatus: 'approved' })
      .distinct('_id'),
  ]);

  if (!sprint) {
    throw new AppError('Target sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
  }
  if (!story || story.approvalStatus !== 'approved') {
    throw new AppError(
      'Tasks can only be created under approved user stories.',
      400,
      'UNAPPROVED_STORY_FORBIDDEN'
    );
  }

  const validAssigneeId = await validateAssigneeInProject(projectId, payload.assigneeId);
  const validDeps = await validateTaskDependencies(projectId, null, payload.dependencies);

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.task': 1 },
      $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );
  const code = `${updatedProject.key}-TSK-${updatedProject.counters.task}`;

  const task = await Task.create({
    projectId,
    sprintId: sprint._id,
    userStoryId: story._id,
    backlogItemId: backlogItem?._id || null,
    epicId: story.epicId,
    relatedAcceptanceCriteriaIds: criteriaIds,
    code,
    title: payload.title,
    description: payload.description,
    category: payload.category,
    requiredSkills: payload.requiredSkills || [],
    recommendedTeamRole: payload.recommendedTeamRole,
    assigneeId: validAssigneeId,
    assignmentStatus: validAssigneeId ? 'assigned' : 'unassigned',
    estimatedHours: round1(payload.estimatedHours),
    priority: payload.priority || 'medium',
    dependencies: validDeps,
    expectedDeliverables: payload.expectedDeliverables || [],
    definitionOfDone: payload.definitionOfDone || [],
    dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    gitBranch: payload.gitBranch || '',
    gitCommitRef: payload.gitCommitRef || '',
    generationStatus: 'manual',
    approvalStatus: payload.approveImmediately ? 'approved' : 'pending_review',
    approvedBy: payload.approveImmediately ? userId : null,
    approvedAt: payload.approveImmediately ? new Date() : null,
    executionStatus: payload.executionStatus || 'todo',
    createdBy: userId,
    updatedBy: userId,
  });

  await TaskAllocation.create({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    recommendedRole: payload.recommendedTeamRole,
    suggestedAssigneeId: validAssigneeId,
    assignedMemberId: validAssigneeId,
    estimatedHours: round1(payload.estimatedHours),
    assignmentRationale: validAssigneeId
      ? 'Manually created and assigned to project member.'
      : `Manually created with role-based allocation (${payload.recommendedTeamRole}).`,
    workloadImpact: `Adds ${round1(payload.estimatedHours)}h to ${payload.recommendedTeamRole}`,
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    updatedBy: userId,
  });

  await recalculateSprintMetrics(projectId, sprint._id);
  return populateTaskQuery(Task.findById(task._id)).lean();
}

async function updateTask(projectId, taskId, userId, updates) {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }

  const prevSprintId = String(task.sprintId);

  if (updates.sprintId !== undefined && String(updates.sprintId) !== prevSprintId) {
    const destSprint = await Sprint.findOne({ _id: updates.sprintId, projectId });
    if (!destSprint) {
      throw new AppError('Destination sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
    }
    task.sprintId = destSprint._id;
  }

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.description !== undefined) task.description = updates.description;
  if (updates.category !== undefined) task.category = updates.category;
  if (updates.requiredSkills !== undefined) task.requiredSkills = updates.requiredSkills;
  if (updates.recommendedTeamRole !== undefined) {
    task.recommendedTeamRole = updates.recommendedTeamRole;
  }
  if (updates.assigneeId !== undefined) {
    const validAssigneeId = await validateAssigneeInProject(projectId, updates.assigneeId);
    task.assigneeId = validAssigneeId;
    task.assignmentStatus = validAssigneeId ? 'assigned' : 'unassigned';
  }
  if (updates.estimatedHours !== undefined) {
    task.estimatedHours = round1(updates.estimatedHours);
  }
  if (updates.priority !== undefined) task.priority = updates.priority;
  if (updates.expectedDeliverables !== undefined) {
    task.expectedDeliverables = updates.expectedDeliverables;
  }
  if (updates.definitionOfDone !== undefined) task.definitionOfDone = updates.definitionOfDone;
  if (updates.executionStatus !== undefined) task.executionStatus = updates.executionStatus;
  if (updates.dependencies !== undefined) {
    task.dependencies = await validateTaskDependencies(projectId, task._id, updates.dependencies);
  }

  if (task.generationStatus === 'generated') task.generationStatus = 'edited';
  task.needsReview = false;
  task.needsReviewReason = '';
  task.updatedBy = userId;
  await task.save();

  await TaskAllocation.findOneAndUpdate(
    { projectId, taskId: task._id },
    {
      $set: {
        sprintId: task.sprintId,
        recommendedRole: task.recommendedTeamRole,
        assignedMemberId: task.assigneeId,
        estimatedHours: task.estimatedHours,
        generationStatus: 'edited',
        updatedBy: userId,
      },
    }
  );

  await recalculateSprintMetrics(projectId, prevSprintId);
  if (String(task.sprintId) !== prevSprintId) {
    await recalculateSprintMetrics(projectId, task.sprintId);
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
  });

  return populateTaskQuery(Task.findById(task._id)).lean();
}

async function assignTask(projectId, taskId, userId, { assigneeId, recommendedTeamRole, assignmentRationale }) {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }

  const validAssigneeId = await validateAssigneeInProject(projectId, assigneeId);
  task.assigneeId = validAssigneeId;
  task.assignmentStatus = validAssigneeId ? 'assigned' : 'unassigned';
  if (recommendedTeamRole !== undefined) task.recommendedTeamRole = recommendedTeamRole;
  if (task.generationStatus === 'generated') task.generationStatus = 'edited';
  task.updatedBy = userId;
  await task.save();

  await TaskAllocation.findOneAndUpdate(
    { projectId, taskId: task._id },
    {
      $set: {
        sprintId: task.sprintId,
        recommendedRole: task.recommendedTeamRole,
        assignedMemberId: validAssigneeId,
        estimatedHours: task.estimatedHours,
        ...(assignmentRationale ? { assignmentRationale } : {}),
        generationStatus: 'edited',
        updatedBy: userId,
      },
      $setOnInsert: { projectId, taskId: task._id },
    },
    { upsert: true }
  );

  return populateTaskQuery(Task.findById(task._id)).lean();
}

async function approveOrRejectTask(projectId, taskId, userId, action = 'approve') {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  task.approvalStatus = nextStatus;
  task.approvedBy = nextStatus === 'approved' ? userId : null;
  task.approvedAt = nextStatus === 'approved' ? now : null;
  task.needsReview = false;
  task.needsReviewReason = '';
  task.updatedBy = userId;
  await task.save();

  await TaskAllocation.findOneAndUpdate(
    { projectId, taskId: task._id },
    { $set: { approvalStatus: nextStatus, updatedBy: userId } }
  );

  await recalculateSprintMetrics(projectId, task.sprintId);
  return populateTaskQuery(Task.findById(task._id)).lean();
}

async function bulkApproveTasks(
  projectId,
  userId,
  { taskIds = [], sprintId = null, scope = 'selected', action = 'approve' } = {}
) {
  let targetIds = taskIds;
  if (scope === 'all_eligible') {
    const filter = { projectId };
    if (sprintId) filter.sprintId = sprintId;
    if (action === 'approve') {
      filter.$or = [
        { approvalStatus: { $in: ['pending_review', 'rejected'] } },
        { approvalStatus: 'approved', needsReview: true },
      ];
    } else {
      filter.approvalStatus = { $ne: 'rejected' };
    }
    targetIds = await Task.find(filter).distinct('_id');
  } else {
    const found = await Task.find({ _id: { $in: taskIds }, projectId }).distinct('_id');
    if (found.length !== taskIds.length) {
      throw new AppError('One or more tasks were not found in this project.', 404, 'TASK_NOT_FOUND');
    }
  }

  if (targetIds.length === 0) return [];

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await Promise.all([
    Task.updateMany(
      { _id: { $in: targetIds }, projectId },
      {
        $set: {
          approvalStatus: nextStatus,
          approvedBy: nextStatus === 'approved' ? userId : null,
          approvedAt: nextStatus === 'approved' ? now : null,
          needsReview: false,
          needsReviewReason: '',
          updatedBy: userId,
        },
      }
    ),
    TaskAllocation.updateMany(
      { taskId: { $in: targetIds }, projectId },
      { $set: { approvalStatus: nextStatus, updatedBy: userId } }
    ),
  ]);

  const affectedSprintIds = await Task.find({ _id: { $in: targetIds } }).distinct('sprintId');
  for (const sId of affectedSprintIds) {
    await recalculateSprintMetrics(projectId, sId);
  }

  return populateTaskQuery(
    Task.find({ _id: { $in: targetIds }, projectId }).sort({ createdAt: 1 })
  ).lean();
}

async function deleteTask(projectId, taskId) {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }

  await Promise.all([
    TaskAllocation.deleteMany({ projectId, taskId: task._id }),
    Task.updateMany(
      { projectId, 'dependencies.prerequisiteTaskId': task._id },
      { $pull: { dependencies: { prerequisiteTaskId: task._id } } }
    ),
    Task.findByIdAndDelete(task._id),
  ]);

  await recalculateSprintMetrics(projectId, task.sprintId);
  return { deletedTaskId: taskId };
}

module.exports = {
  listTasks,
  createManualTask,
  updateTask,
  assignTask,
  approveOrRejectTask,
  bulkApproveTasks,
  deleteTask,
};
