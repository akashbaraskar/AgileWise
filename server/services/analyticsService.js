const { ProjectPlan } = require('../models/ProjectPlan');
const { TeamRecommendation } = require('../models/TeamRecommendation');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { SprintPlan } = require('../models/SprintPlan');
const { TeamCapacity } = require('../models/TeamCapacity');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskBlocker } = require('../models/TaskBlocker');
const { ProjectRisk } = require('../models/ProjectRisk');
const { ProjectAnalysis } = require('../models/ProjectAnalysis');
const { AnalyticsSnapshot } = require('../models/AnalyticsSnapshot');
const ProjectMember = require('../models/ProjectMember');
const { normalizeBoardColumn } = require('./kanbanService');
const { round1 } = require('../utils/capacityAndWorkload');

function formatDateInTimezone(date, timezone = 'UTC') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date instanceof Date ? date : new Date(date));
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

function addDaysIso(isoDate, days) {
  const dt = new Date(`${isoDate}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function parseDurationToDays(durationStr) {
  if (!durationStr) return null;
  const match = String(durationStr).match(/(\d+(?:\.\d+)?)\s*(week|weeks|w|month|months|m|day|days|d)/i);
  if (!match) return null;
  const val = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (unit.startsWith('w')) return Math.round(val * 7);
  if (unit.startsWith('m')) return Math.round(val * 30);
  return Math.round(val);
}

function buildFilterWindow(project, sprints, query = {}) {
  const now = new Date();
  const preset = query.preset || 'entire_project';
  let startDate = null;
  let endDate = null;
  let selectedSprintId = query.sprintId ? String(query.sprintId) : null;
  let label = 'Entire Project';

  if (preset === 'current_sprint') {
    const active = sprints.find((s) => s.executionStatus === 'active');
    if (active) {
      selectedSprintId = String(active._id);
      label = `Current Sprint (${active.code})`;
    }
  } else if (preset === 'previous_sprint') {
    const completed = sprints.filter((s) => s.executionStatus === 'completed');
    const prev = completed[completed.length - 1];
    if (prev) {
      selectedSprintId = String(prev._id);
      label = `Previous Sprint (${prev.code})`;
    }
  } else if (preset === 'last_7_days') {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    endDate = now;
    label = 'Last 7 Days';
  } else if (preset === 'last_30_days') {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    endDate = now;
    label = 'Last 30 Days';
  } else if (preset === 'custom') {
    if (query.startDate) startDate = new Date(query.startDate);
    if (query.endDate) endDate = new Date(query.endDate);
    label = 'Custom Date Range';
  }

  return {
    preset,
    sprintId: selectedSprintId,
    startDate: startDate && !Number.isNaN(startDate.getTime()) ? startDate : null,
    endDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : null,
    epicId: query.epicId ? String(query.epicId) : null,
    assigneeId: query.assigneeId ? String(query.assigneeId) : null,
    category: query.category || null,
    priority: query.priority || null,
    mvpScope: query.mvpScope || null,
    label,
  };
}

async function captureAnalyticsSnapshot(project, { sprintId = null } = {}) {
  const projectId = project._id;
  const tz = project.settings?.timezone || 'UTC';
  const snapshotDate = formatDateInTimezone(new Date(), tz);

  const [requirements, stories, backlogItems, sprints, tasks, teamCapacity] = await Promise.all([
    Requirement.find({ projectId, status: { $ne: 'rejected' } }).select('approvalStatus status').lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' })
      .select('_id estimatedStoryPoints executionStatus')
      .lean(),
    BacklogItem.find({ projectId, approvalStatus: { $ne: 'rejected' } })
      .select('userStoryId estimatedStoryPoints priority mvpClassification')
      .lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } }).lean(),
    Task.find({ projectId, approvalStatus: 'approved' }).lean(),
    TeamCapacity.findOne({ projectId }).lean(),
  ]);

  const now = new Date();
  const deferredStoryIds = new Set(
    backlogItems
      .filter((b) => b.priority === 'wont' || b.mvpClassification === 'future_scope')
      .map((b) => String(b.userStoryId))
  );

  const scopedTasks = sprintId
    ? tasks.filter((t) => String(t.sprintId || '') === String(sprintId))
    : tasks;

  const targetSprint = sprintId
    ? sprints.find((s) => String(s._id) === String(sprintId))
    : null;

  const taskCounts = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    in_review: 0,
    testing: 0,
    blocked: 0,
    done: 0,
  };
  let blockedTasksCount = 0;
  let overdueTasksCount = 0;
  let estimatedHours = 0;
  let actualHours = 0;

  for (const t of scopedTasks) {
    const col = normalizeBoardColumn(t.executionStatus);
    taskCounts[col] = (taskCounts[col] || 0) + 1;
    if (t.isBlocked || t.executionStatus === 'blocked') {
      blockedTasksCount += 1;
    }
    if (t.dueDate && new Date(t.dueDate) < now && col !== 'done') {
      overdueTasksCount += 1;
    }
    estimatedHours += Number(t.estimatedHours) || 0;
    actualHours += Number(t.actualHours) || 0;
  }

  let committedStoryPoints = 0;
  let completedStoryPoints = 0;
  let completedStories = 0;
  let totalStories = 0;

  if (targetSprint) {
    const sprintStoryIds = new Set(
      (targetSprint.assignedStories || []).map((a) => String(a.userStoryId))
    );
    const sprintStories = stories.filter((s) => sprintStoryIds.has(String(s._id)));
    totalStories = sprintStories.length;
    for (const s of sprintStories) {
      const pts = Number(s.estimatedStoryPoints) || 0;
      committedStoryPoints += pts;
      if (s.executionStatus === 'completed') {
        completedStories += 1;
        completedStoryPoints += pts;
      }
    }
  } else {
    const committedStories = stories.filter((s) => !deferredStoryIds.has(String(s._id)));
    totalStories = committedStories.length;
    for (const s of committedStories) {
      const pts = Number(s.estimatedStoryPoints) || 0;
      committedStoryPoints += pts;
      if (s.executionStatus === 'completed') {
        completedStories += 1;
        completedStoryPoints += pts;
      }
    }
  }

  const remainingStoryPoints = round1(Math.max(0, committedStoryPoints - completedStoryPoints));
  const initialRef = targetSprint?.initialCommittedPoints ?? committedStoryPoints;
  const scopeDelta = committedStoryPoints - initialRef;

  const payload = {
    projectId,
    sprintId: sprintId || null,
    snapshotDate,
    committedStoryPoints: round1(committedStoryPoints),
    completedStoryPoints: round1(completedStoryPoints),
    remainingStoryPoints,
    taskCounts,
    blockedTasksCount,
    overdueTasksCount,
    teamCapacityHours: Number(teamCapacity?.totalAvailableDevHoursPerSprint) || 0,
    estimatedHours: round1(estimatedHours),
    actualHours: round1(actualHours),
    totalRequirements: requirements.length,
    approvedRequirements: requirements.filter(
      (r) => r.approvalStatus === 'approved' || r.status === 'approved'
    ).length,
    totalStories,
    completedStories,
    scopeChanges: {
      addedPoints: scopeDelta > 0 ? round1(scopeDelta) : 0,
      removedPoints: scopeDelta < 0 ? round1(Math.abs(scopeDelta)) : 0,
    },
  };

  const doc = await AnalyticsSnapshot.findOneAndUpdate(
    { projectId, sprintId: sprintId || null, snapshotDate },
    { $set: payload },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  return doc.toJSON();
}

function buildBurndownSeries(sprint, stories = [], snapshots = [], timezone = 'UTC') {
  if (!sprint) {
    return {
      sprint: null,
      insufficientHistoricalData: true,
      note: 'No sprint available for burndown analysis.',
      series: [],
    };
  }

  const initialCommitted =
    sprint.initialCommittedPoints ??
    sprint.completionSnapshot?.initialCommittedPoints ??
    sprint.totalStoryPoints ??
    0;

  const startDate = sprint.actualStartDate || sprint.plannedStartDate;
  const durationDays = Number(sprint.durationDays) || (Number(sprint.durationWeeks) || 2) * 7;

  if (!startDate || initialCommitted === 0) {
    return {
      sprint: {
        _id: sprint._id,
        code: sprint.code,
        name: sprint.name,
        executionStatus: sprint.executionStatus,
        initialCommittedPoints: initialCommitted,
        currentCommittedPoints: sprint.totalStoryPoints || 0,
      },
      insufficientHistoricalData: true,
      note:
        initialCommitted === 0
          ? 'No committed story points in this sprint yet.'
          : 'Sprint start date not recorded yet; burndown tracking begins once the sprint starts.',
      series: [],
    };
  }

  const startIso = formatDateInTimezone(startDate, timezone);
  const sprintStoryIds = new Set(
    (sprint.assignedStories || []).map((a) => String(a.userStoryId))
  );
  const sprintStories = stories.filter((s) => sprintStoryIds.has(String(s._id)));
  const completionByDate = new Map();
  for (const st of sprintStories) {
    if (st.executionStatus === 'completed' && st.completedAt) {
      const iso = formatDateInTimezone(st.completedAt, timezone);
      completionByDate.set(
        iso,
        (completionByDate.get(iso) || 0) + (Number(st.estimatedStoryPoints) || 0)
      );
    }
  }

  const snapshotByDate = new Map(
    snapshots
      .filter((sn) => String(sn.sprintId || '') === String(sprint._id))
      .map((sn) => [sn.snapshotDate, sn])
  );

  const todayIso = formatDateInTimezone(new Date(), timezone);
  const series = [];
  let cumulativeCompleted = 0;
  let anyActualPoints = false;

  for (let dayIdx = 0; dayIdx <= durationDays; dayIdx += 1) {
    const dateIso = addDaysIso(startIso, dayIdx);
    const idealRemaining = round1(
      Math.max(0, initialCommitted * (1 - dayIdx / Math.max(1, durationDays)))
    );

    if (completionByDate.has(dateIso)) {
      cumulativeCompleted += completionByDate.get(dateIso);
    }

    let actualRemaining = null;
    if (dateIso <= todayIso) {
      const snap = snapshotByDate.get(dateIso);
      if (snap) {
        actualRemaining = snap.remainingStoryPoints;
        anyActualPoints = true;
      } else if (dateIso === startIso) {
        actualRemaining = round1(Math.max(0, initialCommitted - cumulativeCompleted));
        anyActualPoints = true;
      } else if (completionByDate.has(dateIso) || dateIso === todayIso) {
        actualRemaining = round1(
          Math.max(0, (sprint.totalStoryPoints || initialCommitted) - cumulativeCompleted)
        );
        anyActualPoints = true;
      }
    }

    series.push({
      day: `Day ${dayIdx}`,
      date: dateIso,
      idealRemaining,
      actualRemaining,
      scopeCommitted: sprint.totalStoryPoints || initialCommitted,
    });
  }

  return {
    sprint: {
      _id: sprint._id,
      code: sprint.code,
      name: sprint.name,
      executionStatus: sprint.executionStatus,
      initialCommittedPoints: initialCommitted,
      currentCommittedPoints: sprint.totalStoryPoints || 0,
      scopeChangePoints: round1((sprint.totalStoryPoints || 0) - initialCommitted),
    },
    insufficientHistoricalData: !anyActualPoints,
    note: anyActualPoints
      ? 'Ideal line based on initial sprint commitment; actual progress tracked from story completions & daily snapshots.'
      : 'Recording live sprint snapshots starting today.',
    series,
  };
}

function buildBurnupSeries({
  stories = [],
  backlogItems = [],
  sprints = [],
  snapshots = [],
  timezone = 'UTC',
}) {
  const projectSnapshots = snapshots
    .filter((s) => !s.sprintId)
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

  const deferredStoryIds = new Set(
    backlogItems
      .filter((b) => b.priority === 'wont' || b.mvpClassification === 'future_scope')
      .map((b) => String(b.userStoryId))
  );
  const committedStories = stories.filter((s) => !deferredStoryIds.has(String(s._id)));
  const currentTotalScope = round1(
    committedStories.reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const currentCompleted = round1(
    committedStories
      .filter((s) => s.executionStatus === 'completed')
      .reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );

  if (projectSnapshots.length > 0) {
    const series = projectSnapshots.map((sn) => ({
      date: sn.snapshotDate,
      totalScope: sn.committedStoryPoints,
      completedPoints: sn.completedStoryPoints,
      remainingWork: sn.remainingStoryPoints,
      scopeAdded: sn.scopeChanges?.addedPoints || 0,
      scopeRemoved: sn.scopeChanges?.removedPoints || 0,
    }));
    return {
      hasHistoricalData: projectSnapshots.length > 1,
      currentTotalScope,
      currentCompleted,
      remainingWork: round1(Math.max(0, currentTotalScope - currentCompleted)),
      series,
    };
  }

  // Fallback strictly from real completed sprints / completion timestamps (no fabricated curve)
  const pointsByDate = new Map();
  for (const sp of sprints) {
    if (sp.executionStatus === 'completed' && sp.actualEndDate) {
      const iso = formatDateInTimezone(sp.actualEndDate, timezone);
      const prev = pointsByDate.get(iso) || 0;
      pointsByDate.set(iso, prev + (Number(sp.completionSnapshot?.completedStoryPoints) || 0));
    }
  }
  const todayIso = formatDateInTimezone(new Date(), timezone);
  const series = [];
  let running = 0;
  for (const [date, pts] of Array.from(pointsByDate.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    running += pts;
    series.push({
      date,
      totalScope: currentTotalScope,
      completedPoints: round1(running),
      remainingWork: round1(Math.max(0, currentTotalScope - running)),
      scopeAdded: 0,
      scopeRemoved: 0,
    });
  }
  if (!series.some((s) => s.date === todayIso)) {
    series.push({
      date: todayIso,
      totalScope: currentTotalScope,
      completedPoints: currentCompleted,
      remainingWork: round1(Math.max(0, currentTotalScope - currentCompleted)),
      scopeAdded: 0,
      scopeRemoved: 0,
    });
  }

  return {
    hasHistoricalData: series.length > 1,
    currentTotalScope,
    currentCompleted,
    remainingWork: round1(Math.max(0, currentTotalScope - currentCompleted)),
    series,
  };
}

function buildVelocityAnalytics(sprints = [], sprintPlan = null) {
  const completedSprints = sprints
    .filter((s) => s.executionStatus === 'completed')
    .sort((a, b) => a.sprintNumber - b.sprintNumber);

  const series = completedSprints.map((sp) => {
    const initialCommitted =
      sp.initialCommittedPoints ??
      sp.completionSnapshot?.initialCommittedPoints ??
      sp.totalStoryPoints ??
      0;
    const finalCommitted = sp.totalStoryPoints || 0;
    const completed = Number(sp.completionSnapshot?.completedStoryPoints ?? 0);
    const unfinished = round1(Math.max(0, finalCommitted - completed));
    const commitmentRate =
      finalCommitted > 0 ? Math.round((completed / finalCommitted) * 100) : 0;
    return {
      sprintId: sp._id,
      sprintCode: sp.code,
      sprintName: sp.name,
      initialCommittedPoints: round1(initialCommitted),
      finalCommittedPoints: round1(finalCommitted),
      completedPoints: round1(completed),
      unfinishedPoints: unfinished,
      commitmentCompletionRate: commitmentRate,
    };
  });

  if (series.length === 0) {
    return {
      hasMeasuredVelocity: false,
      completedSprintsCount: 0,
      averageVelocity: null,
      recentVelocity: null,
      trend: 'insufficient_data',
      commitmentCompletionRate: null,
      provisionalPlannedCapacityPoints: sprintPlan?.suggestedSprintCapacityPoints || null,
      series: [],
    };
  }

  const totalCompleted = series.reduce((sum, s) => sum + s.completedPoints, 0);
  const totalCommitted = series.reduce((sum, s) => sum + s.finalCommittedPoints, 0);
  const averageVelocity = round1(totalCompleted / series.length);
  const recentVelocity = series[series.length - 1].completedPoints;

  let trend = 'stable';
  if (series.length >= 2) {
    const prev = series[series.length - 2].completedPoints;
    if (recentVelocity > prev + 0.5) trend = 'improving';
    else if (recentVelocity < prev - 0.5) trend = 'declining';
  } else {
    trend = 'insufficient_data';
  }

  return {
    hasMeasuredVelocity: true,
    completedSprintsCount: series.length,
    averageVelocity,
    recentVelocity,
    trend,
    commitmentCompletionRate:
      totalCommitted > 0 ? Math.round((totalCompleted / totalCommitted) * 100) : 0,
    provisionalPlannedCapacityPoints: sprintPlan?.suggestedSprintCapacityPoints || null,
    series,
  };
}

function buildRequirementCoverage({
  requirements = [],
  epics = [],
  stories = [],
  criteria = [],
  backlogItems = [],
  sprints = [],
  tasks = [],
}) {
  const epicLinkedReqIds = new Set();
  for (const e of epics) {
    for (const rId of e.relatedRequirementIds || []) epicLinkedReqIds.add(String(rId));
  }

  const storiesByReq = new Map();
  for (const s of stories) {
    for (const rId of s.relatedRequirementIds || []) {
      const key = String(rId);
      if (!storiesByReq.has(key)) storiesByReq.set(key, []);
      storiesByReq.get(key).push(s);
    }
  }

  const criteriaByStory = new Map();
  for (const c of criteria) {
    const key = String(c.userStoryId);
    if (!criteriaByStory.has(key)) criteriaByStory.set(key, []);
    criteriaByStory.get(key).push(c);
  }

  const backlogStoryIds = new Set(backlogItems.map((b) => String(b.userStoryId)));
  const sprintStoryIds = new Set(
    sprints.flatMap((sp) => (sp.assignedStories || []).map((a) => String(a.userStoryId)))
  );

  const tasksByStory = new Map();
  for (const t of tasks) {
    const key = String(t.userStoryId);
    if (!tasksByStory.has(key)) tasksByStory.set(key, []);
    tasksByStory.get(key).push(t);
  }

  const reqTotal = requirements.length;
  let coveredByEpics = 0;
  let coveredByStories = 0;
  let reqsWithCompletedImpl = 0;
  let reqsWithPassedAc = 0;
  const uncoveredRequirements = [];
  const missingLinks = [];

  for (const req of requirements) {
    const rId = String(req._id);
    const hasEpic = epicLinkedReqIds.has(rId);
    const linkedStories = storiesByReq.get(rId) || [];
    const hasStory = linkedStories.length > 0;
    if (hasEpic) coveredByEpics += 1;
    if (hasStory) coveredByStories += 1;

    if (!hasEpic && !hasStory) {
      uncoveredRequirements.push({ _id: req._id, code: req.code, title: req.title });
      missingLinks.push({
        type: 'uncovered_requirement',
        code: req.code,
        title: req.title,
        detail: 'No Epic or User Story traces back to this requirement.',
      });
    } else if (!hasStory) {
      missingLinks.push({
        type: 'missing_story',
        code: req.code,
        title: req.title,
        detail: 'Has Epic coverage but zero linked User Stories.',
      });
    }

    const reqTasks = linkedStories.flatMap((s) => tasksByStory.get(String(s._id)) || []);
    const hasCompletedTasks =
      reqTasks.length > 0 && reqTasks.every((t) => normalizeBoardColumn(t.executionStatus) === 'done');
    if (hasStory && hasCompletedTasks) reqsWithCompletedImpl += 1;

    const reqCriteria = linkedStories.flatMap((s) => criteriaByStory.get(String(s._id)) || []);
    const hasPassedAc =
      reqCriteria.length > 0 && reqCriteria.every((c) => c.verificationStatus === 'passed');
    if (hasPassedAc) reqsWithPassedAc += 1;
  }

  const storiesWithAc = stories.filter((s) => (criteriaByStory.get(String(s._id)) || []).length > 0).length;
  const storiesInBacklog = stories.filter((s) => backlogStoryIds.has(String(s._id))).length;
  const storiesInSprints = stories.filter((s) => sprintStoryIds.has(String(s._id))).length;

  const orphanedArtifacts = [];
  for (const s of stories) {
    if (!s.relatedRequirementIds || s.relatedRequirementIds.length === 0) {
      orphanedArtifacts.push({ kind: 'UserStory', code: s.code, title: s.title, issue: 'Missing Requirement link' });
    }
    if ((criteriaByStory.get(String(s._id)) || []).length === 0) {
      missingLinks.push({
        type: 'story_without_ac',
        code: s.code,
        title: s.title,
        detail: 'User story has zero Acceptance Criteria.',
      });
    }
  }

  const needsReviewArtifacts = [
    ...epics.filter((e) => e.needsReview).map((e) => ({ kind: 'Epic', code: e.code, reason: e.needsReviewReason })),
    ...stories.filter((s) => s.needsReview).map((s) => ({ kind: 'UserStory', code: s.code, reason: s.needsReviewReason })),
    ...backlogItems.filter((b) => b.needsReview).map((b) => ({ kind: 'BacklogItem', code: b.code, reason: b.needsReviewReason })),
  ];

  const planningCoveragePercent = reqTotal > 0 ? Math.round((coveredByStories / reqTotal) * 100) : 0;
  const implementationCoveragePercent =
    reqTotal > 0 ? Math.round((reqsWithCompletedImpl / reqTotal) * 100) : 0;
  const verificationCoveragePercent =
    reqTotal > 0 ? Math.round((reqsWithPassedAc / reqTotal) * 100) : 0;

  return {
    totalRequirements: reqTotal,
    coveredByEpics,
    coveredByStories,
    totalStories: stories.length,
    storiesWithAc,
    storiesInBacklog,
    storiesInSprints,
    reqsWithCompletedImpl,
    reqsWithPassedAc,
    planningCoveragePercent,
    implementationCoveragePercent,
    verificationCoveragePercent,
    uncoveredRequirementsCount: uncoveredRequirements.length,
    uncoveredRequirements,
    orphanedArtifactsCount: orphanedArtifacts.length,
    orphanedArtifacts,
    needsReviewCount: needsReviewArtifacts.length,
    needsReviewArtifacts,
    missingLinks,
  };
}

function evaluateProjectHealth({
  sprints = [],
  tasks = [],
  criteria = [],
  workload = {},
  openBlockersCount = 0,
  forecast = {},
  backlogItems = [],
}) {
  const now = new Date();
  const activeTasks = tasks.filter((t) => t.approvalStatus === 'approved');
  const blockedTasksCount = activeTasks.filter(
    (t) => t.isBlocked || t.executionStatus === 'blocked'
  ).length;
  const overdueTasksCount = activeTasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && normalizeBoardColumn(t.executionStatus) !== 'done'
  ).length;
  const failedAcCount = criteria.filter((c) => c.verificationStatus === 'failed').length;
  const overloadedMembers = (workload.members || []).filter(
    (m) => m.workloadStatus === 'overloaded'
  ).length;

  const taskStatusMap = new Map(activeTasks.map((t) => [String(t._id), t.executionStatus]));
  let unresolvedDepsCount = 0;
  for (const t of activeTasks) {
    if (normalizeBoardColumn(t.executionStatus) === 'in_progress' && t.dependencies?.length) {
      const hasIncomplete = t.dependencies.some(
        (d) => taskStatusMap.get(String(d.prerequisiteTaskId)) !== 'done'
      );
      if (hasIncomplete) unresolvedDepsCount += 1;
    }
  }

  const scopeGrowthPercent = sprints.reduce((acc, sp) => {
    const init = sp.initialCommittedPoints ?? sp.totalStoryPoints ?? 0;
    return acc + (sp.totalStoryPoints - init);
  }, 0);

  if (activeTasks.length === 0 && sprints.length === 0 && backlogItems.length === 0) {
    return {
      status: 'insufficient_data',
      label: 'Insufficient Data',
      score: null,
      reasons: [
        {
          indicator: 'Execution Readiness',
          state: 'insufficient_data',
          metric: '0 sprints / 0 tasks',
          detail: 'Start sprint execution or generate tasks to measure live project health.',
        },
      ],
    };
  }

  let penalty = 0;
  const reasons = [];

  if (blockedTasksCount > 0 || openBlockersCount > 0) {
    const p = Math.min(35, blockedTasksCount * 12);
    penalty += p;
    reasons.push({
      indicator: 'Blocked Tasks',
      state: blockedTasksCount >= 3 ? 'critical' : 'warning',
      metric: `${blockedTasksCount} task(s), ${openBlockersCount} open blocker(s)`,
      detail: 'Blocked work restricts sprint throughput and downstream dependencies.',
    });
  } else {
    reasons.push({
      indicator: 'Blocked Tasks',
      state: 'healthy',
      metric: '0 blocked',
      detail: 'No active task blockers flagged.',
    });
  }

  if (overdueTasksCount > 0) {
    const p = Math.min(25, overdueTasksCount * 10);
    penalty += p;
    reasons.push({
      indicator: 'Overdue Tasks',
      state: overdueTasksCount >= 3 ? 'critical' : 'warning',
      metric: `${overdueTasksCount} overdue task(s)`,
      detail: 'Tasks have passed their due dates without reaching Done.',
    });
  }

  if (failedAcCount > 0) {
    penalty += Math.min(25, failedAcCount * 12);
    reasons.push({
      indicator: 'QA & Acceptance Criteria',
      state: 'critical',
      metric: `${failedAcCount} failed AC(s)`,
      detail: 'Failed acceptance criteria prevent parent user story completion.',
    });
  }

  if (overloadedMembers > 0) {
    penalty += Math.min(20, overloadedMembers * 10);
    reasons.push({
      indicator: 'Team Workload Balance',
      state: 'warning',
      metric: `${overloadedMembers} overloaded member(s)`,
      detail: 'Assigned estimated hours exceed available sprint capacity.',
    });
  }

  if (forecast.scheduleVarianceDays && forecast.scheduleVarianceDays > 7) {
    penalty += 20;
    reasons.push({
      indicator: 'Schedule Variance',
      state: forecast.scheduleVarianceDays > 21 ? 'critical' : 'warning',
      metric: `+${forecast.scheduleVarianceDays} days behind baseline`,
      detail: 'Current velocity projects completion after the original estimated date.',
    });
  }

  if (unresolvedDepsCount > 0) {
    penalty += Math.min(15, unresolvedDepsCount * 8);
    reasons.push({
      indicator: 'Dependency Sequence',
      state: 'warning',
      metric: `${unresolvedDepsCount} active conflict(s)`,
      detail: 'In-progress tasks still have incomplete prerequisites.',
    });
  }

  const score = Math.max(0, 100 - penalty);
  let status = 'on_track';
  let label = 'On Track';
  if (score < 50 || failedAcCount >= 2 || blockedTasksCount >= 4) {
    status = 'critical';
    label = 'Critical';
  } else if (score < 80 || blockedTasksCount > 0 || overdueTasksCount > 0 || overloadedMembers > 0) {
    status = 'at_risk';
    label = 'At Risk';
  }

  return {
    status,
    label,
    score,
    metrics: {
      blockedTasksCount,
      overdueTasksCount,
      failedAcCount,
      overloadedMembers,
      unresolvedDepsCount,
      scopeDeltaPoints: round1(scopeGrowthPercent),
    },
    reasons,
  };
}

function buildDeliveryForecast({
  project,
  sprintPlan,
  plan,
  sprints = [],
  stories = [],
  backlogItems = [],
  velocity = {},
  openBlockersCount = 0,
}) {
  const deferredStoryIds = new Set(
    backlogItems
      .filter((b) => b.priority === 'wont' || b.mvpClassification === 'future_scope')
      .map((b) => String(b.userStoryId))
  );
  const committedStories = stories.filter((s) => !deferredStoryIds.has(String(s._id)));
  const totalCommittedPoints = round1(
    committedStories.reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const completedPoints = round1(
    committedStories
      .filter((s) => s.executionStatus === 'completed')
      .reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const remainingStoryPoints = round1(Math.max(0, totalCommittedPoints - completedPoints));

  const sprintDurationDays =
    Number(sprintPlan?.sprintDurationDays) || (Number(sprintPlan?.sprintDurationWeeks) || 2) * 7;

  const projectStartDate =
    sprintPlan?.projectStartDate ||
    sprints.find((s) => s.actualStartDate)?.actualStartDate ||
    sprints.find((s) => s.plannedStartDate)?.plannedStartDate ||
    null;

  let originalEstimatedCompletionDate = null;
  const plannedDurationDays =
    (Number(sprintPlan?.totalSprints) ? Number(sprintPlan.totalSprints) * sprintDurationDays : null) ||
    parseDurationToDays(sprintPlan?.estimatedProjectDuration || plan?.timeline?.estimatedDuration);

  if (projectStartDate && plannedDurationDays) {
    originalEstimatedCompletionDate = new Date(
      new Date(projectStartDate).getTime() + plannedDurationDays * 24 * 60 * 60 * 1000
    )
      .toISOString()
      .slice(0, 10);
  }

  const effectiveRate =
    velocity.hasMeasuredVelocity && velocity.averageVelocity > 0
      ? velocity.averageVelocity
      : Number(sprintPlan?.suggestedSprintCapacityPoints) || 20;

  const isProvisional = !(velocity.hasMeasuredVelocity && velocity.averageVelocity > 0);
  const estimatedRemainingSprints =
    remainingStoryPoints > 0 ? Math.ceil(remainingStoryPoints / Math.max(1, effectiveRate)) : 0;

  let currentForecastCompletionDate = null;
  let scheduleVarianceDays = null;

  if (projectStartDate) {
    const baseAnchor = new Date();
    const forecastMs = baseAnchor.getTime() + estimatedRemainingSprints * sprintDurationDays * 24 * 60 * 60 * 1000;
    currentForecastCompletionDate = new Date(forecastMs).toISOString().slice(0, 10);
    if (originalEstimatedCompletionDate) {
      scheduleVarianceDays = Math.round(
        (new Date(currentForecastCompletionDate).getTime() -
          new Date(originalEstimatedCompletionDate).getTime()) /
          (1000 * 60 * 60 * 24)
      );
    }
  }

  const assumptions = [
    isProvisional
      ? `Provisional forecast based on planned capacity (${effectiveRate} pts/sprint) because no completed sprint velocity exists yet.`
      : `Baseline calculated using measured average completed sprint velocity (${effectiveRate} pts/sprint).`,
    `Sprint length assumed at ${sprintDurationDays} days.`,
    openBlockersCount > 0
      ? `${openBlockersCount} unresolved blocker(s) may delay sprint completion if left open.`
      : 'Assumes no severe blocker escalations.',
  ];

  return {
    remainingStoryPoints,
    totalCommittedPoints,
    completedPoints,
    measuredAverageVelocity: velocity.averageVelocity,
    provisionalPointsPerSprint: Number(sprintPlan?.suggestedSprintCapacityPoints) || 20,
    estimatedRemainingSprints,
    remainingPlannedSprints: sprints.filter(
      (s) => s.executionStatus === 'planned' || s.executionStatus === 'active'
    ).length,
    sprintDurationDays,
    projectStartDate: projectStartDate ? new Date(projectStartDate).toISOString().slice(0, 10) : null,
    originalEstimatedCompletionDate,
    currentForecastCompletionDate,
    scheduleVarianceDays,
    isProvisional,
    isGuaranteedDeadline: false,
    assumptions,
    projectTimezone: project.settings?.timezone || 'UTC',
  };
}

async function getProjectDashboardAnalytics(project, actorMember, query = {}) {
  const projectId = project._id;
  const tz = project.settings?.timezone || 'UTC';

  const [
    plan,
    teamRec,
    requirements,
    epics,
    stories,
    criteria,
    backlogItems,
    sprintPlan,
    teamCapacity,
    sprints,
    tasks,
    openBlockers,
    risks,
    members,
    snapshots,
    analyses,
  ] = await Promise.all([
    ProjectPlan.findOne({ projectId }).select('timeline.estimatedDuration approvalStatus').lean(),
    TeamRecommendation.findOne({ projectId }).select('recommendedTeamSize roles').lean(),
    Requirement.find({ projectId, status: { $ne: 'rejected' } })
      .select('_id code title approvalStatus status')
      .lean(),
    Epic.find({ projectId })
      .select('_id code title relatedRequirementIds approvalStatus needsReview needsReviewReason')
      .lean(),
    UserStory.find({ projectId })
      .select(
        '_id epicId relatedRequirementIds code title suggestedPriority estimatedStoryPoints approvalStatus executionStatus completedAt needsReview needsReviewReason'
      )
      .lean(),
    AcceptanceCriteria.find({ projectId })
      .select('_id userStoryId code approvalStatus verificationStatus')
      .lean(),
    BacklogItem.find({ projectId, approvalStatus: { $ne: 'rejected' } })
      .select('_id userStoryId code priority estimatedStoryPoints mvpClassification approvalStatus needsReview needsReviewReason')
      .lean(),
    SprintPlan.findOne({ projectId })
      .select(
        'totalSprints sprintDurationWeeks sprintDurationDays estimatedProjectDuration suggestedSprintCapacityPoints projectStartDate approvalStatus'
      )
      .lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId })
      .populate('assigneeId', 'name email avatarUrl')
      .populate('userStoryId', 'code title epicId executionStatus')
      .populate('sprintId', 'code name sprintNumber')
      .lean(),
    TaskBlocker.find({ projectId, status: 'open' }).lean(),
    ProjectRisk.find({ projectId }).lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email avatarUrl').lean(),
    AnalyticsSnapshot.find({ projectId }).sort({ snapshotDate: 1 }).lean(),
    ProjectAnalysis.find({ projectId }).sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  const filters = buildFilterWindow(project, sprints, query);
  const storyMap = new Map(stories.map((s) => [String(s._id), s]));
  const backlogByStory = new Map(backlogItems.map((b) => [String(b.userStoryId), b]));

  // Filtered tasks respect global dashboard filters consistently
  const approvedTasks = tasks.filter((t) => t.approvalStatus === 'approved');
  const filteredTasks = approvedTasks.filter((t) => {
    const tSprintId = t.sprintId ? String(t.sprintId._id || t.sprintId) : '';
    if (filters.sprintId && tSprintId !== filters.sprintId) return false;
    if (filters.epicId && String(t.epicId || '') !== filters.epicId) return false;
    if (filters.assigneeId) {
      if (filters.assigneeId === 'unassigned' && t.assigneeId) return false;
      if (
        filters.assigneeId !== 'unassigned' &&
        String(t.assigneeId?._id || t.assigneeId || '') !== filters.assigneeId
      ) {
        return false;
      }
    }
    if (filters.category && t.category !== filters.category) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.mvpScope) {
      const bl = backlogByStory.get(String(t.userStoryId?._id || t.userStoryId));
      if (!bl || bl.mvpClassification !== filters.mvpScope) return false;
    }
    if (filters.startDate || filters.endDate) {
      const refDate = new Date(t.updatedAt || t.createdAt);
      if (filters.startDate && refDate < filters.startDate) return false;
      if (filters.endDate && refDate > filters.endDate) return false;
    }
    return true;
  });

  // Lifetime vs Filtered Progress Calculations (Section 4)
  const deferredStoryIds = new Set(
    backlogItems
      .filter((b) => b.priority === 'wont' || b.mvpClassification === 'future_scope')
      .map((b) => String(b.userStoryId))
  );
  const approvedStories = stories.filter((s) => s.approvalStatus === 'approved');
  const committedStories = approvedStories.filter((s) => !deferredStoryIds.has(String(s._id)));

  const scopedStories = filters.sprintId
    ? committedStories.filter((s) => {
        const sp = sprints.find((item) => String(item._id) === filters.sprintId);
        return sp && (sp.assignedStories || []).some((a) => String(a.userStoryId) === String(s._id));
      })
    : filters.epicId
      ? committedStories.filter((s) => String(s.epicId) === filters.epicId)
      : committedStories;

  const totalTasksCount = filteredTasks.length;
  const completedTasksCount = filteredTasks.filter(
    (t) => normalizeBoardColumn(t.executionStatus) === 'done'
  ).length;
  const taskCompletionPercent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  const totalStoriesCount = scopedStories.length;
  const completedStoriesCount = scopedStories.filter((s) => s.executionStatus === 'completed').length;
  const storyCompletionPercent =
    totalStoriesCount > 0 ? Math.round((completedStoriesCount / totalStoriesCount) * 100) : 0;

  const totalCommittedPoints = round1(
    scopedStories.reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const completedStoryPoints = round1(
    scopedStories
      .filter((s) => s.executionStatus === 'completed')
      .reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const storyPointCompletionPercent =
    totalCommittedPoints > 0 ? Math.round((completedStoryPoints / totalCommittedPoints) * 100) : 0;

  const scopedStoryIds = new Set(scopedStories.map((s) => String(s._id)));
  const applicableAc = criteria.filter(
    (c) =>
      c.approvalStatus === 'approved' &&
      (scopedStoryIds.size === 0 || scopedStoryIds.has(String(c.userStoryId)))
  );
  const passedAcCount = applicableAc.filter((c) => c.verificationStatus === 'passed').length;
  const acVerificationPercent =
    applicableAc.length > 0 ? Math.round((passedAcCount / applicableAc.length) * 100) : 0;

  const completedSprintsCount = sprints.filter((s) => s.executionStatus === 'completed').length;
  const totalPlannedSprintsCount = sprints.length;
  const sprintCompletionPercent =
    totalPlannedSprintsCount > 0
      ? Math.round((completedSprintsCount / totalPlannedSprintsCount) * 100)
      : 0;

  const primaryProgressMethod =
    totalCommittedPoints > 0 ? 'Story Point Completion' : 'Task Completion (No Story Points)';
  const overallExecutionProgress =
    totalCommittedPoints > 0 ? storyPointCompletionPercent : taskCompletionPercent;

  // Task Distributions
  const now = new Date();
  const statusMap = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    in_review: 0,
    testing: 0,
    blocked: 0,
    done: 0,
  };
  const priorityMap = { critical: 0, high: 0, medium: 0, low: 0 };
  const categoryMap = new Map();
  const sprintMap = new Map();
  const roleMap = new Map();
  let blockedTasks = 0;
  let overdueTasks = 0;

  for (const t of filteredTasks) {
    const col = normalizeBoardColumn(t.executionStatus);
    statusMap[col] = (statusMap[col] || 0) + 1;
    if (priorityMap[t.priority] !== undefined) priorityMap[t.priority] += 1;
    categoryMap.set(t.category, (categoryMap.get(t.category) || 0) + 1);
    const spLabel = t.sprintId?.code || 'Backlog / Unscheduled';
    sprintMap.set(spLabel, (sprintMap.get(spLabel) || 0) + 1);
    const rLabel = t.recommendedTeamRole || 'General';
    roleMap.set(rLabel, (roleMap.get(rLabel) || 0) + 1);
    if (t.isBlocked || t.executionStatus === 'blocked') blockedTasks += 1;
    if (t.dueDate && new Date(t.dueDate) < now && col !== 'done') overdueTasks += 1;
  }

  // Team Workload Analytics (privacy-aware for Stakeholder)
  const capByMember = new Map(
    (teamCapacity?.memberCapacities || []).map((mc) => [
      String(mc.userId),
      Number(mc.availableHoursPerSprint) || 0,
    ])
  );
  const defaultMemberCap =
    members.length > 0 && teamCapacity?.totalAvailableDevHoursPerSprint
      ? round1(teamCapacity.totalAvailableDevHoursPerSprint / members.length)
      : 0;

  const isStakeholder = actorMember?.role === 'stakeholder';
  const rawMemberWorkloads = members
    .filter((m) => m.userId)
    .map((m) => {
      const uid = String(m.userId._id);
      const assigned = filteredTasks.filter((t) => String(t.assigneeId?._id || t.assigneeId || '') === uid);
      const done = assigned.filter((t) => normalizeBoardColumn(t.executionStatus) === 'done');
      const blocked = assigned.filter((t) => t.isBlocked || t.executionStatus === 'blocked');
      const estHrs = round1(assigned.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0));
      const actHrs = round1(assigned.reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0));
      const capHrs = capByMember.get(uid) ?? defaultMemberCap;
      const utilPct = capHrs > 0 ? Math.round((estHrs / capHrs) * 100) : null;
      let status = 'unconfigured';
      if (capHrs > 0) {
        if (utilPct > 100) status = 'overloaded';
        else if (utilPct < 50) status = 'underutilized';
        else status = 'balanced';
      }
      return {
        userId: uid,
        name: m.userId.name,
        email: isStakeholder ? undefined : m.userId.email,
        role: m.role,
        assignedTasks: assigned.length,
        completedTasks: done.length,
        pendingTasks: Math.max(0, assigned.length - done.length),
        blockedTasks: blocked.length,
        estimatedHours: estHrs,
        actualHours: actHrs,
        availableCapacityHours: capHrs,
        remainingCapacityHours: capHrs > 0 ? round1(Math.max(0, capHrs - estHrs)) : 0,
        utilizationPercent: utilPct,
        workloadStatus: status,
      };
    });

  const roleEffortTotals = [];
  for (const [roleName, count] of roleMap.entries()) {
    const rTasks = filteredTasks.filter((t) => (t.recommendedTeamRole || 'General') === roleName);
    roleEffortTotals.push({
      roleName,
      totalTasks: count,
      estimatedHours: round1(rTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0)),
      actualHours: round1(rTasks.reduce((s, t) => s + (Number(t.actualHours) || 0), 0)),
    });
  }

  const workloadSection = {
    privacyRedactedForStakeholder: isStakeholder,
    members: isStakeholder ? [] : rawMemberWorkloads,
    recommendedRoles: teamRec?.roles || [],
    roleEffortDistribution: roleEffortTotals,
    unassignedTasksCount: filteredTasks.filter((t) => !t.assigneeId).length,
    overloadedMembersCount: rawMemberWorkloads.filter((m) => m.workloadStatus === 'overloaded').length,
    underutilizedMembersCount: rawMemberWorkloads.filter((m) => m.workloadStatus === 'underutilized').length,
  };

  // Requirement Coverage & Velocity & Forecast & Health
  const requirementCoverage = buildRequirementCoverage({
    requirements,
    epics,
    stories,
    criteria,
    backlogItems,
    sprints,
    tasks: approvedTasks,
  });

  const velocity = buildVelocityAnalytics(sprints, sprintPlan);
  const forecast = buildDeliveryForecast({
    project,
    sprintPlan,
    plan,
    sprints,
    stories: approvedStories,
    backlogItems,
    velocity,
    openBlockersCount: openBlockers.length,
  });

  const health = evaluateProjectHealth({
    sprints,
    tasks: approvedTasks,
    criteria: criteria.filter((c) => c.approvalStatus === 'approved'),
    workload: { members: rawMemberWorkloads },
    openBlockersCount: openBlockers.length,
    forecast,
    backlogItems,
  });

  const burndownSprint =
    sprints.find((s) => String(s._id) === filters.sprintId) ||
    sprints.find((s) => s.executionStatus === 'active') ||
    sprints.filter((s) => s.executionStatus === 'completed').pop() ||
    sprints[0] ||
    null;

  const burndown = buildBurndownSeries(burndownSprint, approvedStories, snapshots, tz);
  const burnup = buildBurnupSeries({
    stories: approvedStories,
    backlogItems,
    sprints,
    snapshots,
    timezone: tz,
  });

  const cfdSnapshots = (
    filters.sprintId
      ? snapshots.filter((sn) => String(sn.sprintId || '') === filters.sprintId)
      : snapshots.filter((sn) => !sn.sprintId)
  ).sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

  const cumulativeFlow = {
    hasHistoricalSnapshots: cfdSnapshots.length > 0,
    wipCount: statusMap.in_progress + statusMap.in_review + statusMap.testing,
    bottleneckColumn: Object.entries({
      in_progress: statusMap.in_progress,
      in_review: statusMap.in_review,
      testing: statusMap.testing,
    }).sort((a, b) => b[1] - a[1])[0]?.[0] || null,
    series:
      cfdSnapshots.length > 0
        ? cfdSnapshots.map((sn) => ({
            date: sn.snapshotDate,
            todo: sn.taskCounts?.todo || 0,
            in_progress: sn.taskCounts?.in_progress || 0,
            in_review: sn.taskCounts?.in_review || 0,
            testing: sn.taskCounts?.testing || 0,
            done: sn.taskCounts?.done || 0,
          }))
        : totalTasksCount > 0
          ? [
              {
                date: formatDateInTimezone(new Date(), tz),
                todo: statusMap.todo,
                in_progress: statusMap.in_progress,
                in_review: statusMap.in_review,
                testing: statusMap.testing,
                done: statusMap.done,
              },
            ]
          : [],
  };

  // Summary KPIs
  const completedEpicsCount = epics.filter((e) => {
    const epicStories = stories.filter((s) => String(s.epicId) === String(e._id));
    return epicStories.length > 0 && epicStories.every((s) => s.executionStatus === 'completed');
  }).length;
  const approvedReqsCount = requirements.filter(
    (r) => r.approvalStatus === 'approved' || r.status === 'approved'
  ).length;
  const activeSprint = sprints.find((s) => s.executionStatus === 'active') || null;
  const requirementEngineeringComplete =
    approvedReqsCount > 0 &&
    epics.some((e) => e.approvalStatus === 'approved') &&
    approvedStories.length > 0 &&
    criteria.some((c) => c.approvalStatus === 'approved');

  const summary = {
    projectName: project.name,
    projectKey: project.key,
    projectStatus: project.status,
    projectHealth: health.status,
    projectHealthLabel: health.label,
    overallExecutionProgress,
    primaryProgressMethod,
    requirementEngineeringComplete,
    estimatedProjectDuration:
      sprintPlan?.estimatedProjectDuration || plan?.timeline?.estimatedDuration || 'Not estimated yet',
    projectStartDate: forecast.projectStartDate,
    estimatedCompletionDate:
      forecast.currentForecastCompletionDate || forecast.originalEstimatedCompletionDate || null,
    totalRequirements: requirements.length,
    approvedRequirements: approvedReqsCount,
    totalEpics: epics.length,
    completedEpics: completedEpicsCount,
    totalUserStories: totalStoriesCount,
    completedUserStories: completedStoriesCount,
    totalAcceptanceCriteria: applicableAc.length,
    passedAcceptanceCriteria: passedAcCount,
    totalBacklogItems: backlogItems.length,
    totalSprints: totalPlannedSprintsCount,
    completedSprints: completedSprintsCount,
    activeSprint: activeSprint ? { _id: activeSprint._id, code: activeSprint.code, name: activeSprint.name } : null,
    totalTasks: totalTasksCount,
    completedTasks: completedTasksCount,
    blockedTasks,
    overdueTasks,
    actualTeamSize: members.length,
    recommendedTeamSize: teamRec?.recommendedTeamSize || 0,
    openRisksCount: risks.filter((r) => !['resolved', 'accepted'].includes(r.status)).length,
  };

  const progress = {
    primaryProgressMethod,
    tasks: { completed: completedTasksCount, total: totalTasksCount, percent: taskCompletionPercent },
    stories: { completed: completedStoriesCount, total: totalStoriesCount, percent: storyCompletionPercent },
    storyPoints: {
      completed: completedStoryPoints,
      total: totalCommittedPoints,
      percent: storyPointCompletionPercent,
    },
    sprints: {
      completed: completedSprintsCount,
      total: totalPlannedSprintsCount,
      percent: sprintCompletionPercent,
    },
    acceptanceCriteria: {
      passed: passedAcCount,
      total: applicableAc.length,
      percent: acVerificationPercent,
    },
  };

  return {
    filters,
    filterOptions: {
      sprints: sprints.map((s) => ({
        _id: s._id,
        code: s.code,
        name: s.name,
        executionStatus: s.executionStatus,
      })),
      epics: epics.map((e) => ({ _id: e._id, code: e.code, title: e.title })),
      members: isStakeholder
        ? []
        : members
            .filter((m) => m.userId)
            .map((m) => ({ userId: m.userId._id, name: m.userId.name, role: m.role })),
    },
    summary,
    progress,
    burndown,
    burnup,
    velocity,
    cumulativeFlow,
    distributions: {
      byStatus: Object.entries(statusMap).map(([key, count]) => ({ key, count })),
      byPriority: Object.entries(priorityMap).map(([key, count]) => ({ key, count })),
      byCategory: Array.from(categoryMap.entries()).map(([key, count]) => ({ key, count })),
      bySprint: Array.from(sprintMap.entries()).map(([key, count]) => ({ key, count })),
      byRole: Array.from(roleMap.entries()).map(([key, count]) => ({ key, count })),
      blockedAndOverdue: [
        { key: 'blocked', label: 'Blocked', count: blockedTasks },
        { key: 'overdue', label: 'Overdue', count: overdueTasks },
        { key: 'healthy', label: 'On Track', count: Math.max(0, totalTasksCount - blockedTasks - overdueTasks) },
      ],
    },
    filteredTasks: isStakeholder ? [] : filteredTasks.slice(0, 100),
    teamWorkload: workloadSection,
    requirementCoverage,
    health,
    forecast,
    latestAnalysis: analyses[0] || null,
    analysisHistory: analyses,
    snapshotCount: snapshots.length,
    storyMapSize: storyMap.size,
  };
}

module.exports = {
  formatDateInTimezone,
  captureAnalyticsSnapshot,
  getProjectDashboardAnalytics,
  buildBurndownSeries,
  buildBurnupSeries,
  buildVelocityAnalytics,
  buildRequirementCoverage,
  evaluateProjectHealth,
  buildDeliveryForecast,
};
