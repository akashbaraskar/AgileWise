const AppError = require('../utils/AppError');
const { UserStory } = require('../models/UserStory');
const { Epic } = require('../models/Epic');
const { BacklogItem } = require('../models/BacklogItem');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { DevelopmentGuide } = require('../models/DevelopmentGuide');
const { StoryActivity } = require('../models/StoryActivity');
const ProjectMember = require('../models/ProjectMember');
const { resolveEffectivePermissions } = require('../utils/permissions');
const { round1 } = require('../utils/capacityAndWorkload');

const KANBAN_STORY_COLUMNS = [
  'product_backlog',
  'ready_for_development',
  'in_progress',
  'code_review',
  'testing',
  'done',
  'blocked',
];

const STORY_DEVELOPMENT_STATUSES = [
  'ready_for_development',
  'in_progress',
  'code_review',
  'development_completed',
  'blocked',
];

const PRIORITY_META = Object.freeze({
  critical: { key: 'critical', label: 'Critical', moscowLabel: 'Must Have', rank: 1 },
  must: { key: 'critical', label: 'Critical', moscowLabel: 'Must Have', rank: 1 },
  high: { key: 'high', label: 'High', moscowLabel: 'Should Have', rank: 2 },
  should: { key: 'high', label: 'High', moscowLabel: 'Should Have', rank: 2 },
  medium: { key: 'medium', label: 'Medium', moscowLabel: 'Could Have', rank: 3 },
  could: { key: 'medium', label: 'Medium', moscowLabel: 'Could Have', rank: 3 },
  low: { key: 'low', label: 'Low', moscowLabel: "Won't Have", rank: 4 },
  wont: { key: 'low', label: 'Low', moscowLabel: "Won't Have", rank: 4 },
});

const ALLOWED_KANBAN_TRANSITIONS = Object.freeze({
  product_backlog: ['product_backlog', 'ready_for_development', 'blocked'],
  ready_for_development: ['ready_for_development', 'product_backlog', 'in_progress', 'blocked'],
  in_progress: ['in_progress', 'ready_for_development', 'code_review', 'blocked'],
  code_review: ['code_review', 'in_progress', 'testing', 'blocked'],
  testing: ['testing', 'in_progress', 'code_review', 'done', 'blocked'],
  done: ['done', 'testing', 'in_progress'],
  blocked: [
    'blocked',
    'product_backlog',
    'ready_for_development',
    'in_progress',
    'code_review',
    'testing',
  ],
});

const RETURN_REASON_REQUIRED = new Set([
  'code_review->in_progress',
  'testing->in_progress',
  'testing->code_review',
  'done->testing',
  'done->in_progress',
]);

const WORKFLOW_LABELS = Object.freeze({
  product_backlog: 'Product Backlog',
  ready_for_development: 'Ready for Development',
  in_progress: 'In Progress',
  code_review: 'Code Review',
  testing: 'Testing / QA',
  done: 'Done',
  blocked: 'Blocked',
  development_completed: 'Development Completed',
});

function normalizeStoryPriority(story, backlogItem) {
  const raw = backlogItem?.priority || story?.suggestedPriority || 'medium';
  return PRIORITY_META[raw] || PRIORITY_META.medium;
}

function resolveEffectiveStoryStates(story, assignedSprint) {
  let workflowStatus = story.workflowStatus || 'product_backlog';
  let developmentStatus = story.developmentStatus || 'ready_for_development';
  let qaStatus = story.qaStatus || 'not_started';

  // Legacy compatibility for records created before workflowStatus/developmentStatus were added
  if (story.isBlocked || workflowStatus === 'blocked' || developmentStatus === 'blocked') {
    workflowStatus = 'blocked';
    developmentStatus = 'blocked';
  } else if (workflowStatus === 'done' || (workflowStatus === 'product_backlog' && story.executionStatus === 'completed')) {
    workflowStatus = 'done';
    developmentStatus = 'development_completed';
    if (qaStatus === 'not_started') qaStatus = 'passed';
  } else if (workflowStatus === 'testing') {
    developmentStatus = 'development_completed';
  } else if (workflowStatus === 'code_review') {
    developmentStatus = 'code_review';
  } else if (workflowStatus === 'in_progress' || (workflowStatus === 'product_backlog' && story.executionStatus === 'in_progress')) {
    workflowStatus = 'in_progress';
    developmentStatus = 'in_progress';
  } else if (workflowStatus === 'ready_for_development') {
    developmentStatus = 'ready_for_development';
  } else if (assignedSprint && assignedSprint.executionStatus !== 'cancelled') {
    workflowStatus = 'ready_for_development';
    developmentStatus = 'ready_for_development';
  } else {
    workflowStatus = 'product_backlog';
    developmentStatus = 'ready_for_development';
  }

  return { workflowStatus, developmentStatus, qaStatus };
}

function buildDefaultChecklistForStory(story, criteriaList = [], taskList = []) {
  const items = [];
  for (const ac of criteriaList) {
    items.push({
      title: `Implement & verify ${ac.code}: ${ac.title}`,
      required: true,
      completed: ac.verificationStatus === 'passed',
    });
  }
  for (const t of taskList) {
    items.push({
      title: `Complete task ${t.code}: ${t.title}`,
      required: true,
      completed: t.executionStatus === 'done',
    });
  }
  if (items.length === 0) {
    items.push({
      title: `Implement ${story.code} core requirements & verify behavior`,
      required: true,
      completed: false,
    });
    items.push({
      title: 'Verify error handling, edge cases, and code quality standards',
      required: true,
      completed: false,
    });
  }
  return items;
}

function getEffectiveChecklist(story, criteriaList = [], taskList = []) {
  if (Array.isArray(story.implementationChecklist) && story.implementationChecklist.length > 0) {
    return story.implementationChecklist;
  }
  return buildDefaultChecklistForStory(story, criteriaList, taskList);
}

function areRequiredChecklistItemsCompleted(checklist = []) {
  if (!Array.isArray(checklist) || checklist.length === 0) return false;
  const requiredItems = checklist.filter((item) => item.required !== false);
  const targets = requiredItems.length > 0 ? requiredItems : checklist;
  return targets.every((item) => Boolean(item.completed));
}

