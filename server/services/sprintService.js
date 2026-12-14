const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { BacklogItem } = require('../models/BacklogItem');
const { UserStory } = require('../models/UserStory');
const { SprintPlan } = require('../models/SprintPlan');
const { TeamCapacity } = require('../models/TeamCapacity');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskAllocation } = require('../models/TaskAllocation');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');
const {
  recalculateTeamCapacityFields,
  computeWorkloadSummary,
  round1,
} = require('../utils/capacityAndWorkload');
const { evaluateTaskDependencyConflicts } = require('../utils/dependencyGraph');

function populateSprintQuery(query) {
  return query
    .populate('assignedStories.userStoryId', 'code title description approvalStatus')
    .populate(
      'assignedStories.backlogItemId',
      'code priority mvpClassification estimatedStoryPoints needsDecomposition'
    )
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function recalculateSprintMetrics(projectId, sprintId) {
  const [sprint, tasks] = await Promise.all([
    Sprint.findOne({ _id: sprintId, projectId }),
    Task.find({ projectId, sprintId, approvalStatus: { $ne: 'rejected' } })
      .select('estimatedHours')
      .lean(),
  ]);
  if (!sprint) return null;

  sprint.totalStoryPoints = (sprint.assignedStories || []).reduce(
    (sum, s) => sum + (Number(s.storyPoints) || 0),
    0
  );
  sprint.plannedWorkloadHours = round1(
    tasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0)
  );
  await sprint.save();
  return sprint;
}

