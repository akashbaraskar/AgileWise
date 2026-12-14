const AppError = require('../utils/AppError');
const Project = require('../models/Project');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { TeamCapacity } = require('../models/TeamCapacity');
const { BacklogItem } = require('../models/BacklogItem');
const { TaskComment } = require('../models/TaskComment');
const { TaskActivity } = require('../models/TaskActivity');
const { TaskBlocker } = require('../models/TaskBlocker');
const { SprintAnalysis } = require('../models/SprintAnalysis');
const { TaskReallocationRecommendation } = require('../models/TaskReallocationRecommendation');
const { SprintReview } = require('../models/SprintReview');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { DevelopmentWorkspace } = require('../models/DevelopmentWorkspace');
const { DevelopmentGuide } = require('../models/DevelopmentGuide');
const { ProjectPlan } = require('../models/ProjectPlan');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { ProjectReport } = require('../models/ProjectReport');
const { AnalyticsSnapshot } = require('../models/AnalyticsSnapshot');
const ProjectMember = require('../models/ProjectMember');
const { resolveEffectivePermissions } = require('../utils/permissions');
const { round1 } = require('../utils/capacityAndWorkload');
const { recalculateSprintMetrics } = require('./sprintService');
const { analyzeSprintProgressWithAi } = require('./ai/sprintProgressAnalysisService');
const { generateTaskReallocationWithAi } = require('./ai/taskReallocationService');
const { generateSprintReviewWithAi } = require('./ai/sprintReviewService');

const BOARD_COLUMNS = ['backlog', 'todo', 'in_progress', 'in_review', 'testing', 'done', 'blocked'];

const WORKFLOW_PROGRESS_RANK = Object.freeze({
  backlog: 0,
  todo: 1,
  in_progress: 2,
  in_review: 3,
  testing: 4,
  done: 5,
  blocked: -1,
});

const ALLOWED_TRANSITIONS = Object.freeze({
  backlog: ['backlog', 'todo', 'in_progress', 'blocked'],
  todo: ['todo', 'backlog', 'in_progress', 'blocked'],
  in_progress: ['in_progress', 'backlog', 'todo', 'in_review', 'blocked'],
  in_review: ['in_review', 'in_progress', 'testing', 'blocked'],
  testing: ['testing', 'in_progress', 'in_review', 'done', 'blocked'],
  done: ['done', 'in_progress', 'testing'],
  blocked: ['blocked', 'backlog', 'todo', 'in_progress', 'in_review', 'testing'],
});

const RETURN_REASON_REQUIRED = new Set([
  'in_review->in_progress',
  'testing->in_progress',
  'testing->in_review',
  'done->in_progress',
  'done->testing',
]);

const REVIEW_PERMISSION_REQUIRED = new Set([
  'in_review->testing',
  'in_review->in_progress',
  'testing->done',
  'testing->in_progress',
  'testing->in_review',
  'done->in_progress',
  'done->testing',
]);

function normalizeBoardColumn(status) {
  if (BOARD_COLUMNS.includes(status)) return status;
  return 'todo';
}

function getEffectivePermissionsForMember(member) {
  if (!member) return [];
  return resolveEffectivePermissions(member.role, member.customPermissions);
}

async function logTaskActivity({
  projectId,
  sprintId,
  taskId,
  actorId,
  actionType,
  summary,
  fromStatus = '',
  toStatus = '',
  reason = '',
  metadata = null,
}) {
  return TaskActivity.create({
    projectId,
    sprintId,
    taskId,
    actorId,
    actionType,
    summary,
    fromStatus,
    toStatus,
    reason,
    metadata,
  });
}

function computeSprintProgressMetrics({
  sprint,
  tasks = [],
  stories = [],
  criteria = [],
  openBlockersCount = 0,
}) {
  const now = new Date();
  const activeTasks = tasks.filter((t) => t.approvalStatus !== 'rejected');
  const totalTasks = activeTasks.length;

  const columnCounts = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    in_review: 0,
    testing: 0,
    done: 0,
    blocked: 0,
  };

  let completedTasks = 0;
  let blockedTasksCount = 0;
  let overdueTasksCount = 0;
  let totalEstimatedHours = 0;
  let totalActualHours = 0;

  for (const task of activeTasks) {
    const col = normalizeBoardColumn(task.executionStatus);
    columnCounts[col] = (columnCounts[col] || 0) + 1;
    if (col === 'done') completedTasks += 1;
    if (task.isBlocked || task.executionStatus === 'blocked') blockedTasksCount += 1;
    if (task.dueDate && new Date(task.dueDate) < now && col !== 'done') {
      overdueTasksCount += 1;
    }
    totalEstimatedHours += Number(task.estimatedHours) || 0;
    totalActualHours += Number(task.actualHours) || 0;
  }

  const totalStoriesCount = stories.length;
  const completedStoriesCount = stories.filter((s) => s.executionStatus === 'completed').length;

  const assignedStoryMetaMap = new Map(
    (sprint.assignedStories || []).map((a) => [String(a.userStoryId), Number(a.storyPoints) || 0])
  );
  let totalStoryPoints = 0;
  let completedStoryPoints = 0;
  for (const story of stories) {
    const pts =
      Number(story.estimatedStoryPoints) ||
      assignedStoryMetaMap.get(String(story._id)) ||
      0;
    totalStoryPoints += pts;
    if (story.executionStatus === 'completed') {
      completedStoryPoints += pts;
    }
  }

  const acSummary = {
    total: criteria.length,
    passed: criteria.filter((c) => c.verificationStatus === 'passed').length,
    failed: criteria.filter((c) => c.verificationStatus === 'failed').length,
    pending: criteria.filter((c) => !c.verificationStatus || c.verificationStatus === 'pending').length,
  };

  let daysRemaining = null;
  let daysElapsed = null;
  let timelineNote = 'Relative sprint dates active until start/end dates are confirmed.';
  const startDate = sprint.actualStartDate || sprint.plannedStartDate;
  const endDate = sprint.actualEndDate || sprint.plannedEndDate;

  if (startDate && endDate) {
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const nowMs = now.getTime();
    daysElapsed = Math.max(0, Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24)));
    daysRemaining = Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24));
    timelineNote =
      daysRemaining < 0
        ? `Sprint is ${Math.abs(daysRemaining)} day(s) past planned end date.`
        : `${daysRemaining} day(s) remaining in sprint window.`;
  } else if (sprint.relativeWindow) {
    timelineNote = `Schedule: ${sprint.relativeWindow} (relative timeline)`;
  }

  return {
    totalTasks,
    completedTasks,
    remainingTasks: Math.max(0, totalTasks - completedTasks),
    taskCompletionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    columnCounts,
    blockedTasksCount,
    overdueTasksCount,
    unresolvedBlockersCount: openBlockersCount,
    totalStoriesCount,
    completedStoriesCount,
    storyCompletionPercent:
      totalStoriesCount > 0 ? Math.round((completedStoriesCount / totalStoriesCount) * 100) : 0,
    totalStoryPoints: round1(totalStoryPoints),
    completedStoryPoints: round1(completedStoryPoints),
    remainingStoryPoints: round1(Math.max(0, totalStoryPoints - completedStoryPoints)),
    storyPointsCompletionPercent:
      totalStoryPoints > 0 ? Math.round((completedStoryPoints / totalStoryPoints) * 100) : 0,
    totalEstimatedHours: round1(totalEstimatedHours),
    totalActualHours: round1(totalActualHours),
    hoursProgressPercent:
      totalEstimatedHours > 0 ? Math.round((totalActualHours / totalEstimatedHours) * 100) : 0,
    acceptanceCriteriaSummary: acSummary,
    daysElapsed,
    daysRemaining,
    timelineNote,
  };
}

