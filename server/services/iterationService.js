const Project = require('../models/Project');
const { Sprint } = require('../models/Sprint');
const { BacklogItem } = require('../models/BacklogItem');
const { UserStory } = require('../models/UserStory');
const { StakeholderFeedback } = require('../models/StakeholderFeedback');
const { ChangeRequest } = require('../models/ChangeRequest');
const { TeamCapacity } = require('../models/TeamCapacity');
const { SprintPlan } = require('../models/SprintPlan');
const AppError = require('../utils/AppError');

async function getNextSprintSummary(projectId) {
  const [sprints, backlogItems, feedback, changeRequests, teamCapacity, stories] = await Promise.all([
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .populate('assignedStories.userStoryId', 'code title executionStatus estimatedStoryPoints approvalStatus')
      .sort({ sprintNumber: 1 })
      .lean(),
    BacklogItem.find({ projectId })
      .populate('userStoryId', 'code title executionStatus approvalStatus')
      .populate('epicId', 'code title')
      .sort({ implementationOrder: 1 })
      .lean(),
    StakeholderFeedback.find({ projectId }).sort({ createdAt: -1 }).lean(),
    ChangeRequest.find({ projectId }).sort({ createdAt: -1 }).lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' }).select('code title executionStatus estimatedStoryPoints').lean(),
  ]);

  const completedSprints = sprints.filter((s) => s.executionStatus === 'completed');
  const activeSprints = sprints.filter((s) => s.executionStatus === 'active');
  const plannedSprints = sprints.filter((s) => s.executionStatus === 'planned');
  const previousSprint =
    completedSprints[completedSprints.length - 1] ||
    activeSprints[activeSprints.length - 1] ||
    null;

  const maxSprintNumber = sprints.length > 0 ? Math.max(...sprints.map((s) => s.sprintNumber || 0)) : 0;
  const nextSprintNumber = maxSprintNumber + 1;

  const incompleteStories = [];
  const seenIncomplete = new Set();
  for (const sp of [...completedSprints, ...activeSprints]) {
    for (const a of sp.assignedStories || []) {
      const st = a.userStoryId;
      if (st && st.executionStatus !== 'completed' && !seenIncomplete.has(String(st._id))) {
        seenIncomplete.add(String(st._id));
        incompleteStories.push({
          ...st,
          fromSprintCode: sp.code,
          storyPoints: a.storyPoints || st.estimatedStoryPoints || 0,
        });
      }
    }
  }

  const assignedToPlannedIds = new Set(
    plannedSprints.flatMap((s) => (s.assignedStories || []).map((a) => String(a.userStoryId?._id || a.userStoryId)))
  );
  const completedStoryIds = new Set(
    stories.filter((s) => s.executionStatus === 'completed').map((s) => String(s._id))
  );

  const eligibleBacklogItems = backlogItems.filter((b) => {
    const sId = String(b.userStoryId?._id || b.userStoryId);
    return (
      b.approvalStatus === 'approved' &&
      b.priority !== 'wont' &&
      !completedStoryIds.has(sId) &&
      !assignedToPlannedIds.has(sId)
    );
  });

  const acceptedFeedback = feedback.filter((f) => ['accepted', 'under_review'].includes(f.status));
  const approvedChanges = changeRequests.filter((c) => c.status === 'approved');

  return {
    previousSprint,
    historicalSprints: completedSprints,
    plannedSprints,
    incompleteStories,
    eligibleBacklogItems,
    allBacklogItems: backlogItems,
    acceptedFeedback,
    approvedChanges,
    teamCapacity,
    nextSprintNumber,
    readiness: {
      hasPreviousSprint: Boolean(previousSprint),
      carryoverCount: incompleteStories.length,
      eligibleBacklogCount: eligibleBacklogItems.length,
      acceptedFeedbackCount: acceptedFeedback.length,
      approvedChangesCount: approvedChanges.length,
    },
  };
}