function computeChecklistProgressPercent(checklist = [], developmentStatus = 'ready_for_development') {
  if (developmentStatus === 'development_completed') return 100;
  if (!Array.isArray(checklist) || checklist.length === 0) return 0;
  const doneCount = checklist.filter((item) => Boolean(item.completed)).length;
  const pct = Math.round((doneCount / checklist.length) * 100);
  // Cap at 90% until Code Review & explicit Development Completed confirmation
  return developmentStatus === 'in_progress' || developmentStatus === 'code_review'
    ? Math.min(90, pct)
    : pct;
}

async function logStoryActivity({
  projectId,
  sprintId = null,
  userStoryId,
  actorId,
  actionType,
  summary,
  fromStatus = '',
  toStatus = '',
  reason = '',
  metadata = null,
}) {
  return StoryActivity.create({
    projectId,
    sprintId,
    userStoryId,
    actorId,
    actionType,
    summary,
    fromStatus,
    toStatus,
    reason,
    metadata,
  });
}

function compareStoriesByPriority(a, b) {
  const rankDiff = (a.priorityRank || 4) - (b.priorityRank || 4);
  if (rankDiff !== 0) return rankDiff;
  const orderA = a.backlogItem?.implementationOrder ?? 9999;
  const orderB = b.backlogItem?.implementationOrder ?? 9999;
  if (orderA !== orderB) return orderA - orderB;
  const valA = a.backlogItem?.businessValueScore ?? 0;
  const valB = b.backlogItem?.businessValueScore ?? 0;
  if (valB !== valA) return valB - valA;
  return String(a.code || '').localeCompare(String(b.code || ''));
}