async function computeBoardTeamWorkload({ projectId, tasks = [] }) {
  const [members, teamCapacity] = await Promise.all([
    ProjectMember.find({ projectId }).populate('userId', 'name email avatarUrl').lean(),
    TeamCapacity.findOne({ projectId }).lean(),
  ]);

  const capacityByUserId = new Map();
  for (const mc of teamCapacity?.memberCapacities || []) {
    if (mc.userId) {
      capacityByUserId.set(String(mc.userId), Number(mc.availableHoursPerSprint) || 0);
    }
  }

  const defaultMemberCapacity =
    members.length > 0 && teamCapacity?.totalAvailableDevHoursPerSprint
      ? round1(teamCapacity.totalAvailableDevHoursPerSprint / members.length)
      : 0;

  const now = new Date();
  const tasksByUser = new Map();
  let unassignedTasksCount = 0;
  let unassignedHours = 0;

  for (const t of tasks) {
    const uid = t.assigneeId ? String(t.assigneeId._id || t.assigneeId) : null;
    if (!uid) {
      unassignedTasksCount += 1;
      unassignedHours += Number(t.estimatedHours) || 0;
      continue;
    }
    if (!tasksByUser.has(uid)) tasksByUser.set(uid, []);
    tasksByUser.get(uid).push(t);
  }

  const memberWorkloads = members
    .filter((m) => m.userId)
    .map((member) => {
      const uid = String(member.userId._id);
      const assigned = tasksByUser.get(uid) || [];
      const active = assigned.filter((t) => normalizeBoardColumn(t.executionStatus) !== 'done');
      const done = assigned.filter((t) => normalizeBoardColumn(t.executionStatus) === 'done');
      const blocked = assigned.filter((t) => t.isBlocked || t.executionStatus === 'blocked');
      const overdue = assigned.filter(
        (t) => t.dueDate && new Date(t.dueDate) < now && normalizeBoardColumn(t.executionStatus) !== 'done'
      );

      const totalEstimatedHours = round1(
        assigned.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0)
      );
      const activeHours = round1(
        active.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0)
      );
      const totalActualHours = round1(
        assigned.reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0)
      );
      const configuredCap = capacityByUserId.get(uid);
      const capacityHours =
        configuredCap !== undefined ? configuredCap : defaultMemberCapacity;
      const utilizationPercent =
        capacityHours > 0 ? Math.round((totalEstimatedHours / capacityHours) * 100) : null;

      let workloadStatus = 'unconfigured';
      if (capacityHours > 0) {
        if (utilizationPercent > 100) workloadStatus = 'overloaded';
        else if (utilizationPercent >= 70) workloadStatus = 'balanced';
        else workloadStatus = 'available';
      }

      return {
        userId: uid,
        name: member.userId.name,
        email: member.userId.email,
        avatarUrl: member.userId.avatarUrl || '',
        role: member.role,
        totalTasks: assigned.length,
        activeTasks: active.length,
        completedTasks: done.length,
        blockedTasks: blocked.length,
        overdueTasks: overdue.length,
        totalEstimatedHours,
        activeHours,
        totalActualHours,
        capacityHours,
        remainingCapacityHours:
          capacityHours > 0 ? round1(Math.max(0, capacityHours - totalEstimatedHours)) : 0,
        utilizationPercent,
        workloadStatus,
      };
    });

  const roleMap = new Map();
  for (const t of tasks) {
    const roleName = t.recommendedTeamRole || 'Unassigned Role';
    if (!roleMap.has(roleName)) {
      roleMap.set(roleName, { roleName, tasksCount: 0, completedTasksCount: 0, estimatedHours: 0, actualHours: 0 });
    }
    const entry = roleMap.get(roleName);
    entry.tasksCount += 1;
    if (normalizeBoardColumn(t.executionStatus) === 'done') entry.completedTasksCount += 1;
    entry.estimatedHours = round1(entry.estimatedHours + (Number(t.estimatedHours) || 0));
    entry.actualHours = round1(entry.actualHours + (Number(t.actualHours) || 0));
  }

  return {
    members: memberWorkloads,
    byRecommendedRole: Array.from(roleMap.values()),
    unassignedTasksCount,
    unassignedHours: round1(unassignedHours),
    overloadedMembersCount: memberWorkloads.filter((m) => m.workloadStatus === 'overloaded').length,
  };
}

async function syncUserStoryExecutionStatus(projectId, userStoryId, actorId = null) {
  const story = await UserStory.findOne({ _id: userStoryId, projectId });
  if (!story) return null;

  const [storyTasks, storyCriteria, storyTests, openSevereBugs] = await Promise.all([
    Task.find({ projectId, userStoryId, approvalStatus: { $ne: 'rejected' } })
      .select('executionStatus')
      .lean(),
    AcceptanceCriteria.find({ projectId, userStoryId, approvalStatus: 'approved' })
      .select('verificationStatus')
      .lean(),
    TestCase.find({ projectId, userStoryId, approvalStatus: { $ne: 'rejected' } })
      .select('executionStatus')
      .lean(),
    Bug.countDocuments({
      projectId,
      userStoryId,
      status: { $nin: ['resolved', 'closed'] },
      severity: { $in: ['critical', 'high'] },
    }),
  ]);

  if (storyTasks.length === 0) {
    story.executionStatus = 'not_started';
    story.completedAt = null;
    story.completedBy = null;
    await story.save();
    return story;
  }

  const allTasksDone = storyTasks.every((t) => t.executionStatus === 'done');
  const anyTaskStarted = storyTasks.some((t) => t.executionStatus !== 'todo');
  const allMandatoryAcPassed =
    storyCriteria.length === 0 ||
    storyCriteria.every((c) => c.verificationStatus === 'passed');
  const allTestsPassedIfAny =
    storyTests.length === 0 ||
    storyTests.every((tc) => tc.executionStatus === 'passed');

  if (allTasksDone && allMandatoryAcPassed && allTestsPassedIfAny && openSevereBugs === 0) {
    story.executionStatus = 'completed';
    story.workflowStatus = 'done';
    story.developmentStatus = 'development_completed';
    story.qaStatus = 'passed';
    if (!story.completedAt) story.completedAt = new Date();
    if (actorId && !story.completedBy) story.completedBy = actorId;
  } else if (anyTaskStarted || allTasksDone) {
    story.executionStatus = 'in_progress';
    if (['product_backlog', 'ready_for_development', 'done'].includes(story.workflowStatus)) {
      story.workflowStatus = allTasksDone ? 'testing' : 'in_progress';
      story.developmentStatus = allTasksDone ? 'development_completed' : 'in_progress';
    }
    story.completedAt = null;
    story.completedBy = null;
  } else {
    story.executionStatus = 'not_started';
    story.completedAt = null;
    story.completedBy = null;
  }

  await story.save();
  return story;
}

async function ensureTaskWritable(projectId, taskId) {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
  }
  if (!task.sprintId) {
    throw new AppError(
      'This task was returned to the Product Backlog and is not assigned to a sprint board.',
      409,
      'TASK_NOT_IN_SPRINT'
    );
  }
  const sprint = await Sprint.findOne({ _id: task.sprintId, projectId });
  if (!sprint) {
    throw new AppError('Parent sprint not found', 404, 'SPRINT_NOT_FOUND');
  }
  if (sprint.executionStatus === 'completed') {
    throw new AppError(
      'This sprint has been completed and its Kanban snapshot is read-only.',
      409,
      'SPRINT_COMPLETED_LOCKED'
    );
  }
  if (sprint.executionStatus === 'cancelled') {
    throw new AppError('Cannot modify tasks inside a cancelled sprint.', 409, 'SPRINT_CANCELLED');
  }
  if (sprint.executionStatus !== 'active') {
    throw new AppError(
      `Sprint ${sprint.code} must be active to execute tasks on the Kanban board.`,
      409,
      'SPRINT_NOT_ACTIVE'
    );
  }
  if (task.approvalStatus !== 'approved') {
    throw new AppError(
      'Only approved sprint tasks can be executed on the Kanban board.',
      400,
      'TASK_NOT_APPROVED'
    );
  }
  return { task, sprint };
}