async function getProjectSprintOverview(projectId) {
  const [
    sprintPlan,
    teamCapacity,
    sprints,
    tasks,
    allocations,
    approvedBacklog,
    members,
    recentLogs,
  ] = await Promise.all([
    SprintPlan.findOne({ projectId }).lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    populateSprintQuery(Sprint.find({ projectId }).sort({ sprintNumber: 1 })).lean(),
    Task.find({ projectId })
      .populate('sprintId', 'code name sprintNumber')
      .populate('userStoryId', 'code title')
      .populate('assigneeId', 'name email')
      .populate('dependencies.prerequisiteTaskId', 'code title')
      .sort({ createdAt: 1 })
      .lean(),
    TaskAllocation.find({ projectId })
      .populate('suggestedAssigneeId', 'name email')
      .populate('assignedMemberId', 'name email')
      .lean(),
    BacklogItem.find({ projectId, approvalStatus: 'approved' })
      .populate('userStoryId', 'code title description approvalStatus')
      .populate('epicId', 'code title')
      .sort({ implementationOrder: 1 })
      .lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email isActive').lean(),
    AIGenerationLog.find({
      projectId,
      stage: {
        $in: [
          'sprint_plan_generation',
          'task_decomposition_generation',
          'task_allocation_generation',
          'sprint_plan_analysis',
        ],
      },
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const assignedStoryIds = new Set();
  for (const sp of sprints) {
    if (sp.executionStatus === 'cancelled') continue;
    for (const st of sp.assignedStories || []) {
      assignedStoryIds.add(String(st.userStoryId?._id || st.userStoryId));
    }
  }

  const unplannedBacklogItems = approvedBacklog.filter(
    (b) => !assignedStoryIds.has(String(b.userStoryId?._id || b.userStoryId))
  );

  const workload = computeWorkloadSummary({ sprints, tasks, teamCapacity, members });

  const activeTasks = tasks.filter((t) => t.approvalStatus !== 'rejected');
  const plannedStoryCount = assignedStoryIds.size;
  const totalBacklogPoints = approvedBacklog.reduce(
    (s, b) => s + (Number(b.estimatedStoryPoints) || 0),
    0
  );

  const allocationMap = new Map(allocations.map((a) => [String(a.taskId), a]));
  const enrichedTasks = tasks.map((t) => ({
    ...t,
    allocation: allocationMap.get(String(t._id)) || null,
  }));

  return {
    sprintPlan,
    teamCapacity,
    sprints,
    tasks: enrichedTasks,
    allocations,
    unplannedBacklogItems,
    members,
    workload,
    summary: {
      totalPlannedSprints: sprints.filter((s) => s.executionStatus !== 'cancelled').length,
      approvedSprints: sprints.filter((s) => s.approvalStatus === 'approved').length,
      activeSprints: sprints.filter((s) => s.executionStatus === 'active').length,
      estimatedProjectDuration: sprintPlan?.estimatedProjectDuration || '',
      totalBacklogPoints,
      plannedStoriesCount: plannedStoryCount,
      unplannedBacklogCount: unplannedBacklogItems.length,
      totalGeneratedTasks: activeTasks.length,
      approvedTasksCount: activeTasks.filter((t) => t.approvalStatus === 'approved').length,
      unassignedTasksCount: activeTasks.filter((t) => !t.assigneeId).length,
      totalEstimatedHours: workload.overall.totalAssignedHours,
      recommendedTeamSize: (teamCapacity?.roleCapacities || []).reduce(
        (s, r) => s + (Number(r.headcount) || 0),
        0
      ),
    },
    recentLogs,
  };
}

async function getSprintById(projectId, sprintId) {
  const sprint = await populateSprintQuery(
    Sprint.findOne({ _id: sprintId, projectId })
  ).lean();
  if (!sprint) {
    throw new AppError('Sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
  }
  const tasks = await Task.find({ projectId, sprintId })
    .populate('userStoryId', 'code title')
    .populate('assigneeId', 'name email')
    .populate('dependencies.prerequisiteTaskId', 'code title')
    .sort({ createdAt: 1 })
    .lean();

  return { sprint, tasks };
}

async function updateSprintPlanConfig(projectId, userId, updates) {
  const sprintPlan = await SprintPlan.findOne({ projectId });
  if (!sprintPlan) {
    throw new AppError('Generate a sprint plan first.', 404, 'SPRINT_PLAN_NOT_FOUND');
  }

  if (updates.totalSprints !== undefined) sprintPlan.totalSprints = updates.totalSprints;
  if (updates.sprintDurationWeeks !== undefined) {
    sprintPlan.sprintDurationWeeks = updates.sprintDurationWeeks;
    if (updates.sprintDurationDays === undefined) {
      sprintPlan.sprintDurationDays = updates.sprintDurationWeeks * 7;
    }
  }
  if (updates.sprintDurationDays !== undefined) {
    sprintPlan.sprintDurationDays = updates.sprintDurationDays;
  }
  if (updates.estimatedProjectDuration !== undefined) {
    sprintPlan.estimatedProjectDuration = updates.estimatedProjectDuration;
  }
  if (updates.suggestedSprintCapacityPoints !== undefined) {
    sprintPlan.suggestedSprintCapacityPoints = updates.suggestedSprintCapacityPoints;
  }
  if (updates.projectStartDate !== undefined) {
    sprintPlan.projectStartDate = updates.projectStartDate ? new Date(updates.projectStartDate) : null;
  }
  if (updates.testingStrategy !== undefined) sprintPlan.testingStrategy = updates.testingStrategy;
  if (updates.configurationRationale !== undefined) {
    sprintPlan.configurationRationale = updates.configurationRationale;
  }
  if (updates.planningAssumptions !== undefined) {
    sprintPlan.planningAssumptions = updates.planningAssumptions;
  }

  if (sprintPlan.generationStatus === 'generated') {
    sprintPlan.generationStatus = 'edited';
  }
  sprintPlan.updatedBy = userId;
  await sprintPlan.save();

  // Propagate start dates to planned sprints if projectStartDate was changed
  if (updates.projectStartDate !== undefined) {
    const sprints = await Sprint.find({ projectId, executionStatus: 'planned' }).sort({
      sprintNumber: 1,
    });
    for (const sp of sprints) {
      if (!sprintPlan.projectStartDate) {
        sp.plannedStartDate = null;
        sp.plannedEndDate = null;
      } else {
        const durDays = sp.durationDays || sprintPlan.sprintDurationDays || 14;
        const start = new Date(
          sprintPlan.projectStartDate.getTime() +
            (sp.sprintNumber - 1) * durDays * 24 * 60 * 60 * 1000
        );
        const end = new Date(start.getTime() + durDays * 24 * 60 * 60 * 1000);
        sp.plannedStartDate = start;
        sp.plannedEndDate = end;
      }
      await sp.save();
    }
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
  });

  return sprintPlan.toJSON();
}

async function updateSprint(projectId, sprintId, userId, updates) {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError('Sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
  }

  if (updates.name !== undefined) sprint.name = updates.name;
  if (updates.goal !== undefined) sprint.goal = updates.goal;
  if (updates.durationWeeks !== undefined) {
    sprint.durationWeeks = updates.durationWeeks;
    if (updates.durationDays === undefined) sprint.durationDays = updates.durationWeeks * 7;
  }
  if (updates.durationDays !== undefined) sprint.durationDays = updates.durationDays;
  if (updates.relativeWindow !== undefined) sprint.relativeWindow = updates.relativeWindow;
  if (updates.plannedStartDate !== undefined) {
    sprint.plannedStartDate = updates.plannedStartDate ? new Date(updates.plannedStartDate) : null;
  }
  if (updates.plannedEndDate !== undefined) {
    sprint.plannedEndDate = updates.plannedEndDate ? new Date(updates.plannedEndDate) : null;
  }
  if (updates.estimatedCapacityPoints !== undefined) {
    sprint.estimatedCapacityPoints = updates.estimatedCapacityPoints;
  }
  if (updates.estimatedCapacityHours !== undefined) {
    sprint.estimatedCapacityHours = updates.estimatedCapacityHours;
  }
  if (updates.expectedDeliverables !== undefined) {
    sprint.expectedDeliverables = updates.expectedDeliverables;
  }
  if (updates.milestones !== undefined) sprint.milestones = updates.milestones;
  if (updates.dependencies !== undefined) sprint.dependencies = updates.dependencies;
  if (updates.risks !== undefined) sprint.risks = updates.risks;
  if (updates.planningRationale !== undefined) {
    sprint.planningRationale = updates.planningRationale;
  }
  if (updates.capacityWarningsReviewed !== undefined) {
    sprint.capacityWarningsReviewed = updates.capacityWarningsReviewed;
  }

  if (sprint.generationStatus === 'generated') {
    sprint.generationStatus = 'edited';
  }
  sprint.needsReview = false;
  sprint.needsReviewReason = '';
  sprint.updatedBy = userId;
  await sprint.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
  });

  return populateSprintQuery(Sprint.findById(sprint._id)).lean();
}

async function moveStoryBetweenSprints(
  projectId,
  userId,
  { userStoryId, fromSprintId = null, toSprintId = null, assignmentRationale = '' }
) {
  const [story, backlogItem] = await Promise.all([
    UserStory.findOne({ _id: userStoryId, projectId }).lean(),
    BacklogItem.findOne({ projectId, userStoryId }).lean(),
  ]);

  if (!story) {
    throw new AppError('User story not found in this project.', 404, 'STORY_NOT_FOUND');
  }
  if (story.approvalStatus !== 'approved' || !backlogItem || backlogItem.approvalStatus !== 'approved') {
    throw new AppError(
      'Only approved backlog user stories can be scheduled into sprints.',
      400,
      'UNAPPROVED_BACKLOG_FORBIDDEN'
    );
  }

  if (!fromSprintId && !toSprintId) {
    throw new AppError('Specify a source or destination sprint.', 400, 'VALIDATION_ERROR');
  }

  let toSprint = null;
  if (toSprintId) {
    toSprint = await Sprint.findOne({ _id: toSprintId, projectId });
    if (!toSprint) {
      throw new AppError('Destination sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
    }
    if (toSprint.executionStatus === 'completed' || toSprint.executionStatus === 'cancelled') {
      throw new AppError(
        `Cannot assign stories to a ${toSprint.executionStatus} sprint.`,
        400,
        'INVALID_SPRINT_STATE'
      );
    }
  }

  // Remove from any non-cancelled sprint currently holding this story (prevents duplicates)
  const currentHolders = await Sprint.find({
    projectId,
    executionStatus: { $ne: 'cancelled' },
    'assignedStories.userStoryId': story._id,
  });

  for (const holder of currentHolders) {
    if (toSprint && String(holder._id) === String(toSprint._id)) continue;
    holder.assignedStories = holder.assignedStories.filter(
      (a) => String(a.userStoryId) !== String(story._id)
    );
    holder.generationStatus = holder.generationStatus === 'generated' ? 'edited' : holder.generationStatus;
    holder.updatedBy = userId;
    await holder.save();
    await recalculateSprintMetrics(projectId, holder._id);
  }

  if (toSprint) {
    const alreadyInTarget = toSprint.assignedStories.some(
      (a) => String(a.userStoryId) === String(story._id)
    );
    if (!alreadyInTarget) {
      toSprint.assignedStories.push({
        userStoryId: story._id,
        backlogItemId: backlogItem._id,
        storyPoints: backlogItem.estimatedStoryPoints || 0,
        assignmentRationale:
          assignmentRationale || `Manually scheduled into ${toSprint.code}.`,
      });
    }
    toSprint.generationStatus =
      toSprint.generationStatus === 'generated' ? 'edited' : toSprint.generationStatus;
    toSprint.updatedBy = userId;
    await toSprint.save();

    // Move existing tasks & allocations for this story to the destination sprint
    await Promise.all([
      Task.updateMany(
        { projectId, userStoryId: story._id },
        { $set: { sprintId: toSprint._id, updatedBy: userId } }
      ),
      TaskAllocation.updateMany(
        { projectId, taskId: { $in: await Task.find({ projectId, userStoryId: story._id }).distinct('_id') } },
        { $set: { sprintId: toSprint._id, updatedBy: userId } }
      ),
    ]);
    await recalculateSprintMetrics(projectId, toSprint._id);
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
  });

  return getProjectSprintOverview(projectId);
}

async function getTeamCapacity(projectId) {
  return TeamCapacity.findOne({ projectId })
    .populate('roleCapacities.assignedMemberIds', 'name email')
    .lean();
}

async function updateTeamCapacity(projectId, userId, updates) {
  const existing = await TeamCapacity.findOne({ projectId }).lean();
  const base = existing ? { ...existing } : {};
  delete base._id;
  delete base.__v;
  delete base.projectId;
  delete base.createdAt;
  delete base.updatedAt;

  const merged = recalculateTeamCapacityFields({
    ...base,
    ...updates,
    isEdited: true,
    updatedBy: userId,
  });

  const saved = await TeamCapacity.findOneAndUpdate(
    { projectId },
    { $set: merged, $setOnInsert: { projectId } },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  // Sync estimatedCapacityHours on planned sprints
  await Sprint.updateMany(
    { projectId, executionStatus: 'planned' },
    { $set: { estimatedCapacityHours: saved.totalAvailableDevHoursPerSprint } }
  );

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
  });

  return saved;
}

async function getWorkload(projectId) {
  const [sprints, tasks, teamCapacity, members] = await Promise.all([
    Sprint.find({ projectId }).sort({ sprintNumber: 1 }).lean(),
    Task.find({ projectId }).populate('assigneeId', 'name email').lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email').lean(),
  ]);

  return computeWorkloadSummary({ sprints, tasks, teamCapacity, members });
}

async function approveOrRejectSprint(projectId, sprintId, userId, action = 'approve') {
  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError('Sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  sprint.approvalStatus = nextStatus;
  sprint.approvedBy = nextStatus === 'approved' ? userId : null;
  sprint.approvedAt = nextStatus === 'approved' ? now : null;
  sprint.needsReview = false;
  sprint.needsReviewReason = '';
  sprint.updatedBy = userId;
  await sprint.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.sprintPlanningUpdatedAt': now },
  });

  return populateSprintQuery(Sprint.findById(sprint._id)).lean();
}