async function startNextSprintIteration(
  projectId,
  userId,
  {
    sprintName = '',
    sprintGoal = '',
    durationWeeks = 2,
    estimatedCapacityPoints = 20,
    carryForwardStoryIds = [],
    additionalStoryIds = [],
    backlogUpdates = [],
    targetPlannedSprintId = null,
  } = {}
) {
  const [project, existingSprints, teamCapacity] = await Promise.all([
    Project.findById(projectId),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } }).sort({ sprintNumber: 1 }),
    TeamCapacity.findOne({ projectId }).lean(),
  ]);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  // Apply explicit backlog updates (priority / points / mvp) if provided
  for (const upd of backlogUpdates || []) {
    if (!upd.backlogItemId) continue;
    const setFields = { updatedBy: userId };
    if (upd.priority) setFields.priority = upd.priority;
    if (upd.estimatedStoryPoints) setFields.estimatedStoryPoints = upd.estimatedStoryPoints;
    if (upd.mvpClassification) setFields.mvpClassification = upd.mvpClassification;
    await BacklogItem.findOneAndUpdate({ _id: upd.backlogItemId, projectId }, { $set: setFields });
  }

  const selectedStoryIds = Array.from(
    new Set([...(carryForwardStoryIds || []), ...(additionalStoryIds || [])].map(String))
  );

  const backlogForSelected = selectedStoryIds.length
    ? await BacklogItem.find({
        projectId,
        userStoryId: { $in: selectedStoryIds },
        approvalStatus: 'approved',
      }).lean()
    : [];
  const backlogByStoryId = new Map(backlogForSelected.map((b) => [String(b.userStoryId), b]));

  const storyAssignments = selectedStoryIds
    .map((sId) => {
      const bl = backlogByStoryId.get(sId);
      if (!bl) return null;
      return {
        userStoryId: bl.userStoryId,
        backlogItemId: bl._id,
        storyPoints: bl.estimatedStoryPoints || 0,
        assignmentRationale: (carryForwardStoryIds || []).map(String).includes(sId)
          ? 'Carried forward from previous sprint iteration.'
          : 'Selected during Stage 14 Next Sprint preparation.',
      };
    })
    .filter(Boolean);

  const totalStoryPoints = storyAssignments.reduce((sum, a) => sum + (a.storyPoints || 0), 0);
  let targetSprint = null;

  if (targetPlannedSprintId) {
    targetSprint = existingSprints.find(
      (s) => String(s._id) === String(targetPlannedSprintId) && s.executionStatus === 'planned'
    );
    if (!targetSprint) {
      throw new AppError('Selected planned sprint was not found.', 404, 'SPRINT_NOT_FOUND');
    }
    const existingIds = new Set((targetSprint.assignedStories || []).map((a) => String(a.userStoryId)));
    for (const assignment of storyAssignments) {
      if (!existingIds.has(String(assignment.userStoryId))) {
        targetSprint.assignedStories.push(assignment);
      }
    }
    if (sprintName) targetSprint.name = sprintName;
    if (sprintGoal) targetSprint.goal = sprintGoal;
    targetSprint.totalStoryPoints = targetSprint.assignedStories.reduce(
      (sum, a) => sum + (a.storyPoints || 0),
      0
    );
    targetSprint.updatedBy = userId;
    await targetSprint.save();
  } else {
    const maxNum = existingSprints.length > 0 ? Math.max(...existingSprints.map((s) => s.sprintNumber || 0)) : 0;
    const nextNum = maxNum + 1;

    project.counters.sprint = Math.max((project.counters.sprint || 0) + 1, nextNum);
    const code = `${project.key}-SPR-${project.counters.sprint}`;
    targetSprint = await Sprint.create({
      projectId,
      sprintNumber: nextNum,
      code,
      name: sprintName || `Sprint ${nextNum}`,
      goal: sprintGoal || `Deliver carried-forward items and prioritized backlog scope for Sprint ${nextNum}.`,
      durationWeeks: durationWeeks || 2,
      durationDays: (durationWeeks || 2) * 7,
      relativeWindow: `Iteration ${nextNum}`,
      assignedStories: storyAssignments,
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
  }

  const now = new Date();
  if (!project.workflowMeta) project.workflowMeta = {};
  project.workflowMeta.nextSprintPreparedAt = now;
  project.workflowMeta.currentIterationNumber = targetSprint.sprintNumber;
  project.workflowMeta.sprintPlanningUpdatedAt = now;
  await project.save();

  await SprintPlan.findOneAndUpdate(
    { projectId },
    { $set: { approvalStatus: 'pending_review' } }
  );

  return {
    nextSprint: targetSprint.toJSON(),
    redirectStage: 'sprint-planning',
  };
}

module.exports = {
  getNextSprintSummary,
  startNextSprintIteration,
};