async function getSprintKanbanBoard(projectId, sprintId) {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId }).lean();
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }

  const storyIds = (sprint.assignedStories || []).map((a) => a.userStoryId);

  const [
    project,
    plan,
    technologyRec,
    allSprints,
    rawTasks,
    unapprovedTasksCount,
    stories,
    criteria,
    openBlockers,
    commentCountsRaw,
    taskGuides,
    latestAnalysis,
    latestReallocation,
    sprintReview,
    members,
  ] = await Promise.all([
    Project.findById(projectId).select('_id name key description status workflowMeta').lean(),
    ProjectPlan.findOne({ projectId }).select('architecture approvalStatus').lean(),
    TechnologyRecommendation.findOne({ projectId }).select('technologies stackRationale').lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .select('_id sprintNumber code name goal relativeWindow durationWeeks executionStatus approvalStatus plannedStartDate plannedEndDate actualStartDate actualEndDate totalStoryPoints estimatedCapacityPoints')
      .lean(),
    Task.find({ projectId, sprintId, approvalStatus: 'approved' })
      .populate('assigneeId', 'name email avatarUrl')
      .populate('userStoryId', 'code title suggestedPriority estimatedStoryPoints executionStatus')
      .populate('epicId', 'code title')
      .populate('backlogItemId', 'code priority implementationOrder')
      .populate('dependencies.prerequisiteTaskId', 'code title executionStatus')
      .populate(
        'relatedAcceptanceCriteriaIds',
        'code title given when then verificationStatus testingNotes verifiedAt approvalStatus'
      )
      .sort({ boardOrder: 1, createdAt: 1 })
      .lean(),
    Task.countDocuments({ projectId, sprintId, approvalStatus: 'pending_review' }),
    UserStory.find({ projectId, _id: { $in: storyIds } })
      .select('_id code title description suggestedPriority estimatedStoryPoints executionStatus completedAt')
      .lean(),
    AcceptanceCriteria.find({ projectId, userStoryId: { $in: storyIds }, approvalStatus: 'approved' })
      .populate('verifiedBy', 'name email')
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    TaskBlocker.find({ projectId, sprintId, status: 'open' })
      .populate('reportedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean(),
    TaskComment.aggregate([
      { $match: { projectId: sprint.projectId, sprintId: sprint._id } },
      { $group: { _id: '$taskId', count: { $sum: 1 } } },
    ]),
    DevelopmentGuide.find({ projectId, sprintId }).select('taskId guide.generatedAt implementationPrompt.generatedAt').lean(),
    SprintAnalysis.findOne({ projectId, sprintId }).sort({ createdAt: -1 }).lean(),
    TaskReallocationRecommendation.findOne({ projectId, sprintId }).sort({ createdAt: -1 }).lean(),
    SprintReview.findOne({ projectId, sprintId }).lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email avatarUrl').lean(),
  ]);

  const now = new Date();
  const commentCountMap = new Map(commentCountsRaw.map((row) => [String(row._id), row.count]));
  const guideMap = new Map(taskGuides.map((g) => [String(g.taskId), g]));
  const blockersByTaskMap = new Map();
  for (const b of openBlockers) {
    const key = String(b.taskId);
    if (!blockersByTaskMap.has(key)) blockersByTaskMap.set(key, []);
    blockersByTaskMap.get(key).push(b);
  }

  const criteriaByStoryMap = new Map();
  for (const ac of criteria) {
    const key = String(ac.userStoryId);
    if (!criteriaByStoryMap.has(key)) criteriaByStoryMap.set(key, []);
    criteriaByStoryMap.get(key).push(ac);
  }

  const enrichedTasks = rawTasks.map((task) => {
    const col = normalizeBoardColumn(task.executionStatus);
    const taskBlockers = blockersByTaskMap.get(String(task._id)) || [];
    const incompleteDependencies = (task.dependencies || []).filter(
      (dep) => dep.prerequisiteTaskId && dep.prerequisiteTaskId.executionStatus !== 'done'
    );
    const storyAcList =
      task.relatedAcceptanceCriteriaIds && task.relatedAcceptanceCriteriaIds.length > 0
        ? task.relatedAcceptanceCriteriaIds
        : criteriaByStoryMap.get(String(task.userStoryId?._id || task.userStoryId)) || [];

    const guideMeta = guideMap.get(String(task._id));

    return {
      ...task,
      boardColumn: col,
      isBlocked: Boolean(task.isBlocked || task.executionStatus === 'blocked' || taskBlockers.length > 0),
      openBlockersCount: taskBlockers.length,
      openBlockers: taskBlockers,
      commentCount: commentCountMap.get(String(task._id)) || 0,
      isOverdue: Boolean(task.dueDate && new Date(task.dueDate) < now && col !== 'done'),
      incompleteDependenciesCount: incompleteDependencies.length,
      incompleteDependencyCodes: incompleteDependencies.map(
        (d) => d.prerequisiteTaskId?.code || 'TASK'
      ),
      storyAcceptanceCriteria: storyAcList,
      hasDevelopmentGuide: Boolean(guideMeta?.guide?.generatedAt),
      hasImplementationPrompt: Boolean(guideMeta?.implementationPrompt?.generatedAt),
      version: task.__v || 0,
    };
  });

  const columns = {
    backlog: enrichedTasks.filter((t) => t.boardColumn === 'backlog'),
    todo: enrichedTasks.filter((t) => t.boardColumn === 'todo'),
    in_progress: enrichedTasks.filter((t) => t.boardColumn === 'in_progress'),
    in_review: enrichedTasks.filter((t) => t.boardColumn === 'in_review'),
    testing: enrichedTasks.filter((t) => t.boardColumn === 'testing'),
    done: enrichedTasks.filter((t) => t.boardColumn === 'done'),
    blocked: enrichedTasks.filter((t) => t.boardColumn === 'blocked'),
  };

  const progress = computeSprintProgressMetrics({
    sprint,
    tasks: enrichedTasks,
    stories,
    criteria,
    openBlockersCount: openBlockers.length,
  });

  const workload = await computeBoardTeamWorkload({ projectId, tasks: enrichedTasks });

  return {
    project,
    architecture: plan?.architecture || null,
    technologyStack: technologyRec?.technologies || [],
    sprint,
    sprints: allSprints,
    isReadOnly: sprint.executionStatus === 'completed' || sprint.executionStatus === 'cancelled',
    unapprovedTasksCount,
    tasks: enrichedTasks,
    columns,
    stories,
    criteria,
    openBlockers,
    progress,
    workload,
    latestAnalysis,
    latestReallocation,
    sprintReview,
    members: members
      .filter((m) => m.userId)
      .map((m) => ({
        userId: m.userId._id,
        name: m.userId.name,
        email: m.userId.email,
        avatarUrl: m.userId.avatarUrl || '',
        role: m.role,
      })),
  };
}