async function approveCompleteSprintPlan(projectId, userId) {
  const [sprintPlan, sprints, tasks] = await Promise.all([
    SprintPlan.findOne({ projectId }),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } }),
    Task.find({ projectId, approvalStatus: { $ne: 'rejected' } }).lean(),
  ]);

  if (!sprintPlan || sprints.length === 0) {
    throw new AppError(
      'Generate sprints before approving the complete sprint plan.',
      400,
      'SPRINT_PLAN_REQUIRED'
    );
  }

  const unapprovedSprints = sprints.filter((s) => s.approvalStatus !== 'approved');
  if (unapprovedSprints.length > 0) {
    throw new AppError(
      `Approve all sprints before approving the complete sprint plan (${unapprovedSprints.map((s) => s.code).join(', ')}).`,
      400,
      'UNAPPROVED_SPRINTS_EXIST'
    );
  }

  const pendingTasks = tasks.filter((t) => t.approvalStatus !== 'approved');
  if (pendingTasks.length > 0) {
    throw new AppError(
      `${pendingTasks.length} task(s) are still pending review. Approve or reject them first.`,
      400,
      'UNAPPROVED_TASKS_EXIST'
    );
  }

  if (tasks.length === 0) {
    throw new AppError(
      'Generate and approve tasks before approving the complete sprint plan.',
      400,
      'TASKS_REQUIRED'
    );
  }

  const depConflicts = evaluateTaskDependencyConflicts(tasks);
  if (depConflicts.length > 0) {
    throw new AppError(
      'Resolve task dependency conflicts before approving the complete sprint plan.',
      400,
      'TASK_DEPENDENCY_CONFLICT',
      depConflicts.map((c) => ({ field: c.taskCode, message: c.message }))
    );
  }

  const now = new Date();
  sprintPlan.approvalStatus = 'approved';
  sprintPlan.approvedBy = userId;
  sprintPlan.approvedAt = now;
  sprintPlan.updatedBy = userId;
  await sprintPlan.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.sprintPlanningUpdatedAt': now,
      'workflowMeta.sprintPlanApprovedAt': now,
      'workflowMeta.sprintPlanApprovedBy': userId,
    },
  });

  return sprintPlan.toJSON();
}