async function loadProjectStoryContext(projectId) {
  const [
    stories,
    epics,
    backlogItems,
    criteria,
    sprints,
    tasks,
    testCases,
    bugs,
    guides,
    members,
  ] = await Promise.all([
    UserStory.find({ projectId, approvalStatus: 'approved' })
      .populate('assignedDeveloperId', 'name email avatarUrl')
      .populate('reviewedBy', 'name email')
      .populate('testedBy', 'name email')
      .populate('completedBy', 'name email')
      .sort({ boardOrder: 1, createdAt: 1 })
      .lean(),
    Epic.find({ projectId }).select('_id code title').lean(),
    BacklogItem.find({ projectId, approvalStatus: { $ne: 'rejected' } })
      .select('userStoryId code priority businessValueScore estimatedStoryPoints implementationOrder mvpClassification complexityLevel')
      .lean(),
    AcceptanceCriteria.find({ projectId, approvalStatus: 'approved' })
      .populate('verifiedBy', 'name email')
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId, approvalStatus: 'approved' })
      .populate('assigneeId', 'name email avatarUrl')
      .sort({ boardOrder: 1, createdAt: 1 })
      .lean(),
    TestCase.find({ projectId }).select('_id code title userStoryId executionStatus sprintId').lean(),
    Bug.find({ projectId }).select('_id code title userStoryId severity status sprintId').lean(),
    DevelopmentGuide.find({ projectId }).select('taskId guide.generatedAt implementationPrompt.generatedAt').lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email avatarUrl').lean(),
  ]);

  const epicMap = new Map(epics.map((e) => [String(e._id), e]));
  const backlogMap = new Map(backlogItems.map((b) => [String(b.userStoryId), b]));
  const guideMap = new Map(guides.map((g) => [String(g.taskId), g]));

  const sprintByStoryId = new Map();
  for (const sp of sprints) {
    for (const assign of sp.assignedStories || []) {
      const sid = String(assign.userStoryId);
      // Prefer active > planned > completed if a story appeared across sprints
      const existing = sprintByStoryId.get(sid);
      if (
        !existing ||
        sp.executionStatus === 'active' ||
        (existing.executionStatus === 'completed' && sp.executionStatus === 'planned')
      ) {
        sprintByStoryId.set(sid, sp);
      }
    }
  }

  const criteriaByStory = new Map();
  for (const ac of criteria) {
    const sid = String(ac.userStoryId);
    if (!criteriaByStory.has(sid)) criteriaByStory.set(sid, []);
    criteriaByStory.get(sid).push(ac);
  }

  const tasksByStory = new Map();
  for (const task of tasks) {
    const sid = String(task.userStoryId);
    if (!tasksByStory.has(sid)) tasksByStory.set(sid, []);
    const g = guideMap.get(String(task._id));
    tasksByStory.get(sid).push({
      ...task,
      hasDevelopmentGuide: Boolean(g?.guide?.generatedAt),
      hasImplementationPrompt: Boolean(g?.implementationPrompt?.generatedAt),
    });
  }

  const testsByStory = new Map();
  for (const tc of testCases) {
    const sid = String(tc.userStoryId);
    if (!testsByStory.has(sid)) testsByStory.set(sid, []);
    testsByStory.get(sid).push(tc);
  }

  const bugsByStory = new Map();
  for (const bug of bugs) {
    const sid = String(bug.userStoryId);
    if (!bugsByStory.has(sid)) bugsByStory.set(sid, []);
    bugsByStory.get(sid).push(bug);
  }

  const enrichedStories = stories.map((story) => {
    const sid = String(story._id);
    const epic = epicMap.get(String(story.epicId)) || null;
    const backlogItem = backlogMap.get(sid) || null;
    const assignedSprint = sprintByStoryId.get(sid) || null;
    const storyCriteria = criteriaByStory.get(sid) || [];
    const storyTasks = tasksByStory.get(sid) || [];
    const storyTests = testsByStory.get(sid) || [];
    const storyBugs = bugsByStory.get(sid) || [];

    const priorityMeta = normalizeStoryPriority(story, backlogItem);
    const { workflowStatus, developmentStatus, qaStatus } = resolveEffectiveStoryStates(
      story,
      assignedSprint
    );

    const checklist = getEffectiveChecklist(story, storyCriteria, storyTasks);
    const hasCustomChecklist =
      Array.isArray(story.implementationChecklist) && story.implementationChecklist.length > 0;
    const checklistCompletedCount = checklist.filter((i) => Boolean(i.completed)).length;
    const checklistTotalCount = checklist.length;
    const requiredChecklistComplete = areRequiredChecklistItemsCompleted(checklist);

    const totalEstimatedHours = round1(
      storyTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0)
    );
    const totalActualHours = round1(
      storyTasks.reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0)
    );
    const completedTaskCount = storyTasks.filter((t) => t.executionStatus === 'done').length;

    const openBugs = storyBugs.filter((b) => !['resolved', 'closed', 'verified'].includes(b.status));
    const openSevereBugs = openBugs.filter((b) => ['critical', 'high'].includes(b.severity));
    const failedTests = storyTests.filter((t) => t.executionStatus === 'failed');
    const failedAc = storyCriteria.filter((ac) => ac.verificationStatus === 'failed');

    return {
      ...story,
      epic,
      backlogItem,
      sprint: assignedSprint
        ? {
            _id: assignedSprint._id,
            code: assignedSprint.code,
            name: assignedSprint.name,
            sprintNumber: assignedSprint.sprintNumber,
            executionStatus: assignedSprint.executionStatus,
          }
        : null,
      normalizedPriority: priorityMeta.key,
      priorityLabel: priorityMeta.label,
      moscowLabel: priorityMeta.moscowLabel,
      priorityRank: priorityMeta.rank,
      storyPoints:
        Number(story.estimatedStoryPoints) || Number(backlogItem?.estimatedStoryPoints) || 0,
      workflowStatus,
      workflowStatusLabel: WORKFLOW_LABELS[workflowStatus] || workflowStatus,
      developmentStatus,
      developmentStatusLabel: WORKFLOW_LABELS[developmentStatus] || developmentStatus,
      qaStatus,
      isBlocked: workflowStatus === 'blocked' || Boolean(story.isBlocked),
      implementationChecklist: checklist,
      hasPersistedChecklist: hasCustomChecklist,
      checklistStats: {
        completed: checklistCompletedCount,
        total: checklistTotalCount,
        requiredComplete: requiredChecklistComplete,
        percent:
          checklistTotalCount > 0
            ? Math.round((checklistCompletedCount / checklistTotalCount) * 100)
            : 0,
      },
      developmentProgressPercent:
        story.developmentProgressPercent > 0
          ? story.developmentProgressPercent
          : computeChecklistProgressPercent(checklist, developmentStatus),
      estimatedEffort: {
        storyPoints:
          Number(story.estimatedStoryPoints) || Number(backlogItem?.estimatedStoryPoints) || 0,
        totalEstimatedHours,
        totalActualHours,
        taskCount: storyTasks.length,
        completedTaskCount,
      },
      acceptanceCriteria: storyCriteria,
      tasks: storyTasks,
      testCases: storyTests,
      bugs: storyBugs,
      openBugsCount: openBugs.length,
      openSevereBugsCount: openSevereBugs.length,
      failedTestsCount: failedTests.length,
      failedAcCount: failedAc.length,
      devVersion: story.devVersion || 0,
    };
  });

  return {
    stories: enrichedStories,
    sprints,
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

async function getSprintDevelopmentStories(projectId, { sprintId = null } = {}) {
  const ctx = await loadProjectStoryContext(projectId);
  const activeSprint = ctx.sprints.find((s) => s.executionStatus === 'active') || null;
  const targetSprint =
    (sprintId && ctx.sprints.find((s) => String(s._id) === String(sprintId))) ||
    activeSprint ||
    ctx.sprints.find((s) => s.executionStatus === 'planned' && s.approvalStatus === 'approved') ||
    ctx.sprints[0] ||
    null;

  const sprintStoryIds = new Set(
    (targetSprint?.assignedStories || []).map((a) => String(a.userStoryId))
  );

  const sprintStories = ctx.stories
    .filter((s) => (targetSprint ? sprintStoryIds.has(String(s._id)) : false))
    .sort(compareStoriesByPriority);

  const pendingStories = sprintStories.filter(
    (s) => s.developmentStatus === 'ready_for_development' && !s.isBlocked
  );
  const highestPriorityPendingStoryId =
    pendingStories.length > 0 ? String(pendingStories[0]._id) : null;

  const recentActivities = await StoryActivity.find({
    projectId,
    ...(targetSprint ? { sprintId: targetSprint._id } : {}),
  })
    .populate('actorId', 'name email')
    .populate('userStoryId', 'code title')
    .sort({ createdAt: -1 })
    .limit(40)
    .lean();

  const storiesWithFlag = sprintStories.map((s) => ({
    ...s,
    isHighestPriorityPending: String(s._id) === highestPriorityPendingStoryId,
  }));

  const statusCounts = {
    ready_for_development: 0,
    in_progress: 0,
    code_review: 0,
    development_completed: 0,
    blocked: 0,
    testing: 0,
    done: 0,
  };

  let totalStoryPoints = 0;
  let devCompletedStoryPoints = 0;
  let doneStoryPoints = 0;
  let totalChecklistItems = 0;
  let completedChecklistItems = 0;

  for (const s of storiesWithFlag) {
    statusCounts[s.developmentStatus] = (statusCounts[s.developmentStatus] || 0) + 1;
    if (s.workflowStatus === 'testing') statusCounts.testing += 1;
    if (s.workflowStatus === 'done') statusCounts.done += 1;

    totalStoryPoints += s.storyPoints || 0;
    if (s.developmentStatus === 'development_completed') {
      devCompletedStoryPoints += s.storyPoints || 0;
    }
    if (s.workflowStatus === 'done') {
      doneStoryPoints += s.storyPoints || 0;
    }
    totalChecklistItems += s.checklistStats.total;
    completedChecklistItems += s.checklistStats.completed;
  }

  return {
    activeSprint,
    selectedSprint: targetSprint,
    sprints: ctx.sprints,
    members: ctx.members,
    stories: storiesWithFlag,
    highestPriorityPendingStoryId,
    highestPriorityPendingStory:
      storiesWithFlag.find((s) => s.isHighestPriorityPending) || null,
    summary: {
      totalStories: storiesWithFlag.length,
      statusCounts,
      totalStoryPoints: round1(totalStoryPoints),
      devCompletedStoryPoints: round1(devCompletedStoryPoints),
      doneStoryPoints: round1(doneStoryPoints),
      totalChecklistItems,
      completedChecklistItems,
      checklistPercent:
        totalChecklistItems > 0
          ? Math.round((completedChecklistItems / totalChecklistItems) * 100)
          : 0,
      developmentCompletionPercent:
        storiesWithFlag.length > 0
          ? Math.round((statusCounts.development_completed / storiesWithFlag.length) * 100)
          : 0,
    },
    activities: recentActivities,
  };
}

async function getStoryDevelopmentDetails(projectId, storyId) {
  const ctx = await loadProjectStoryContext(projectId);
  const story = ctx.stories.find((s) => String(s._id) === String(storyId));
  if (!story) {
    throw new AppError('Approved user story not found in project.', 404, 'STORY_NOT_FOUND');
  }

  const activities = await StoryActivity.find({ projectId, userStoryId: storyId })
    .populate('actorId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return { story, activities, members: ctx.members };
}

async function findStoryAndSprintContext(projectId, storyId) {
  const story = await UserStory.findOne({ _id: storyId, projectId });
  if (!story) {
    throw new AppError('User story not found in this project.', 404, 'STORY_NOT_FOUND');
  }
  if (story.approvalStatus !== 'approved') {
    throw new AppError(
      'Only approved user stories can enter the development workflow.',
      400,
      'STORY_NOT_APPROVED'
    );
  }

  const sprints = await Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
    .sort({ sprintNumber: 1 })
    .lean();

  const matchingSprints = sprints.filter((sp) =>
    (sp.assignedStories || []).some((a) => String(a.userStoryId) === String(story._id))
  );
  const assignedSprint =
    matchingSprints.find((s) => s.executionStatus === 'active') ||
    matchingSprints.find((s) => s.executionStatus === 'planned') ||
    matchingSprints[0] ||
    null;

  return { story, assignedSprint };
}

function assertVersionMatches(story, expectedVersion) {
  if (expectedVersion !== undefined && Number(story.devVersion || 0) !== Number(expectedVersion)) {
    throw new AppError(
      'This user story was updated by another developer. Refresh to load the latest state.',
      409,
      'STORY_VERSION_CONFLICT'
    );
  }
}

async function ensurePersistedChecklist(projectId, story) {
  if (Array.isArray(story.implementationChecklist) && story.implementationChecklist.length > 0) {
    return;
  }
  const [criteria, tasks] = await Promise.all([
    AcceptanceCriteria.find({ projectId, userStoryId: story._id, approvalStatus: 'approved' })
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    Task.find({ projectId, userStoryId: story._id, approvalStatus: 'approved' })
      .sort({ boardOrder: 1, createdAt: 1 })
      .lean(),
  ]);
  story.implementationChecklist = buildDefaultChecklistForStory(story, criteria, tasks);
}

async function startStoryDevelopment(
  projectId,
  storyId,
  actorMember,
  { assigneeId = undefined, expectedVersion = undefined } = {}
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);

  if (!assignedSprint) {
    throw new AppError(
      'Assign this user story to a sprint in Sprint Planning before starting development.',
      409,
      'STORY_NOT_IN_SPRINT'
    );
  }
  if (assignedSprint.executionStatus === 'completed') {
    throw new AppError(
      `Sprint ${assignedSprint.code} is completed and read-only.`,
      409,
      'SPRINT_COMPLETED_LOCKED'
    );
  }
  if (assignedSprint.executionStatus !== 'active') {
    throw new AppError(
      `Sprint ${assignedSprint.code} must be active before starting story development.`,
      409,
      'SPRINT_NOT_ACTIVE'
    );
  }

  assertVersionMatches(story, expectedVersion);

  const effective = resolveEffectiveStoryStates(story, assignedSprint);
  if (effective.workflowStatus === 'in_progress') {
    throw new AppError(
      `${story.code} is already In Progress. Refresh to coordinate with the assigned developer.`,
      409,
      'STORY_ALREADY_IN_PROGRESS'
    );
  }
  if (effective.workflowStatus !== 'ready_for_development') {
    throw new AppError(
      `Cannot start development for ${story.code} from status "${WORKFLOW_LABELS[effective.workflowStatus] || effective.workflowStatus}".`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (
    story.assignedDeveloperId &&
    assigneeId === undefined &&
    String(story.assignedDeveloperId) !== String(actorId)
  ) {
    const permissions = resolveEffectivePermissions(actorMember.role, actorMember.customPermissions);
    if (!permissions.includes('task:assign')) {
      throw new AppError(
        `${story.code} is currently assigned to another developer. Reassign or claim explicitly to avoid conflicting work.`,
        409,
        'STORY_ASSIGNED_TO_OTHER_DEVELOPER'
      );
    }
  }

  let resolvedDeveloperId = story.assignedDeveloperId || actorId;
  if (assigneeId !== undefined) {
    if (assigneeId === null) {
      resolvedDeveloperId = null;
    } else {
      const member = await ProjectMember.findOne({ projectId, userId: assigneeId }).lean();
      if (!member) {
        throw new AppError('Selected developer is not a member of this project.', 400, 'INVALID_ASSIGNEE');
      }
      resolvedDeveloperId = assigneeId;
    }
  }

  await ensurePersistedChecklist(projectId, story);

  const now = new Date();
  const updated = await UserStory.findOneAndUpdate(
    {
      _id: story._id,
      projectId,
      devVersion: story.devVersion || 0,
    },
    {
      $set: {
        workflowStatus: 'in_progress',
        developmentStatus: 'in_progress',
        executionStatus: 'in_progress',
        previousWorkflowStatus: 'in_progress',
        assignedDeveloperId: resolvedDeveloperId,
        developmentStartedAt: story.developmentStartedAt || now,
        implementationChecklist: story.implementationChecklist,
        developmentProgressPercent: computeChecklistProgressPercent(
          story.implementationChecklist,
          'in_progress'
        ),
        isBlocked: false,
        blockedReason: '',
        updatedBy: actorId,
      },
      $inc: { devVersion: 1 },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      'This user story was updated concurrently by another developer. Refresh and retry.',
      409,
      'STORY_VERSION_CONFLICT'
    );
  }

  await logStoryActivity({
    projectId,
    sprintId: assignedSprint._id,
    userStoryId: story._id,
    actorId,
    actionType: 'development_started',
    summary: `Started development on ${story.code}: ${story.title}`,
    fromStatus: 'ready_for_development',
    toStatus: 'in_progress',
  });

  return getStoryDevelopmentDetails(projectId, story._id);
}

async function applyStoryTransition(
  projectId,
  story,
  assignedSprint,
  actorMember,
  {
    targetWorkflowStatus,
    targetDevelopmentStatus = null,
    reason = '',
    confirmDevelopmentCompleted = false,
    expectedVersion = undefined,
    targetOrder = undefined,
    source = 'development',
  }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const permissions = resolveEffectivePermissions(actorMember.role, actorMember.customPermissions);

  assertVersionMatches(story, expectedVersion);

  if (assignedSprint && assignedSprint.executionStatus === 'completed') {
    throw new AppError(
      `Sprint ${assignedSprint.code} is completed and locked.`,
      409,
      'SPRINT_COMPLETED_LOCKED'
    );
  }

  const effective = resolveEffectiveStoryStates(story, assignedSprint);
  const currentWorkflow = effective.workflowStatus;

  if (!KANBAN_STORY_COLUMNS.includes(targetWorkflowStatus)) {
    throw new AppError(`Invalid target status "${targetWorkflowStatus}".`, 400, 'INVALID_STATUS');
  }

  const isReorderingOnly = currentWorkflow === targetWorkflowStatus && source === 'kanban';
  if (!isReorderingOnly) {
    const allowed = ALLOWED_KANBAN_TRANSITIONS[currentWorkflow] || [];
    if (!allowed.includes(targetWorkflowStatus)) {
      throw new AppError(
        `Invalid workflow transition from "${WORKFLOW_LABELS[currentWorkflow]}" to "${WORKFLOW_LABELS[targetWorkflowStatus]}". Follow Product Backlog -> Ready for Development -> In Progress -> Code Review -> Testing / QA -> Done.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (targetWorkflowStatus === 'ready_for_development' && !assignedSprint) {
      throw new AppError(
        'Assign this user story to a sprint before moving it to Ready for Development.',
        409,
        'STORY_NOT_IN_SPRINT'
      );
    }

    if (
      (targetWorkflowStatus === 'in_progress' ||
        targetWorkflowStatus === 'code_review' ||
        targetWorkflowStatus === 'testing') &&
      assignedSprint &&
      assignedSprint.executionStatus !== 'active'
    ) {
      throw new AppError(
        `Sprint ${assignedSprint.code} must be active before advancing story execution.`,
        409,
        'SPRINT_NOT_ACTIVE'
      );
    }

    const transitionKey = `${currentWorkflow}->${targetWorkflowStatus}`;
    if (RETURN_REASON_REQUIRED.has(transitionKey) && (!reason || reason.trim().length < 3)) {
      throw new AppError(
        'A clear reason (at least 3 characters) is required when returning work from Code Review, Testing / QA, or Done.',
        400,
        'RETURN_REASON_REQUIRED'
      );
    }

    // Cannot advance forward while blocked (unless target is unblocking)
    if (currentWorkflow === 'blocked' && targetWorkflowStatus === 'done') {
      throw new AppError(
        'Unblock and complete Code Review and Testing / QA before marking Done.',
        409,
        'STORY_BLOCKED'
      );
    }

    await ensurePersistedChecklist(projectId, story);

    // Gate Code Review -> Testing / Development Completed on required checklist + explicit confirmation
    if (
      (currentWorkflow === 'code_review' && targetWorkflowStatus === 'testing') ||
      targetDevelopmentStatus === 'development_completed'
    ) {
      if (!areRequiredChecklistItemsCompleted(story.implementationChecklist)) {
        throw new AppError(
          'Complete all required development checklist items before marking Development Completed.',
          400,
          'CHECKLIST_INCOMPLETE'
        );
      }
      if (source === 'development' && !confirmDevelopmentCompleted) {
        throw new AppError(
          'Explicit developer confirmation is required to mark Development Completed.',
          400,
          'CONFIRMATION_REQUIRED'
        );
      }
    }

    // Gate Testing / QA -> Done on successful QA
    if (targetWorkflowStatus === 'done') {
      if (effective.developmentStatus !== 'development_completed' && currentWorkflow !== 'testing') {
        throw new AppError(
          'Story must complete Development, Code Review, and Testing / QA before moving to Done.',
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }
      if (!permissions.includes('test:execute') && !permissions.includes('task:review')) {
        throw new AppError(
          'You do not have permission to sign off QA and mark a story Done.',
          403,
          'UNAUTHORIZED_QA_TRANSITION'
        );
      }

      const [linkedAc, linkedTests, openSevereBugs] = await Promise.all([
        AcceptanceCriteria.find({
          projectId,
          userStoryId: story._id,
          approvalStatus: 'approved',
        })
          .select('code verificationStatus')
          .lean(),
        TestCase.find({ projectId, userStoryId: story._id })
          .select('code executionStatus')
          .lean(),
        Bug.countDocuments({
          projectId,
          userStoryId: story._id,
          status: { $nin: ['resolved', 'closed', 'verified'] },
          severity: { $in: ['critical', 'high'] },
        }),
      ]);

      if (openSevereBugs > 0) {
        throw new AppError(
          `Cannot move ${story.code} to Done while ${openSevereBugs} critical/high open bug(s) remain unresolved.`,
          409,
          'OPEN_BUGS_BLOCK_DONE'
        );
      }

      const failedAc = linkedAc.filter((ac) => ac.verificationStatus === 'failed');
      if (failedAc.length > 0) {
        throw new AppError(
          `Cannot move ${story.code} to Done while Acceptance Criteria failed: ${failedAc.map((a) => a.code).join(', ')}.`,
          409,
          'QA_VERIFICATION_REQUIRED'
        );
      }

      const failedTests = linkedTests.filter((t) => t.executionStatus === 'failed');
      if (failedTests.length > 0) {
        throw new AppError(
          `Cannot move ${story.code} to Done while test case(s) failed: ${failedTests.map((t) => t.code).join(', ')}.`,
          409,
          'QA_VERIFICATION_REQUIRED'
        );
      }

      const pendingTests = linkedTests.filter((t) =>
        ['pending', 'not_run', 'blocked', 'retest_required'].includes(t.executionStatus)
      );
      const allAcPassed =
        linkedAc.length > 0 && linkedAc.every((ac) => ac.verificationStatus === 'passed');
      const allTestsPassed = linkedTests.length > 0 && pendingTests.length === 0;

      const qaPassed =
        story.qaStatus === 'passed' ||
        (linkedTests.length > 0 ? allTestsPassed && (linkedAc.length === 0 || allAcPassed) : allAcPassed);

      if (!qaPassed) {
        throw new AppError(
          `QA sign-off required before moving ${story.code} to Done. Verify Acceptance Criteria / Test Cases or pass QA in Stage 10: Testing / QA.`,
          409,
          'QA_VERIFICATION_REQUIRED'
        );
      }
    }
  }

  const now = new Date();
  const nextSet = {
    workflowStatus: targetWorkflowStatus,
    updatedBy: actorId,
  };

  if (targetWorkflowStatus === 'blocked') {
    if (currentWorkflow !== 'blocked') {
      nextSet.previousWorkflowStatus = currentWorkflow;
    }
    nextSet.developmentStatus = 'blocked';
    nextSet.isBlocked = true;
    nextSet.blockedReason = reason ? reason.trim() : story.blockedReason || 'Blocked during execution';
  } else {
    nextSet.isBlocked = false;
    nextSet.blockedReason = '';
    nextSet.previousWorkflowStatus = targetWorkflowStatus;

    if (targetWorkflowStatus === 'product_backlog' || targetWorkflowStatus === 'ready_for_development') {
      nextSet.developmentStatus = 'ready_for_development';
      nextSet.executionStatus = 'not_started';
      nextSet.completedAt = null;
      nextSet.completedBy = null;
    } else if (targetWorkflowStatus === 'in_progress') {
      nextSet.developmentStatus = 'in_progress';
      nextSet.executionStatus = 'in_progress';
      if (!story.developmentStartedAt) nextSet.developmentStartedAt = now;
      if (!story.assignedDeveloperId) nextSet.assignedDeveloperId = actorId;
      if (currentWorkflow === 'code_review') {
        nextSet.reviewStatus = 'changes_requested';
        nextSet.reviewNotes = reason ? reason.trim() : story.reviewNotes;
      } else if (currentWorkflow === 'testing' || currentWorkflow === 'done') {
        nextSet.qaStatus = 'failed';
        nextSet.qaNotes = reason ? reason.trim() : story.qaNotes;
        nextSet.completedAt = null;
        nextSet.completedBy = null;
      }
    } else if (targetWorkflowStatus === 'code_review') {
      nextSet.developmentStatus = 'code_review';
      nextSet.executionStatus = 'in_progress';
      nextSet.reviewStatus = 'pending_review';
      nextSet.codeReviewSubmittedAt = now;
      if (!story.developmentStartedAt) nextSet.developmentStartedAt = now;
      if (currentWorkflow === 'testing') {
        nextSet.qaStatus = 'failed';
        nextSet.qaNotes = reason ? reason.trim() : story.qaNotes;
      }
    } else if (targetWorkflowStatus === 'testing') {
      nextSet.developmentStatus = 'development_completed';
      nextSet.executionStatus = 'in_progress';
      nextSet.reviewStatus = 'approved';
      nextSet.reviewedBy = actorId;
      nextSet.reviewedAt = now;
      if (!story.developmentCompletedAt) nextSet.developmentCompletedAt = now;
      nextSet.developmentProgressPercent = 100;
      nextSet.qaStatus = 'in_testing';
      nextSet.completedAt = null;
      nextSet.completedBy = null;
    } else if (targetWorkflowStatus === 'done') {
      nextSet.developmentStatus = 'development_completed';
      nextSet.executionStatus = 'completed';
      nextSet.qaStatus = 'passed';
      nextSet.testedBy = story.testedBy || actorId;
      nextSet.testedAt = story.testedAt || now;
      nextSet.completedAt = now;
      nextSet.completedBy = actorId;
      nextSet.developmentProgressPercent = 100;
    }
  }

  const updated = await UserStory.findOneAndUpdate(
    { _id: story._id, projectId, devVersion: story.devVersion || 0 },
    { $set: nextSet, $inc: { devVersion: 1 } },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      'This user story was updated concurrently by another teammate. Refresh and try again.',
      409,
      'STORY_VERSION_CONFLICT'
    );
  }

  // Reorder target Kanban column if targetOrder supplied or status changed
  if (source === 'kanban') {
    const siblings = await UserStory.find({
      projectId,
      approvalStatus: 'approved',
      workflowStatus: targetWorkflowStatus,
      _id: { $ne: story._id },
    })
      .sort({ boardOrder: 1, createdAt: 1 })
      .lean();

    const desiredIndex =
      targetOrder !== undefined && Number.isInteger(targetOrder)
        ? Math.max(0, Math.min(targetOrder, siblings.length))
        : siblings.length;
    const orderedIds = siblings.map((s) => s._id);
    orderedIds.splice(desiredIndex, 0, story._id);

    await UserStory.bulkWrite(
      orderedIds.map((id, idx) => ({
        updateOne: {
          filter: { _id: id, projectId },
          update: { $set: { boardOrder: idx } },
        },
      }))
    );
  }

  if (!isReorderingOnly) {
    let actionType = 'status_changed';
    const transitionKey = `${currentWorkflow}->${targetWorkflowStatus}`;
    if (targetWorkflowStatus === 'blocked') actionType = 'blocked';
    else if (currentWorkflow === 'blocked') actionType = 'unblocked';
    else if (transitionKey === 'ready_for_development->in_progress') actionType = 'development_started';
    else if (transitionKey === 'in_progress->code_review') actionType = 'review_submitted';
    else if (transitionKey === 'code_review->testing') actionType = 'development_completed';
    else if (transitionKey === 'code_review->in_progress') actionType = 'review_rejected';
    else if (transitionKey === 'testing->done') actionType = 'qa_passed';
    else if (currentWorkflow === 'testing' && RETURN_REASON_REQUIRED.has(transitionKey)) {
      actionType = 'qa_failed';
    }

    await logStoryActivity({
      projectId,
      sprintId: assignedSprint?._id || null,
      userStoryId: story._id,
      actorId,
      actionType,
      summary: `Moved ${story.code} from ${WORKFLOW_LABELS[currentWorkflow]} to ${WORKFLOW_LABELS[targetWorkflowStatus]}`,
      fromStatus: currentWorkflow,
      toStatus: targetWorkflowStatus,
      reason: reason ? reason.trim() : '',
    });
  } else if (targetOrder !== undefined) {
    await logStoryActivity({
      projectId,
      sprintId: assignedSprint?._id || null,
      userStoryId: story._id,
      actorId,
      actionType: 'reordered',
      summary: `Reordered ${story.code} in ${WORKFLOW_LABELS[targetWorkflowStatus]}`,
      fromStatus: currentWorkflow,
      toStatus: targetWorkflowStatus,
    });
  }

  return updated;
}

async function updateStoryDevelopmentStatus(
  projectId,
  storyId,
  actorMember,
  { targetStatus, reason = '', confirmDevelopmentCompleted = false, expectedVersion = undefined }
) {
  if (!STORY_DEVELOPMENT_STATUSES.includes(targetStatus)) {
    throw new AppError(`Invalid development status "${targetStatus}".`, 400, 'INVALID_STATUS');
  }

  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  if (targetStatus === 'in_progress' && resolveEffectiveStoryStates(story, assignedSprint).workflowStatus === 'ready_for_development') {
    return startStoryDevelopment(projectId, storyId, actorMember, { expectedVersion });
  }

  const targetWorkflowStatus =
    targetStatus === 'development_completed'
      ? 'testing'
      : targetStatus === 'blocked'
        ? 'blocked'
        : targetStatus;

  await applyStoryTransition(projectId, story, assignedSprint, actorMember, {
    targetWorkflowStatus,
    targetDevelopmentStatus: targetStatus,
    reason,
    confirmDevelopmentCompleted,
    expectedVersion,
    source: 'development',
  });

  return getStoryDevelopmentDetails(projectId, storyId);
}

async function assignStoryDeveloper(
  projectId,
  storyId,
  actorMember,
  { developerId = null, expectedVersion = undefined }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  assertVersionMatches(story, expectedVersion);

  let devName = 'Unassigned';
  if (developerId) {
    const member = await ProjectMember.findOne({ projectId, userId: developerId })
      .populate('userId', 'name')
      .lean();
    if (!member) {
      throw new AppError('Selected developer is not a member of this project.', 400, 'INVALID_ASSIGNEE');
    }
    devName = member.userId?.name || 'Developer';
  }

  const updated = await UserStory.findOneAndUpdate(
    { _id: story._id, projectId, devVersion: story.devVersion || 0 },
    {
      $set: {
        assignedDeveloperId: developerId || null,
        updatedBy: actorId,
      },
      $inc: { devVersion: 1 },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      'Story was updated concurrently by another user. Refresh and try again.',
      409,
      'STORY_VERSION_CONFLICT'
    );
  }

  await logStoryActivity({
    projectId,
    sprintId: assignedSprint?._id || null,
    userStoryId: story._id,
    actorId,
    actionType: developerId ? 'assigned' : 'unassigned',
    summary: developerId
      ? `Assigned ${story.code} to ${devName}`
      : `Unassigned developer from ${story.code}`,
  });

  return getStoryDevelopmentDetails(projectId, story._id);
}

async function updateStoryChecklist(
  projectId,
  storyId,
  actorMember,
  { action = 'toggle', itemId = null, title = '', required = true, completed = null, expectedVersion = undefined }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  assertVersionMatches(story, expectedVersion);

  await ensurePersistedChecklist(projectId, story);

  const now = new Date();
  let summary = `Updated development checklist on ${story.code}`;

  if (action === 'add') {
    const cleanTitle = String(title || '').trim();
    if (cleanTitle.length < 2) {
      throw new AppError('Checklist item title must be at least 2 characters.', 400, 'INVALID_CHECKLIST_ITEM');
    }
    story.implementationChecklist.push({
      title: cleanTitle,
      required: Boolean(required),
      completed: false,
    });
    summary = `Added checklist item on ${story.code}: ${cleanTitle}`;
  } else if (action === 'remove') {
    const existing = story.implementationChecklist.id(itemId);
    if (!existing) {
      throw new AppError('Checklist item not found.', 404, 'CHECKLIST_ITEM_NOT_FOUND');
    }
    summary = `Removed checklist item on ${story.code}: ${existing.title}`;
    existing.deleteOne();
  } else {
    const existing = story.implementationChecklist.id(itemId);
    if (!existing) {
      throw new AppError('Checklist item not found.', 404, 'CHECKLIST_ITEM_NOT_FOUND');
    }
    const nextDone = completed !== null && completed !== undefined ? Boolean(completed) : !existing.completed;
    existing.completed = nextDone;
    existing.completedBy = nextDone ? actorId : null;
    existing.completedAt = nextDone ? now : null;
    summary = `${nextDone ? 'Completed' : 'Reopened'} checklist item on ${story.code}: ${existing.title}`;
  }

  const effective = resolveEffectiveStoryStates(story, assignedSprint);
  story.developmentProgressPercent = computeChecklistProgressPercent(
    story.implementationChecklist,
    effective.developmentStatus
  );
  story.devVersion = (story.devVersion || 0) + 1;
  story.updatedBy = actorId;
  await story.save();

  await logStoryActivity({
    projectId,
    sprintId: assignedSprint?._id || null,
    userStoryId: story._id,
    actorId,
    actionType: 'checklist_updated',
    summary,
  });

  return getStoryDevelopmentDetails(projectId, story._id);
}

async function addStoryImplementationNote(
  projectId,
  storyId,
  actorMember,
  { content, noteType = 'note' }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const actorName = actorMember.userId?.name || 'Team Member';
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);

  story.implementationNotes.push({
    authorId: actorId,
    authorName: actorName,
    authorRole: actorMember.role,
    noteType,
    content: content.trim(),
    createdAt: new Date(),
  });
  story.devVersion = (story.devVersion || 0) + 1;
  story.updatedBy = actorId;
  await story.save();

  await logStoryActivity({
    projectId,
    sprintId: assignedSprint?._id || null,
    userStoryId: story._id,
    actorId,
    actionType: 'note_added',
    summary: `Added ${noteType} on ${story.code}`,
    reason: content.trim(),
  });

  return getStoryDevelopmentDetails(projectId, story._id);
}

async function updateStoryProgressMeta(
  projectId,
  storyId,
  actorMember,
  { developmentProgressPercent, gitBranch, gitCommitRef, expectedVersion }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  assertVersionMatches(story, expectedVersion);

  const effective = resolveEffectiveStoryStates(story, assignedSprint);
  const nextSet = { updatedBy: actorId };

  if (developmentProgressPercent !== undefined) {
    const bounded = Math.max(0, Math.min(100, Number(developmentProgressPercent) || 0));
    // Never mark 100% progress as Development Completed automatically
    nextSet.developmentProgressPercent =
      effective.developmentStatus === 'development_completed' ? bounded : Math.min(95, bounded);
  }
  if (gitBranch !== undefined) nextSet.gitBranch = String(gitBranch).trim();
  if (gitCommitRef !== undefined) nextSet.gitCommitRef = String(gitCommitRef).trim();

  const updated = await UserStory.findOneAndUpdate(
    { _id: story._id, projectId, devVersion: story.devVersion || 0 },
    { $set: nextSet, $inc: { devVersion: 1 } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    throw new AppError('Story was updated concurrently. Refresh and retry.', 409, 'STORY_VERSION_CONFLICT');
  }

  await logStoryActivity({
    projectId,
    sprintId: assignedSprint?._id || null,
    userStoryId: story._id,
    actorId,
    actionType: 'progress_updated',
    summary: `Updated development metadata on ${story.code}`,
  });

  return getStoryDevelopmentDetails(projectId, story._id);
}

async function verifyStoryQa(
  projectId,
  storyId,
  actorMember,
  { qaStatus, qaNotes = '', expectedVersion = undefined }
) {
  const actorId = actorMember.userId._id || actorMember.userId;
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  assertVersionMatches(story, expectedVersion);

  const effective = resolveEffectiveStoryStates(story, assignedSprint);
  if (!['testing', 'done'].includes(effective.workflowStatus) && effective.developmentStatus !== 'development_completed') {
    throw new AppError(
      'Story must complete Development & Code Review before QA sign-off.',
      400,
      'DEV_COMPLETION_REQUIRED'
    );
  }

  if (qaStatus === 'failed') {
    if (!qaNotes || qaNotes.trim().length < 3) {
      throw new AppError('Provide QA failure notes (at least 3 characters).', 400, 'QA_NOTES_REQUIRED');
    }
    await applyStoryTransition(projectId, story, assignedSprint, actorMember, {
      targetWorkflowStatus: 'in_progress',
      reason: qaNotes.trim(),
      expectedVersion,
      source: 'kanban',
    });
    return getStoryDevelopmentDetails(projectId, storyId);
  }

  if (qaStatus === 'passed') {
    const [openSevereBugs, failedAc, failedTests] = await Promise.all([
      Bug.countDocuments({
        projectId,
        userStoryId: story._id,
        status: { $nin: ['resolved', 'closed', 'verified'] },
        severity: { $in: ['critical', 'high'] },
      }),
      AcceptanceCriteria.countDocuments({
        projectId,
        userStoryId: story._id,
        approvalStatus: 'approved',
        verificationStatus: 'failed',
      }),
      TestCase.countDocuments({
        projectId,
        userStoryId: story._id,
        executionStatus: 'failed',
      }),
    ]);

    if (openSevereBugs > 0 || failedAc > 0 || failedTests > 0) {
      throw new AppError(
        'Cannot pass QA while open critical/high bugs, failed acceptance criteria, or failed test cases exist.',
        409,
        'QA_VERIFICATION_REQUIRED'
      );
    }

    const now = new Date();
    const updated = await UserStory.findOneAndUpdate(
      { _id: story._id, projectId, devVersion: story.devVersion || 0 },
      {
        $set: {
          qaStatus: 'passed',
          qaNotes: qaNotes.trim(),
          testedBy: actorId,
          testedAt: now,
          workflowStatus: 'done',
          developmentStatus: 'development_completed',
          executionStatus: 'completed',
          completedAt: now,
          completedBy: actorId,
          updatedBy: actorId,
        },
        $inc: { devVersion: 1 },
      },
      { returnDocument: 'after' }
    );
    if (!updated) {
      throw new AppError('Story was updated concurrently. Refresh and retry.', 409, 'STORY_VERSION_CONFLICT');
    }

    await logStoryActivity({
      projectId,
      sprintId: assignedSprint?._id || null,
      userStoryId: story._id,
      actorId,
      actionType: 'qa_passed',
      summary: `QA passed for ${story.code}; story moved to Done`,
      fromStatus: effective.workflowStatus,
      toStatus: 'done',
      reason: qaNotes.trim(),
    });
    return getStoryDevelopmentDetails(projectId, storyId);
  }

  story.qaStatus = qaStatus;
  story.qaNotes = qaNotes.trim();
  story.devVersion = (story.devVersion || 0) + 1;
  story.updatedBy = actorId;
  await story.save();

  return getStoryDevelopmentDetails(projectId, storyId);
}

async function getProjectStoryKanbanBoard(projectId, { sprintId = null } = {}) {
  const ctx = await loadProjectStoryContext(projectId);

  let filteredStories = ctx.stories;
  if (sprintId === 'backlog') {
    filteredStories = ctx.stories.filter((s) => !s.sprint);
  } else if (sprintId && sprintId !== 'all') {
    filteredStories = ctx.stories.filter((s) => s.sprint && String(s.sprint._id) === String(sprintId));
  }

  const columns = {
    product_backlog: [],
    ready_for_development: [],
    in_progress: [],
    code_review: [],
    testing: [],
    done: [],
    blocked: [],
  };

  for (const story of filteredStories) {
    const col = KANBAN_STORY_COLUMNS.includes(story.workflowStatus)
      ? story.workflowStatus
      : 'product_backlog';
    columns[col].push(story);
  }

  const columnCounts = Object.fromEntries(
    KANBAN_STORY_COLUMNS.map((col) => [col, columns[col].length])
  );

  const recentActivities = await StoryActivity.find({ projectId })
    .populate('actorId', 'name email')
    .populate('userStoryId', 'code title')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return {
    stories: filteredStories,
    columns,
    columnCounts,
    sprints: ctx.sprints,
    members: ctx.members,
    activities: recentActivities,
    summary: {
      totalStories: filteredStories.length,
      blockedCount: columns.blocked.length,
      doneCount: columns.done.length,
      inProgressCount: columns.in_progress.length + columns.code_review.length + columns.testing.length,
    },
  };
}

async function moveStoryOnKanbanBoard(
  projectId,
  storyId,
  actorMember,
  { targetColumn, targetOrder, reason = '', expectedVersion = undefined }
) {
  const { story, assignedSprint } = await findStoryAndSprintContext(projectId, storyId);
  await applyStoryTransition(projectId, story, assignedSprint, actorMember, {
    targetWorkflowStatus: targetColumn,
    reason,
    confirmDevelopmentCompleted: true,
    expectedVersion,
    targetOrder,
    source: 'kanban',
  });

  return getProjectStoryKanbanBoard(projectId, {});
}

module.exports = {
  KANBAN_STORY_COLUMNS,
  STORY_DEVELOPMENT_STATUSES,
  ALLOWED_KANBAN_TRANSITIONS,
  WORKFLOW_LABELS,
  normalizeStoryPriority,
  resolveEffectiveStoryStates,
  compareStoriesByPriority,
  getSprintDevelopmentStories,
  getStoryDevelopmentDetails,
  startStoryDevelopment,
  updateStoryDevelopmentStatus,
  assignStoryDeveloper,
  updateStoryChecklist,
  addStoryImplementationNote,
  updateStoryProgressMeta,
  verifyStoryQa,
  getProjectStoryKanbanBoard,
  moveStoryOnKanbanBoard,
  logStoryActivity,
};