async function moveTaskOnBoard(
  projectId,
  taskId,
  actorMember,
  { targetStatus, targetOrder, reason = '', expectedVersion }
) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);
  const actorId = actorMember.userId._id || actorMember.userId;

  if (expectedVersion !== undefined && Number(task.__v || 0) !== Number(expectedVersion)) {
    throw new AppError(
      'This task was updated by another teammate. Refresh the board and try again.',
      409,
      'TASK_VERSION_CONFLICT'
    );
  }

  const currentStatus = normalizeBoardColumn(task.executionStatus);
  const allowedTargets = ALLOWED_TRANSITIONS[currentStatus] || ['todo', 'in_progress'];
  if (!allowedTargets.includes(targetStatus)) {
    throw new AppError(
      `Invalid status transition from "${currentStatus}" to "${targetStatus}". Tasks must follow To Do -> In Progress -> In Review -> Testing -> Done.`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const transitionKey = `${currentStatus}->${targetStatus}`;
  const isReorderingOnly = currentStatus === targetStatus;

  if (!isReorderingOnly) {
    const permissions = getEffectivePermissionsForMember(actorMember);
    if (REVIEW_PERMISSION_REQUIRED.has(transitionKey) && !permissions.includes('task:review')) {
      throw new AppError(
        'Only Project Owners, Product Owners, or authorized reviewers can approve review, sign off QA testing, or return reviewed work.',
        403,
        'UNAUTHORIZED_REVIEW_TRANSITION'
      );
    }

    if (RETURN_REASON_REQUIRED.has(transitionKey) && (!reason || reason.trim().length < 3)) {
      throw new AppError(
        'A clear reason (at least 3 characters) is required when returning a task from review, testing, or done.',
        400,
        'RETURN_REASON_REQUIRED'
      );
    }

    const currentRank = WORKFLOW_PROGRESS_RANK[currentStatus] ?? 0;
    const targetRank = WORKFLOW_PROGRESS_RANK[targetStatus] ?? 0;
    const forwardRank = targetStatus === 'blocked' ? 0 : targetRank - currentRank;
    if (forwardRank > 0 && task.isBlocked) {
      throw new AppError(
        'Cannot advance a blocked task until its open blockers are resolved.',
        409,
        'TASK_BLOCKED'
      );
    }

    if (forwardRank > 0 && task.dependencies?.length > 0) {
      const prereqIds = task.dependencies.map((d) => d.prerequisiteTaskId);
      const prereqTasks = await Task.find({
        _id: { $in: prereqIds },
        projectId,
      })
        .select('code title executionStatus')
        .lean();

      const incompletePrereqs = prereqTasks.filter((p) => p.executionStatus !== 'done');
      if (incompletePrereqs.length > 0) {
        throw new AppError(
          `Blocked by incomplete prerequisite task(s): ${incompletePrereqs.map((p) => p.code).join(', ')}.`,
          409,
          'DEPENDENCY_INCOMPLETE',
          { incompletePrerequisites: incompletePrereqs }
        );
      }
    }

    if (targetStatus === 'done') {
      const acFilter =
        task.relatedAcceptanceCriteriaIds && task.relatedAcceptanceCriteriaIds.length > 0
          ? { _id: { $in: task.relatedAcceptanceCriteriaIds }, projectId, approvalStatus: 'approved' }
          : { projectId, userStoryId: task.userStoryId, approvalStatus: 'approved' };
      const linkedAc = await AcceptanceCriteria.find(acFilter).select('code verificationStatus').lean();
      const failedAc = linkedAc.filter((ac) => ac.verificationStatus === 'failed');
      if (failedAc.length > 0) {
        throw new AppError(
          `Cannot complete task while linked acceptance criteria failed verification: ${failedAc.map((a) => a.code).join(', ')}.`,
          409,
          'ACCEPTANCE_CRITERIA_FAILED'
        );
      }
    }
  }

  task.executionStatus = targetStatus;
  if (targetStatus === 'in_progress' && !task.startedAt) {
    task.startedAt = new Date();
  }
  if (currentStatus === 'in_progress' && (targetStatus === 'todo' || targetStatus === 'backlog')) {
    task.pausedAt = new Date();
  }
  if (targetStatus === 'in_review') {
    task.reviewStatus = 'pending_review';
    task.submittedForReviewAt = new Date();
  } else if (transitionKey === 'in_review->testing') {
    task.reviewStatus = 'approved';
    task.reviewedBy = actorId;
    task.reviewedAt = new Date();
    task.testingStatus = 'in_testing';
  } else if (targetStatus === 'done') {
    task.testingStatus = 'passed';
    task.testedBy = actorId;
    task.testedAt = new Date();
    task.completedAt = new Date();
  } else if (RETURN_REASON_REQUIRED.has(transitionKey)) {
    task.completedAt = null;
    task.lastReturnReason = reason.trim();
    if (currentStatus === 'in_review') {
      task.reviewStatus = 'changes_requested';
    } else if (currentStatus === 'testing') {
      task.testingStatus = 'failed';
    }
  }

  task.updatedBy = actorId;
  await task.save();

  // Reorder target column safely
  const siblingTasks = await Task.find({
    projectId,
    sprintId: sprint._id,
    approvalStatus: 'approved',
    executionStatus: targetStatus,
    _id: { $ne: task._id },
  })
    .sort({ boardOrder: 1, createdAt: 1 })
    .lean();

  const desiredIndex =
    targetOrder !== undefined && Number.isInteger(targetOrder)
      ? Math.max(0, Math.min(targetOrder, siblingTasks.length))
      : siblingTasks.length;

  const orderedIds = siblingTasks.map((t) => t._id);
  orderedIds.splice(desiredIndex, 0, task._id);

  await Task.bulkWrite(
    orderedIds.map((id, idx) => ({
      updateOne: {
        filter: { _id: id, projectId },
        update: { $set: { boardOrder: idx } },
      },
    }))
  );

  if (!isReorderingOnly) {
    let actionType = 'status_changed';
    if (transitionKey === 'in_progress->in_review') actionType = 'review_submitted';
    else if (transitionKey === 'in_review->testing') actionType = 'review_approved';
    else if (transitionKey === 'in_review->in_progress') actionType = 'review_rejected';
    else if (transitionKey === 'testing->done') actionType = 'testing_passed';
    else if (currentStatus === 'testing' && RETURN_REASON_REQUIRED.has(transitionKey)) {
      actionType = 'testing_failed';
    }

    await logTaskActivity({
      projectId,
      sprintId: sprint._id,
      taskId: task._id,
      actorId,
      actionType,
      summary: `Moved task ${task.code} from ${currentStatus} to ${targetStatus}`,
      fromStatus: currentStatus,
      toStatus: targetStatus,
      reason: reason ? reason.trim() : '',
    });

    await syncUserStoryExecutionStatus(projectId, task.userStoryId, actorId);
    await recalculateSprintMetrics(projectId, sprint._id);
  } else if (targetOrder !== undefined) {
    await logTaskActivity({
      projectId,
      sprintId: sprint._id,
      taskId: task._id,
      actorId,
      actionType: 'reordered',
      summary: `Reordered task ${task.code} inside ${targetStatus}`,
      fromStatus: currentStatus,
      toStatus: targetStatus,
    });
  }

  return getSprintKanbanBoard(projectId, sprint._id);
}

async function getTaskDetails(projectId, taskId) {
  const task = await Task.findOne({ _id: taskId, projectId })
    .populate('assigneeId', 'name email avatarUrl')
    .populate('userStoryId', 'code title description suggestedPriority estimatedStoryPoints executionStatus')
    .populate('epicId', 'code title')
    .populate('backlogItemId', 'code priority mvpClassification')
    .populate('dependencies.prerequisiteTaskId', 'code title executionStatus')
    .populate('reviewedBy', 'name email')
    .populate('testedBy', 'name email')
    .lean();

  if (!task) {
    throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
  }

  const [comments, activities, blockers, storyCriteria, developmentGuide] = await Promise.all([
    TaskComment.find({ projectId, taskId })
      .populate('authorId', 'name email avatarUrl')
      .sort({ createdAt: 1 })
      .lean(),
    TaskActivity.find({ projectId, taskId })
      .populate('actorId', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    TaskBlocker.find({ projectId, taskId })
      .populate('reportedBy', 'name email')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean(),
    AcceptanceCriteria.find({
      projectId,
      userStoryId: task.userStoryId?._id || task.userStoryId,
      approvalStatus: 'approved',
    })
      .populate('verifiedBy', 'name email')
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    DevelopmentGuide.findOne({ projectId, taskId }).lean(),
  ]);

  return {
    task,
    comments,
    activities,
    blockers,
    acceptanceCriteria: storyCriteria,
    developmentGuide: developmentGuide || null,
  };
}

async function updateTaskExecution(projectId, taskId, actorMember, updates) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);
  const actorId = actorMember.userId._id || actorMember.userId;

  if (updates.executionStatus && updates.executionStatus !== task.executionStatus) {
    await moveTaskOnBoard(projectId, taskId, actorMember, {
      targetStatus: updates.executionStatus,
      reason: updates.reason || '',
    });
  }

  const refreshed = await Task.findOne({ _id: taskId, projectId });
  const changedFields = [];

  if (updates.title !== undefined && updates.title !== refreshed.title) {
    refreshed.title = updates.title;
    changedFields.push('title');
  }
  if (updates.description !== undefined && updates.description !== refreshed.description) {
    refreshed.description = updates.description;
    changedFields.push('description');
  }
  if (updates.category !== undefined && updates.category !== refreshed.category) {
    refreshed.category = updates.category;
    changedFields.push('category');
  }
  if (updates.priority !== undefined && updates.priority !== refreshed.priority) {
    refreshed.priority = updates.priority;
    changedFields.push('priority');
  }
  if (
    updates.recommendedTeamRole !== undefined &&
    updates.recommendedTeamRole !== refreshed.recommendedTeamRole
  ) {
    refreshed.recommendedTeamRole = updates.recommendedTeamRole;
    changedFields.push('recommendedTeamRole');
  }
  if (updates.estimatedHours !== undefined && updates.estimatedHours !== refreshed.estimatedHours) {
    refreshed.estimatedHours = updates.estimatedHours;
    changedFields.push('estimatedHours');
  }
  if (updates.actualHours !== undefined && updates.actualHours !== refreshed.actualHours) {
    refreshed.actualHours = updates.actualHours;
    changedFields.push('actualHours');
  }
  if (updates.dueDate !== undefined) {
    refreshed.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    changedFields.push('dueDate');
  }
  if (updates.codeStatus !== undefined && updates.codeStatus !== refreshed.codeStatus) {
    refreshed.codeStatus = updates.codeStatus;
    changedFields.push('codeStatus');
  }
  if (updates.gitBranch !== undefined && updates.gitBranch !== refreshed.gitBranch) {
    refreshed.gitBranch = updates.gitBranch;
    changedFields.push('gitBranch');
  }
  if (updates.gitCommitRef !== undefined && updates.gitCommitRef !== refreshed.gitCommitRef) {
    refreshed.gitCommitRef = updates.gitCommitRef;
    changedFields.push('gitCommitRef');
  }
  if (updates.testingStatus !== undefined && updates.testingStatus !== refreshed.testingStatus) {
    refreshed.testingStatus = updates.testingStatus;
    if (['passed', 'failed'].includes(updates.testingStatus)) {
      refreshed.testedBy = actorId;
      refreshed.testedAt = new Date();
    }
    changedFields.push('testingStatus');
  }
  if (updates.testingNotes !== undefined && updates.testingNotes !== refreshed.testingNotes) {
    refreshed.testingNotes = updates.testingNotes;
    changedFields.push('testingNotes');
  }
  if (updates.testingEvidence !== undefined && updates.testingEvidence !== refreshed.testingEvidence) {
    refreshed.testingEvidence = updates.testingEvidence;
    changedFields.push('testingEvidence');
  }

  if (updates.assigneeId !== undefined) {
    if (updates.assigneeId === null) {
      refreshed.assigneeId = null;
      refreshed.assignmentStatus = 'unassigned';
      changedFields.push('assignee');
    } else {
      const targetMember = await ProjectMember.findOne({
        projectId,
        userId: updates.assigneeId,
      }).populate('userId', 'name');
      if (!targetMember) {
        throw new AppError(
          'Selected assignee is not a member of this project',
          400,
          'INVALID_ASSIGNEE'
        );
      }
      refreshed.assigneeId = updates.assigneeId;
      refreshed.assignmentStatus = 'assigned';
      changedFields.push(`assignee -> ${targetMember.userId?.name || 'member'}`);
    }
  }

  if (changedFields.length > 0) {
    refreshed.updatedBy = actorId;
    await refreshed.save();
    await logTaskActivity({
      projectId,
      sprintId: sprint._id,
      taskId: refreshed._id,
      actorId,
      actionType: 'edited',
      summary: `Updated task ${refreshed.code}: ${changedFields.join(', ')}`,
    });
    await recalculateSprintMetrics(projectId, sprint._id);
  }

  return getTaskDetails(projectId, taskId);
}

async function logTaskEffort(projectId, taskId, actorId, { actualHours, incrementHours, note = '' }) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);
  const previousHours = Number(task.actualHours) || 0;
  const nextHours =
    actualHours !== undefined
      ? round1(actualHours)
      : round1(previousHours + Number(incrementHours || 0));

  task.actualHours = Math.min(1000, Math.max(0, nextHours));
  task.updatedBy = actorId;
  await task.save();

  await logTaskActivity({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    actorId,
    actionType: 'effort_logged',
    summary: `Logged effort on ${task.code}: ${previousHours}h -> ${task.actualHours}h`,
    reason: note,
    metadata: { previousHours, actualHours: task.actualHours },
  });

  return getTaskDetails(projectId, taskId);
}