async function startApprovedSprint(
  projectId,
  sprintId,
  userId,
  { acknowledgeCapacityWarnings = false } = {}
) {
  const existingActive = await Sprint.findOne({
    projectId,
    executionStatus: 'active',
    _id: { $ne: sprintId },
  }).lean();

  if (existingActive) {
    throw new AppError(
      `Another sprint (${existingActive.code}: ${existingActive.name}) is already active. Complete it before starting a new sprint.`,
      409,
      'ACTIVE_SPRINT_EXISTS'
    );
  }

  const sprint = await Sprint.findOne({ _id: sprintId, projectId })
    .populate('assignedStories.userStoryId', 'code title approvalStatus')
    .populate('assignedStories.backlogItemId', 'code approvalStatus');

  if (!sprint) {
    throw new AppError('Sprint not found in this project.', 404, 'SPRINT_NOT_FOUND');
  }

  if (sprint.executionStatus === 'active') {
    throw new AppError('This sprint is already active.', 409, 'SPRINT_ALREADY_ACTIVE');
  }
  if (sprint.executionStatus === 'completed' || sprint.executionStatus === 'cancelled') {
    throw new AppError(
      `Cannot start a ${sprint.executionStatus} sprint.`,
      400,
      'INVALID_SPRINT_STATE'
    );
  }

  if (sprint.approvalStatus !== 'approved') {
    throw new AppError(
      'Sprint must be approved before starting.',
      400,
      'SPRINT_APPROVAL_REQUIRED'
    );
  }

  if (!sprint.assignedStories || sprint.assignedStories.length === 0) {
    throw new AppError(
      'Sprint must have at least one assigned approved user story before starting.',
      400,
      'SPRINT_STORIES_REQUIRED'
    );
  }

  const unapprovedStories = sprint.assignedStories.filter(
    (a) =>
      !a.userStoryId ||
      a.userStoryId.approvalStatus !== 'approved' ||
      (a.backlogItemId && a.backlogItemId.approvalStatus !== 'approved')
  );
  if (unapprovedStories.length > 0) {
    throw new AppError(
      'All assigned user stories and backlog items in the sprint must be approved before starting.',
      400,
      'UNAPPROVED_STORY_IN_SPRINT'
    );
  }

  const sprintTasks = await Task.find({
    projectId,
    sprintId: sprint._id,
    approvalStatus: { $ne: 'rejected' },
  })
    .populate('dependencies.prerequisiteTaskId', 'code approvalStatus')
    .lean();

  if (sprintTasks.length === 0) {
    throw new AppError(
      'Required tasks must be generated and approved before starting the sprint.',
      400,
      'TASKS_REQUIRED'
    );
  }

  const pendingTasks = sprintTasks.filter((t) => t.approvalStatus !== 'approved');
  if (pendingTasks.length > 0) {
    throw new AppError(
      `${pendingTasks.length} task(s) in this sprint are pending approval.`,
      400,
      'UNAPPROVED_TASKS_EXIST'
    );
  }

  const storyIdsWithTasks = new Set(sprintTasks.map((t) => String(t.userStoryId)));
  const missingTaskStories = sprint.assignedStories.filter(
    (a) => !storyIdsWithTasks.has(String(a.userStoryId._id || a.userStoryId))
  );
  if (missingTaskStories.length > 0) {
    throw new AppError(
      `Stories ${missingTaskStories.map((m) => m.userStoryId?.code).join(', ')} have no approved tasks.`,
      400,
      'MISSING_STORY_TASKS'
    );
  }

  const allProjectTasks = await Task.find({ projectId }).lean();
  const depConflicts = evaluateTaskDependencyConflicts(
    allProjectTasks.filter((t) => String(t.sprintId) === String(sprint._id) || t.approvalStatus === 'approved')
  ).filter((c) => sprintTasks.some((st) => st.code === c.taskCode));
  if (depConflicts.length > 0) {
    throw new AppError(
      'Task dependencies must be valid before starting the sprint.',
      400,
      'TASK_DEPENDENCY_CONFLICT',
      depConflicts.map((c) => ({ field: c.taskCode, message: c.message }))
    );
  }

  const hasCapacityWarning =
    (sprint.estimatedCapacityPoints > 0 && sprint.totalStoryPoints > sprint.estimatedCapacityPoints) ||
    (sprint.estimatedCapacityHours > 0 && sprint.plannedWorkloadHours > sprint.estimatedCapacityHours);

  if (hasCapacityWarning && !sprint.capacityWarningsReviewed && !acknowledgeCapacityWarnings) {
    throw new AppError(
      'Sprint exceeds recommended point or hour capacity. Review and acknowledge capacity warnings before starting.',
      400,
      'CAPACITY_WARNING_UNREVIEWED'
    );
  }

  const now = new Date();
  const durDays = sprint.durationDays || 14;
  sprint.executionStatus = 'active';
  sprint.actualStartDate = now;
  if (sprint.initialCommittedPoints === null || sprint.initialCommittedPoints === undefined) {
    sprint.initialCommittedPoints = sprint.totalStoryPoints || 0;
  }
  if (
    sprint.initialCommittedStoriesCount === null ||
    sprint.initialCommittedStoriesCount === undefined
  ) {
    sprint.initialCommittedStoriesCount = (sprint.assignedStories || []).length;
  }
  if (!sprint.plannedStartDate) {
    sprint.plannedStartDate = now;
    sprint.plannedEndDate = new Date(now.getTime() + durDays * 24 * 60 * 60 * 1000);
  }
  if (acknowledgeCapacityWarnings) sprint.capacityWarningsReviewed = true;
  sprint.updatedBy = userId;
  await sprint.save();

  const assignedStoryIds = (sprint.assignedStories || [])
    .map((a) => a.userStoryId?._id || a.userStoryId)
    .filter(Boolean);

  await Promise.all([
    SprintPlan.findOneAndUpdate(
      { projectId },
      { $set: { kanbanReady: true, approvalStatus: 'approved', approvedBy: userId, approvedAt: now } }
    ),
    Project.findByIdAndUpdate(projectId, {
      $set: {
        'workflowMeta.activeSprintId': sprint._id,
        'workflowMeta.kanbanReady': true,
        'workflowMeta.sprintPlanningUpdatedAt': now,
      },
    }),
    assignedStoryIds.length > 0
      ? UserStory.updateMany(
          {
            projectId,
            _id: { $in: assignedStoryIds },
            workflowStatus: 'product_backlog',
          },
          {
            $set: {
              workflowStatus: 'ready_for_development',
              developmentStatus: 'ready_for_development',
              previousWorkflowStatus: 'ready_for_development',
            },
          }
        )
      : Promise.resolve(),
  ]);

  const unassignedTasks = sprintTasks
    .filter((t) => !t.assigneeId)
    .map((t) => ({ _id: t._id, code: t.code, title: t.title, recommendedTeamRole: t.recommendedTeamRole }));

  const populatedSprint = await populateSprintQuery(Sprint.findById(sprint._id)).lean();
  return {
    sprint: populatedSprint,
    unassignedTasksCount: unassignedTasks.length,
    unassignedTasks,
    nextPhase: {
      key: 'kanban',
      title: 'Kanban Board',
      ready: true,
    },
  };
}