async function addTaskComment(projectId, taskId, actorMember, { body, commentType = 'comment' }) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);
  const actorId = actorMember.userId._id || actorMember.userId;

  const comment = await TaskComment.create({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    authorId: actorId,
    authorRole: actorMember.role,
    commentType,
    body,
  });

  await logTaskActivity({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    actorId,
    actionType: 'comment_added',
    summary: `Added ${commentType.replace(/_/g, ' ')} on ${task.code}`,
  });

  const populated = await TaskComment.findById(comment._id)
    .populate('authorId', 'name email avatarUrl')
    .lean();

  return { comment: populated };
}

async function reportTaskBlocker(
  projectId,
  taskId,
  actorId,
  { title, description, severity = 'medium', category = 'technical' }
) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);

  const blocker = await TaskBlocker.create({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    reportedBy: actorId,
    title,
    description,
    severity,
    category,
    status: 'open',
  });

  const openCount = await TaskBlocker.countDocuments({
    projectId,
    taskId: task._id,
    status: 'open',
  });

  task.isBlocked = true;
  task.blockerCount = openCount;
  task.updatedBy = actorId;
  await task.save();

  await logTaskActivity({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    actorId,
    actionType: 'blocker_reported',
    summary: `Reported ${severity} blocker on ${task.code}: ${title}`,
    reason: description,
    metadata: { blockerId: blocker._id, severity, category },
  });

  const populated = await TaskBlocker.findById(blocker._id)
    .populate('reportedBy', 'name email')
    .lean();

  return { blocker: populated };
}

async function resolveTaskBlocker(projectId, taskId, blockerId, actorId, { resolutionNotes }) {
  const { task, sprint } = await ensureTaskWritable(projectId, taskId);

  const blocker = await TaskBlocker.findOne({ _id: blockerId, projectId, taskId });
  if (!blocker) {
    throw new AppError('Blocker not found for this task', 404, 'BLOCKER_NOT_FOUND');
  }
  if (blocker.status === 'resolved') {
    throw new AppError('Blocker is already resolved', 409, 'BLOCKER_ALREADY_RESOLVED');
  }

  blocker.status = 'resolved';
  blocker.resolutionNotes = resolutionNotes;
  blocker.resolvedBy = actorId;
  blocker.resolvedAt = new Date();
  await blocker.save();

  const openCount = await TaskBlocker.countDocuments({
    projectId,
    taskId: task._id,
    status: 'open',
  });

  task.isBlocked = openCount > 0;
  task.blockerCount = openCount;
  if (task.executionStatus === 'blocked' && openCount === 0) {
    task.executionStatus = 'in_progress';
  }
  task.updatedBy = actorId;
  await task.save();

  await logTaskActivity({
    projectId,
    sprintId: sprint._id,
    taskId: task._id,
    actorId,
    actionType: 'blocker_resolved',
    summary: `Resolved blocker on ${task.code}: ${blocker.title}`,
    reason: resolutionNotes,
    metadata: { blockerId: blocker._id },
  });

  const populated = await TaskBlocker.findById(blocker._id)
    .populate('reportedBy', 'name email')
    .populate('resolvedBy', 'name email')
    .lean();

  return { blocker: populated };
}

async function verifyAcceptanceCriteria(
  projectId,
  criteriaId,
  actorId,
  { verificationStatus, testingNotes = '', taskId = null }
) {
  const criterion = await AcceptanceCriteria.findOne({ _id: criteriaId, projectId });
  if (!criterion) {
    throw new AppError('Acceptance Criterion not found in this project', 404, 'CRITERIA_NOT_FOUND');
  }
  if (criterion.approvalStatus !== 'approved') {
    throw new AppError(
      'Acceptance Criterion must be approved before QA verification.',
      400,
      'CRITERIA_NOT_APPROVED'
    );
  }

  criterion.verificationStatus = verificationStatus;
  criterion.testingNotes = testingNotes;
  criterion.verifiedBy = verificationStatus === 'pending' ? null : actorId;
  criterion.verifiedAt = verificationStatus === 'pending' ? null : new Date();
  criterion.updatedBy = actorId;
  await criterion.save();

  const story = await syncUserStoryExecutionStatus(projectId, criterion.userStoryId, actorId);

  if (taskId) {
    const task = await Task.findOne({ _id: taskId, projectId }).select('_id code sprintId').lean();
    if (task && task.sprintId) {
      await logTaskActivity({
        projectId,
        sprintId: task.sprintId,
        taskId: task._id,
        actorId,
        actionType: 'criteria_verified',
        summary: `Marked ${criterion.code} verification as ${verificationStatus}`,
        reason: testingNotes,
      });
    }
  }

  const populated = await AcceptanceCriteria.findById(criterion._id)
    .populate('verifiedBy', 'name email')
    .lean();

  return { criterion: populated, storyExecutionStatus: story?.executionStatus || null };
}

async function runSprintProgressAnalysis(project, sprintId, userId) {
  const board = await getSprintKanbanBoard(project._id, sprintId);
  if (board.tasks.length === 0) {
    throw new AppError(
      'Cannot analyze sprint progress without approved tasks in the sprint.',
      400,
      'NO_TASKS_TO_ANALYZE'
    );
  }

  return analyzeSprintProgressWithAi({
    project,
    sprint: board.sprint,
    userId,
    progress: board.progress,
    tasks: board.tasks,
    openBlockers: board.openBlockers,
    memberWorkloads: board.workload.members,
    acSummary: board.progress.acceptanceCriteriaSummary,
  });
}

async function generateTaskReallocationPlan(project, sprintId, userId) {
  const board = await getSprintKanbanBoard(project._id, sprintId);
  if (board.sprint.executionStatus === 'completed') {
    throw new AppError(
      'Cannot reallocate tasks in a completed sprint.',
      409,
      'SPRINT_COMPLETED_LOCKED'
    );
  }

  const candidateTasks = board.tasks.filter((t) => normalizeBoardColumn(t.executionStatus) !== 'done');
  if (candidateTasks.length === 0) {
    throw new AppError('No active incomplete tasks remain in this sprint.', 400, 'NO_ACTIVE_TASKS');
  }

  return generateTaskReallocationWithAi({
    project,
    sprint: board.sprint,
    userId,
    candidateTasks,
    memberWorkloads: board.workload.members,
  });
}

async function decideTaskReallocation(
  projectId,
  sprintId,
  recommendationId,
  itemId,
  actorId,
  { decision, decisionNote = '' }
) {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }
  if (sprint.executionStatus === 'completed') {
    throw new AppError('Cannot apply reallocations on a completed sprint.', 409, 'SPRINT_COMPLETED_LOCKED');
  }

  const plan = await TaskReallocationRecommendation.findOne({
    _id: recommendationId,
    projectId,
    sprintId,
  });
  if (!plan) {
    throw new AppError('Reallocation recommendation set not found', 404, 'REALLOCATION_NOT_FOUND');
  }

  const item = plan.recommendations.id(itemId);
  if (!item) {
    throw new AppError('Recommendation item not found', 404, 'REALLOCATION_ITEM_NOT_FOUND');
  }
  if (item.status !== 'pending') {
    throw new AppError(
      `Recommendation has already been marked as "${item.status}".`,
      409,
      'REALLOCATION_ALREADY_DECIDED'
    );
  }

  if (decision === 'rejected') {
    item.status = 'rejected';
    item.reviewedBy = actorId;
    item.reviewedAt = new Date();
    item.decisionNote = decisionNote;
    await plan.save();
    return { reallocationPlan: plan.toJSON(), applied: false };
  }

  // Revalidate task state and target developer capacity before applying
  const task = await Task.findOne({ _id: item.taskId, projectId, sprintId });
  if (!task || task.approvalStatus !== 'approved') {
    item.status = 'stale';
    item.reviewedBy = actorId;
    item.reviewedAt = new Date();
    item.decisionNote = 'Task no longer active in this sprint.';
    await plan.save();
    throw new AppError('Task is no longer eligible for reallocation in this sprint.', 409, 'TASK_STALE');
  }
  if (normalizeBoardColumn(task.executionStatus) === 'done') {
    item.status = 'stale';
    item.reviewedBy = actorId;
    item.reviewedAt = new Date();
    item.decisionNote = 'Task is already completed.';
    await plan.save();
    throw new AppError('Completed tasks cannot be reallocated.', 409, 'TASK_ALREADY_DONE');
  }

  const targetMembership = await ProjectMember.findOne({
    projectId,
    userId: item.toAssigneeId,
  }).populate('userId', 'name');
  if (!targetMembership) {
    item.status = 'stale';
    await plan.save();
    throw new AppError(
      'Recommended assignee is no longer a member of this project.',
      409,
      'INVALID_ASSIGNEE'
    );
  }

  const sprintTasks = await Task.find({ projectId, sprintId, approvalStatus: 'approved' }).lean();
  const workload = await computeBoardTeamWorkload({ projectId, tasks: sprintTasks });
  const targetStats = workload.members.find((m) => String(m.userId) === String(item.toAssigneeId));
  if (
    targetStats &&
    targetStats.capacityHours > 0 &&
    String(task.assigneeId) !== String(item.toAssigneeId)
  ) {
    const projectedHours = round1(targetStats.totalEstimatedHours + (Number(task.estimatedHours) || 0));
    if (projectedHours > targetStats.capacityHours) {
      throw new AppError(
        `Capacity check failed: reassigning ${task.code} (${task.estimatedHours}h) would push ${targetStats.name} to ${projectedHours}h/${targetStats.capacityHours}h sprint capacity.`,
        409,
        'REALLOCATION_CAPACITY_EXCEEDED'
      );
    }
  }

  task.assigneeId = item.toAssigneeId;
  task.assignmentStatus = 'assigned';
  task.updatedBy = actorId;
  await task.save();

  item.status = 'approved';
  item.reviewedBy = actorId;
  item.reviewedAt = new Date();
  item.decisionNote = decisionNote;
  await plan.save();

  await logTaskActivity({
    projectId,
    sprintId,
    taskId: task._id,
    actorId,
    actionType: 'reallocation_applied',
    summary: `Approved AI reallocation of ${task.code} from ${item.fromAssigneeName} to ${item.toAssigneeName}`,
    reason: item.reason,
  });

  await recalculateSprintMetrics(projectId, sprintId);
  return { reallocationPlan: plan.toJSON(), applied: true };
}

async function completeSprint(
  project,
  sprintId,
  actorId,
  { incompleteTaskAction = 'move_to_backlog', targetSprintId = null, completionNotes = '' }
) {
  const projectId = project._id;
  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }
  if (sprint.executionStatus === 'completed') {
    throw new AppError('Sprint is already completed.', 409, 'SPRINT_ALREADY_COMPLETED');
  }
  if (sprint.executionStatus !== 'active') {
    throw new AppError(
      'Only an active sprint can be completed.',
      400,
      'SPRINT_NOT_ACTIVE'
    );
  }

  let targetSprint = null;
  if (incompleteTaskAction === 'move_to_next_sprint') {
    if (!targetSprintId) {
      throw new AppError(
        'Target planned sprint ID is required when moving incomplete tasks to a future sprint.',
        400,
        'TARGET_SPRINT_REQUIRED'
      );
    }
    if (String(targetSprintId) === String(sprint._id)) {
      throw new AppError('Cannot move incomplete tasks to the same sprint.', 400, 'INVALID_TARGET_SPRINT');
    }
    targetSprint = await Sprint.findOne({ _id: targetSprintId, projectId });
    if (!targetSprint || targetSprint.executionStatus !== 'planned') {
      throw new AppError(
        'Target sprint must be an existing planned sprint in this project.',
        400,
        'INVALID_TARGET_SPRINT'
      );
    }
  }

  const storyIds = (sprint.assignedStories || []).map((a) => a.userStoryId);
  const [sprintTasks, stories, criteria, openBlockers] = await Promise.all([
    Task.find({ projectId, sprintId: sprint._id, approvalStatus: { $ne: 'rejected' } }).lean(),
    UserStory.find({ projectId, _id: { $in: storyIds } }).lean(),
    AcceptanceCriteria.find({ projectId, userStoryId: { $in: storyIds }, approvalStatus: 'approved' }).lean(),
    TaskBlocker.countDocuments({ projectId, sprintId: sprint._id, status: 'open' }),
  ]);

  const progress = computeSprintProgressMetrics({
    sprint: sprint.toObject(),
    tasks: sprintTasks,
    stories,
    criteria,
    openBlockersCount: openBlockers,
  });

  const incompleteTasks = sprintTasks.filter(
    (t) => normalizeBoardColumn(t.executionStatus) !== 'done'
  );
  const completedTasks = sprintTasks.filter(
    (t) => normalizeBoardColumn(t.executionStatus) === 'done'
  );

  const now = new Date();
  const incompleteTaskIds = incompleteTasks.map((t) => t._id);
  const incompleteStoryIds = Array.from(
    new Set(incompleteTasks.map((t) => String(t.userStoryId)))
  );

  if (incompleteTaskIds.length > 0 && incompleteTaskAction === 'move_to_backlog') {
    await Task.updateMany(
      { _id: { $in: incompleteTaskIds }, projectId },
      {
        $set: {
          sprintId: null,
          returnedToBacklogFromSprintId: sprint._id,
          executionStatus: 'todo',
          updatedBy: actorId,
        },
      }
    );
    await BacklogItem.updateMany(
      { projectId, userStoryId: { $in: incompleteStoryIds } },
      {
        $set: {
          needsReview: true,
          needsReviewReason: `Carryover work returned from ${sprint.code} at sprint completion.`,
        },
      }
    );
  } else if (incompleteTaskIds.length > 0 && incompleteTaskAction === 'move_to_next_sprint') {
    await Task.updateMany(
      { _id: { $in: incompleteTaskIds }, projectId },
      {
        $set: {
          sprintId: targetSprint._id,
          executionStatus: 'todo',
          updatedBy: actorId,
        },
      }
    );

    const existingTargetStoryIds = new Set(
      (targetSprint.assignedStories || []).map((a) => String(a.userStoryId))
    );
    for (const sId of incompleteStoryIds) {
      if (!existingTargetStoryIds.has(sId)) {
        const prevAssign = (sprint.assignedStories || []).find(
          (a) => String(a.userStoryId) === sId
        );
        targetSprint.assignedStories.push({
          userStoryId: sId,
          backlogItemId: prevAssign?.backlogItemId || null,
          storyPoints: prevAssign?.storyPoints || 0,
          assignmentRationale: `Carried over from ${sprint.code}`,
        });
      }
    }
    await targetSprint.save();

    for (const t of incompleteTasks) {
      await logTaskActivity({
        projectId,
        sprintId: targetSprint._id,
        taskId: t._id,
        actorId,
        actionType: 'moved_sprint',
        summary: `Carried over incomplete task ${t.code} from ${sprint.code} to ${targetSprint.code}`,
        reason: completionNotes || 'Sprint carryover',
      });
    }

    await recalculateSprintMetrics(projectId, targetSprint._id);
  }

  sprint.executionStatus = 'completed';
  sprint.actualEndDate = now;
  sprint.completedBy = actorId;
  sprint.updatedBy = actorId;
  sprint.completionSnapshot = {
    completedTasksCount: completedTasks.length,
    incompleteTasksCount: incompleteTasks.length,
    completedTasksPercent: progress.taskCompletionPercent,
    completedStoriesCount: progress.completedStoriesCount,
    incompleteStoriesCount: Math.max(0, progress.totalStoriesCount - progress.completedStoriesCount),
    completedStoryPoints: progress.completedStoryPoints,
    remainingStoryPoints: progress.remainingStoryPoints,
    totalEstimatedHours: progress.totalEstimatedHours,
    totalActualHours: progress.totalActualHours,
    unresolvedBlockersCount: openBlockers,
    pendingAcceptanceCriteriaCount: progress.acceptanceCriteriaSummary.pending,
    incompleteTaskAction,
    targetSprintCode: targetSprint?.code || null,
    incompleteTaskCodes: incompleteTasks.map((t) => t.code),
    completionNotes,
    completedAt: now,
  };
  await sprint.save();

  if (!project.workflowMeta) project.workflowMeta = {};
  if (String(project.workflowMeta.activeSprintId || '') === String(sprint._id)) {
    project.workflowMeta.activeSprintId = null;
  }
  project.workflowMeta.kanbanCompletedAt = now;
  project.workflowMeta.kanbanCompletedBy = actorId;
  await project.save();

  return {
    sprint: sprint.toJSON(),
    completionSnapshot: sprint.completionSnapshot,
    movedTasksCount: incompleteTaskAction === 'keep_in_sprint' ? 0 : incompleteTaskIds.length,
  };
}

async function generateSprintReviewReport(project, sprintId, userId) {
  const projectId = project._id;
  const sprint = await Sprint.findOne({ _id: sprintId, projectId }).lean();
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }

  const storyIds = (sprint.assignedStories || []).map((a) => a.userStoryId);
  const [tasks, stories, criteria, blockers] = await Promise.all([
    Task.find({ projectId, sprintId, approvalStatus: { $ne: 'rejected' } }).lean(),
    UserStory.find({ projectId, _id: { $in: storyIds } }).lean(),
    AcceptanceCriteria.find({ projectId, userStoryId: { $in: storyIds }, approvalStatus: 'approved' }).lean(),
    TaskBlocker.find({ projectId, sprintId }).lean(),
  ]);

  const openBlockersCount = blockers.filter((b) => b.status === 'open').length;
  const computedProgress = computeSprintProgressMetrics({
    sprint,
    tasks,
    stories,
    criteria,
    openBlockersCount,
  });

  const snapshot = sprint.completionSnapshot;
  const metrics = snapshot
    ? {
        completedTasks: snapshot.completedTasksCount,
        totalTasks: snapshot.completedTasksCount + snapshot.incompleteTasksCount,
        taskCompletionPercent: snapshot.completedTasksPercent,
        completedStoryPoints: snapshot.completedStoryPoints,
        totalStoryPoints: round1(snapshot.completedStoryPoints + snapshot.remainingStoryPoints),
        completedStoriesCount: snapshot.completedStoriesCount,
        totalStoriesCount: snapshot.completedStoriesCount + snapshot.incompleteStoriesCount,
        totalEstimatedHours: snapshot.totalEstimatedHours,
        totalActualHours: snapshot.totalActualHours,
        unresolvedBlockersCount: snapshot.unresolvedBlockersCount,
      }
    : computedProgress;

  const completedStories = stories.filter((s) => s.executionStatus === 'completed');
  const incompleteStories = stories.filter((s) => s.executionStatus !== 'completed');
  const tasksSummary = tasks.map(
    (t) => `[${t.code}] ${t.title} (${normalizeBoardColumn(t.executionStatus)}, ${t.actualHours || 0}/${t.estimatedHours}h)`
  );

  return generateSprintReviewWithAi({
    project,
    sprint,
    userId,
    metrics,
    completedStories,
    incompleteStories,
    tasksSummary,
    blockers,
  });
}