async function createManualSprint(
  projectId,
  userId,
  {
    name,
    goal,
    durationWeeks = 2,
    plannedStartDate = null,
    plannedEndDate = null,
    estimatedCapacityPoints = 20,
    userStoryIds = [],
  }
) {
  const [existingSprints, teamCapacity, project] = await Promise.all([
    Sprint.find({ projectId }).select('sprintNumber').sort({ sprintNumber: -1 }).lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    Project.findById(projectId).lean(),
  ]);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const nextSprintNumber =
    existingSprints.length > 0 ? Math.max(...existingSprints.map((s) => s.sprintNumber || 0)) + 1 : 1;

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.sprint': 1 },
      $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const code = `${updatedProject.key}-SPR-${Math.max(updatedProject.counters.sprint, nextSprintNumber)}`;
  const assignedStories = [];
  if (Array.isArray(userStoryIds) && userStoryIds.length > 0) {
    const backlogItems = await BacklogItem.find({
      projectId,
      userStoryId: { $in: userStoryIds },
      approvalStatus: 'approved',
    }).lean();
    for (const b of backlogItems) {
      assignedStories.push({
        userStoryId: b.userStoryId,
        backlogItemId: b._id,
        storyPoints: b.estimatedStoryPoints || 0,
        assignmentRationale: `Assigned manually to ${code}.`,
      });
    }
  }

  const totalStoryPoints = assignedStories.reduce((sum, s) => sum + (s.storyPoints || 0), 0);
  const sprint = await Sprint.create({
    projectId,
    sprintNumber: nextSprintNumber,
    code,
    name,
    goal,
    durationWeeks,
    durationDays: durationWeeks * 7,
    relativeWindow: `Iteration ${nextSprintNumber}`,
    plannedStartDate: plannedStartDate ? new Date(plannedStartDate) : null,
    plannedEndDate: plannedEndDate ? new Date(plannedEndDate) : null,
    assignedStories,
    totalStoryPoints,
    estimatedCapacityPoints:
      estimatedCapacityPoints || teamCapacity?.assumedStoryPointsPerSprint || 20,
    estimatedCapacityHours: teamCapacity?.totalAvailableDevHoursPerSprint || 0,
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    executionStatus: 'planned',
    createdBy: userId,
    updatedBy: userId,
  });

  return populateSprintQuery(Sprint.findById(sprint._id)).lean();
}

async function updateAnalysisIssueStatus(projectId, issueId, status) {
  const sprintPlan = await SprintPlan.findOne({ projectId });
  if (!sprintPlan || !sprintPlan.latestAnalysis?.issues?.length) {
    throw new AppError('Sprint analysis issue not found.', 404, 'ISSUE_NOT_FOUND');
  }
  const issue = sprintPlan.latestAnalysis.issues.id(issueId);
  if (!issue) {
    throw new AppError('Sprint analysis issue not found.', 404, 'ISSUE_NOT_FOUND');
  }
  issue.status = status;
  await sprintPlan.save();
  return sprintPlan.latestAnalysis.toJSON ? sprintPlan.latestAnalysis.toJSON() : sprintPlan.latestAnalysis;
}

module.exports = {
  getProjectSprintOverview,
  getSprintById,
  createManualSprint,
  updateSprintPlanConfig,
  updateSprint,
  moveStoryBetweenSprints,
  getTeamCapacity,
  updateTeamCapacity,
  getWorkload,
  approveOrRejectSprint,
  approveCompleteSprintPlan,
  startApprovedSprint,
  updateAnalysisIssueStatus,
  recalculateSprintMetrics,
};