async function getSprintReviewReport(projectId, sprintId) {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId })
    .populate('assignedStories.userStoryId', 'code title description executionStatus estimatedStoryPoints approvalStatus')
    .lean();
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }

  const storyIds = (sprint.assignedStories || []).map((a) => a.userStoryId?._id || a.userStoryId);
  const [review, tasks, stories, criteria, blockers] = await Promise.all([
    SprintReview.findOne({ projectId, sprintId }).lean(),
    Task.find({ projectId, sprintId, approvalStatus: { $ne: 'rejected' } }).lean(),
    UserStory.find({ projectId, _id: { $in: storyIds } }).lean(),
    AcceptanceCriteria.find({ projectId, userStoryId: { $in: storyIds }, approvalStatus: 'approved' }).lean(),
    TaskBlocker.find({ projectId, sprintId }).lean(),
  ]);

  const openBlockersCount = blockers.filter((b) => b.status === 'open').length;
  const computedProgress = computeSprintProgressMetrics({
    sprint,
    tasks,
    stories,
    criteria,
    openBlockersCount,
  });

  return {
    sprint,
    review,
    metrics: sprint.completionSnapshot || computedProgress,
    stories,
  };
}

async function updateSprintReviewReport(projectId, sprintId, actorId, updates) {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId }).lean();
  if (!sprint) {
    throw new AppError('Sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }

  let review = await SprintReview.findOne({ projectId, sprintId });
  if (!review) {
    review = await SprintReview.create({
      projectId,
      sprintId,
      goalAssessment: updates.goalAssessment || 'partially_achieved',
      summary: updates.summary || `Sprint review for ${sprint.code}: ${sprint.name}`,
      demonstrationNotes: updates.demonstrationNotes || '',
      reviewComments: updates.reviewComments || '',
      storyDecisions: updates.storyDecisions || [],
      generatedBy: actorId,
    });
  } else {
    if (updates.goalAssessment !== undefined) review.goalAssessment = updates.goalAssessment;
    if (updates.summary !== undefined) review.summary = updates.summary;
    if (updates.demonstrationNotes !== undefined) review.demonstrationNotes = updates.demonstrationNotes;
    if (updates.reviewComments !== undefined) review.reviewComments = updates.reviewComments;
    if (updates.storyDecisions !== undefined) review.storyDecisions = updates.storyDecisions;
  }

  if (updates.approvalStatus !== undefined) {
    review.approvalStatus = updates.approvalStatus;
    if (updates.approvalStatus === 'approved') {
      review.approvedBy = actorId;
      review.approvedAt = new Date();
      await Project.findByIdAndUpdate(projectId, {
        $set: { 'workflowMeta.sprintReviewCompletedAt': new Date() },
      });
    } else {
      review.approvedBy = null;
      review.approvedAt = null;
    }
  }

  await review.save();
  return { review: review.toJSON() };
}

async function addSprintReviewFeedback(
  projectId,
  sprintId,
  actorMember,
  { sentiment = 'neutral', feedback, actionSuggestion = '' }
) {
  const review = await SprintReview.findOne({ projectId, sprintId });
  if (!review) {
    throw new AppError(
      'Generate the AI Sprint Review & Retrospective Report before adding team feedback.',
      404,
      'SPRINT_REVIEW_NOT_FOUND'
    );
  }

  const author = actorMember.userId;
  review.developerFeedback.push({
    authorId: author._id || author,
    authorName: author.name || 'Team Member',
    authorRole: actorMember.role,
    sentiment,
    feedback,
    actionSuggestion,
    createdAt: new Date(),
  });
  await review.save();

  return { review: review.toJSON() };
}

async function buildKanbanProjectReportPayload(projectId, sprintId) {
  const [
    project,
    sprint,
    tasks,
    stories,
    criteria,
    workspace,
    bugs,
    testCases,
    openBlockers,
    members,
    snapshots,
    historicalReports,
  ] = await Promise.all([
    Project.findById(projectId).lean(),
    Sprint.findOne({ _id: sprintId, projectId }).lean(),
    Task.find({ projectId, sprintId, approvalStatus: 'approved' })
      .populate('assigneeId', 'name email')
      .populate('userStoryId', 'code title estimatedStoryPoints')
      .populate('dependencies.prerequisiteTaskId', 'code executionStatus')
      .lean(),
    UserStory.find({ projectId }).select('code title executionStatus estimatedStoryPoints').lean(),
    AcceptanceCriteria.find({ projectId, approvalStatus: 'approved' }).lean(),
    DevelopmentWorkspace.findOne({ projectId }).lean(),
    Bug.find({ projectId, status: { $nin: ['closed', 'resolved'] } }).select('code title severity status').lean(),
    TestCase.find({ projectId }).select('code executionStatus').lean(),
    TaskBlocker.find({ projectId, sprintId, status: 'open' }).select('code title severity').lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email').lean(),
    AnalyticsSnapshot.find({ projectId, sprintId }).sort({ snapshotDate: 1 }).lean(),
    ProjectReport.find({ projectId, reportType: 'kanban_development_report' })
      .populate('generatedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  if (!sprint) throw new AppError('Sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');

  const now = new Date();
  const sprintStoryIds = new Set((sprint.assignedStories || []).map((a) => String(a.userStoryId)));
  const sprintStories = stories.filter((s) => sprintStoryIds.has(String(s._id)));
  const sprintStoryCriteria = criteria.filter((c) => sprintStoryIds.has(String(c.userStoryId)));
  const metrics = computeSprintProgressMetrics({
    sprint,
    tasks,
    stories: sprintStories,
    criteria: sprintStoryCriteria,
    openBlockersCount: openBlockers.length,
  });

  const pendingTasksCount =
    (metrics.columnCounts.backlog || 0) + (metrics.columnCounts.todo || 0);
  const inProgressTasksCount =
    (metrics.columnCounts.in_progress || 0) +
    (metrics.columnCounts.in_review || 0) +
    (metrics.columnCounts.testing || 0);

  const memberTaskRows = members
    .filter((m) => m.userId)
    .map((m) => {
      const mTasks = tasks.filter((t) => String(t.assigneeId?._id || t.assigneeId) === String(m.userId._id));
      return {
        name: m.userId.name,
        email: m.userId.email,
        role: m.role,
        totalTasks: mTasks.length,
        completedTasks: mTasks.filter((t) => t.executionStatus === 'done').length,
        inProgressTasks: mTasks.filter((t) => ['in_progress', 'in_review', 'testing'].includes(t.executionStatus)).length,
        blockedTasks: mTasks.filter((t) => t.isBlocked || t.executionStatus === 'blocked').length,
        estimatedHours: round1(mTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0)),
        actualHours: round1(mTasks.reduce((s, t) => s + (Number(t.actualHours) || 0), 0)),
      };
    });

  const modules = workspace?.modules || [];
  const moduleProgressByArea = (area) => {
    const mod = modules.find((m) => m.area === area);
    if (!mod) return 'Not Available';
    return mod.status.replace('_', ' ');
  };
  const completedModulesList = modules
    .filter((m) => ['code_completed', 'completed'].includes(m.status))
    .map((m) => `${m.code}: ${m.name}`);
  const pendingModulesList = modules
    .filter((m) => !['code_completed', 'completed'].includes(m.status))
    .map((m) => `${m.code}: ${m.name} (${m.status.replace('_', ' ')})`);

  const unresolvedDeps = [];
  for (const t of tasks) {
    for (const d of t.dependencies || []) {
      if (d.prerequisiteTaskId && d.prerequisiteTaskId.executionStatus !== 'done') {
        unresolvedDeps.push(`${t.code} depends on ${d.prerequisiteTaskId.code}`);
      }
    }
  }

  const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && t.executionStatus !== 'done');
  const blockedTasksList = tasks.filter((t) => t.isBlocked || t.executionStatus === 'blocked');

  const sprintCompletionPct =
    metrics.totalTasks > 0
      ? metrics.taskCompletionPercent
      : metrics.totalStoryPoints > 0
        ? metrics.storyPointsCompletionPercent
        : 0;

  const taskStatusChart = [
    { name: 'Backlog', count: metrics.columnCounts.backlog || 0 },
    { name: 'To Do', count: metrics.columnCounts.todo || 0 },
    { name: 'In Progress', count: metrics.columnCounts.in_progress || 0 },
    { name: 'In Review', count: metrics.columnCounts.in_review || 0 },
    { name: 'Testing', count: metrics.columnCounts.testing || 0 },
    { name: 'Done', count: metrics.columnCounts.done || 0 },
    { name: 'Blocked', count: metrics.columnCounts.blocked || 0 },
  ];

  const priorityChart = ['critical', 'high', 'medium', 'low'].map((p) => ({
    name: p.toUpperCase(),
    count: tasks.filter((t) => t.priority === p).length,
  }));

  const burndownChart =
    snapshots.length > 0
      ? snapshots.map((sn, idx) => ({
          day: sn.snapshotDate ? new Date(sn.snapshotDate).toLocaleDateString() : `Day ${idx + 1}`,
          remainingPoints: sn.remainingStoryPoints ?? null,
          completedPoints: sn.completedStoryPoints ?? null,
        }))
      : [];

  const totalPassedTests = testCases.filter((tc) => tc.executionStatus === 'passed').length;
  const qaReady =
    metrics.completedTasks > 0 &&
    blockedTasksList.length === 0 &&
    (workspace ? workspace.buildStatus !== 'failed' : true);

  return {
    generatedAt: now.toISOString(),
    projectSummary: {
      projectName: project.name,
      projectKey: project.key,
      sprintNumber: sprint.sprintNumber,
      sprintCode: sprint.code,
      sprintName: sprint.name,
      sprintDuration: sprint.durationWeeks ? `${sprint.durationWeeks} weeks` : 'Not Available',
      totalTasks: metrics.totalTasks,
      completedTasks: metrics.completedTasks,
      pendingTasks: pendingTasksCount,
      inProgressTasks: inProgressTasksCount,
      blockedTasks: metrics.blockedTasksCount,
    },
    developmentSummary: {
      stackSummary: workspace?.stackSummary || null,
      frontendStatus: moduleProgressByArea('frontend'),
      backendStatus: moduleProgressByArea('backend'),
      databaseStatus: moduleProgressByArea('database'),
      authenticationStatus: moduleProgressByArea('auth'),
      apiIntegrationStatus: moduleProgressByArea('api_integration'),
      modulesProgress: modules.map((m) => ({
        code: m.code,
        name: m.name,
        area: m.area,
        status: m.status,
        gitBranch: m.gitBranch || 'Not Available',
        commitRef: m.commitRef || 'Not Available',
      })),
    },
    taskPerformance: {
      totalTasks: metrics.totalTasks,
      completedTasks: metrics.completedTasks,
      pendingTasks: pendingTasksCount,
      overdueTasks: metrics.overdueTasksCount,
      blockedTasks: metrics.blockedTasksCount,
      tasksByDeveloper: memberTaskRows,
    },
    sprintPerformance: {
      plannedStoryPoints: metrics.totalStoryPoints,
      completedStoryPoints: metrics.completedStoryPoints,
      remainingStoryPoints: metrics.remainingStoryPoints,
      sprintCompletionPercent: sprintCompletionPct,
      taskCompletionPercent: metrics.taskCompletionPercent,
      totalEstimatedHours: metrics.totalEstimatedHours,
      totalActualHours: metrics.totalActualHours,
    },
    visualAnalytics: {
      taskStatusDistribution: taskStatusChart,
      developerWorkloadDistribution: memberTaskRows.map((m) => ({
        name: m.name,
        completed: m.completedTasks,
        active: m.inProgressTasks,
        hours: m.estimatedHours,
      })),
      sprintCompletionChart: [
        { name: 'Completed Tasks', value: metrics.completedTasks },
        { name: 'Remaining Tasks', value: Math.max(0, metrics.totalTasks - metrics.completedTasks) },
      ],
      plannedVsCompletedPoints: [
        {
          name: sprint.code,
          planned: metrics.totalStoryPoints,
          completed: metrics.completedStoryPoints,
        },
      ],
      taskPriorityDistribution: priorityChart,
      sprintBurndown: burndownChart,
    },
    technicalSummary: {
      completedModules: completedModulesList,
      frontendCompletedModules: modules
        .filter((m) => m.area === 'frontend' && ['code_completed', 'completed'].includes(m.status))
        .map((m) => m.name),
      backendCompletedModules: modules
        .filter((m) => m.area === 'backend' && ['code_completed', 'completed'].includes(m.status))
        .map((m) => m.name),
      databaseCompletedModules: modules
        .filter((m) => m.area === 'database' && ['code_completed', 'completed'].includes(m.status))
        .map((m) => m.name),
      authenticationImplementation: moduleProgressByArea('auth'),
      apiImplementation: moduleProgressByArea('api_integration'),
      buildStatus: workspace?.buildStatus || 'Not Available',
      codeReviewStatus: workspace?.codeReviewCompleted ? 'Completed' : 'Pending',
      gitInitialized: workspace ? Boolean(workspace.gitInitialized) : false,
    },
    issuesAndBlockers: {
      openBugs: bugs.map((b) => `${b.code} (${b.severity}): ${b.title}`),
      blockedTasks: blockedTasksList.map((t) => `${t.code}: ${t.title}`),
      overdueTasks: overdueTasks.map((t) => `${t.code}: ${t.title}`),
      unresolvedDependencies: unresolvedDeps,
      openBlockers: openBlockers.map((ob) => `${ob.code} (${ob.severity}): ${ob.title}`),
      criticalIssuesCount:
        bugs.filter((b) => b.severity === 'critical').length + blockedTasksList.length,
    },
    finalSummary: {
      overallDevelopmentProgressPercent: sprintCompletionPct,
      completedModules: completedModulesList,
      remainingWork: pendingModulesList.concat(
        tasks
          .filter((t) => t.executionStatus !== 'done')
          .slice(0, 6)
          .map((t) => `${t.code}: ${t.title} (${t.executionStatus})`)
      ),
      recommendedNextActions: [
        blockedTasksList.length > 0 ? `Resolve ${blockedTasksList.length} blocked Kanban task(s).` : null,
        workspace?.buildStatus !== 'passed' ? 'Run and pass Stage 9 build validation.' : null,
        testCases.length === 0 ? 'Generate & execute QA test cases in Stage 10.' : `Continue QA verification (${totalPassedTests}/${testCases.length} passed).`,
      ].filter(Boolean),
      qaReadiness: qaReady ? 'Ready for QA Verification' : 'Pending Development Exit Items',
    },
    historicalReports,
  };
}

async function generateAndSaveKanbanReport(projectId, sprintId, actorId) {
  const payload = await buildKanbanProjectReportPayload(projectId, sprintId);
  const existingCount = await ProjectReport.countDocuments({ projectId });
  const code = `${payload.projectSummary.projectKey || 'PRJ'}-RPT-${existingCount + 1}`;

  const saved = await ProjectReport.create({
    projectId,
    code,
    reportType: 'kanban_development_report',
    title: `${payload.projectSummary.sprintCode} Development & Kanban Report`,
    reportingPeriod: {
      preset: 'current_sprint',
      sprintId,
      label: `${payload.projectSummary.sprintCode}: ${payload.projectSummary.sprintName}`,
    },
    executiveSummary: `${payload.projectSummary.completedTasks}/${payload.projectSummary.totalTasks} tasks completed (${payload.sprintPerformance.sprintCompletionPercent}%). Build: ${payload.technicalSummary.buildStatus}. QA: ${payload.finalSummary.qaReadiness}.`,
    metricsSnapshot: payload,
    completedWork: payload.technicalSummary.completedModules,
    pendingWork: payload.finalSummary.remainingWork,
    risksAndBlockers: [
      ...payload.issuesAndBlockers.openBugs,
      ...payload.issuesAndBlockers.blockedTasks,
    ],
    aiRecommendations: payload.finalSummary.recommendedNextActions,
    generatedBy: actorId,
  });

  const updated = await buildKanbanProjectReportPayload(projectId, sprintId);
  return { report: payload, savedRecord: saved.toJSON(), historicalReports: updated.historicalReports };
}

module.exports = {
  BOARD_COLUMNS,
  normalizeBoardColumn,
  computeSprintProgressMetrics,
  computeBoardTeamWorkload,
  getSprintKanbanBoard,
  moveTaskOnBoard,
  getTaskDetails,
  updateTaskExecution,
  logTaskEffort,
  addTaskComment,
  reportTaskBlocker,
  resolveTaskBlocker,
  verifyAcceptanceCriteria,
  runSprintProgressAnalysis,
  generateTaskReallocationPlan,
  decideTaskReallocation,
  completeSprint,
  syncUserStoryExecutionStatus,
  getSprintReviewReport,
  updateSprintReviewReport,
  generateSprintReviewReport,
  addSprintReviewFeedback,
  buildKanbanProjectReportPayload,
  generateAndSaveKanbanReport,
};
