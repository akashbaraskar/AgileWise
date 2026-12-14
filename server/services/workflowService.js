const { ProjectPlan } = require('../models/ProjectPlan');
const { TeamRecommendation } = require('../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { ProductBacklog } = require('../models/ProductBacklog');
const { SprintPlan } = require('../models/SprintPlan');
const { TeamCapacity } = require('../models/TeamCapacity');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskBlocker } = require('../models/TaskBlocker');
const { SprintReview } = require('../models/SprintReview');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { StakeholderFeedback } = require('../models/StakeholderFeedback');
const { ChangeRequest } = require('../models/ChangeRequest');
const ProjectMember = require('../models/ProjectMember');
const { computeWorkloadSummary } = require('../utils/capacityAndWorkload');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const { WORKFLOW_STAGES } = require('../config/workflowStages');

function computeArtifactStageStatus({ total, approved, pending, needsReview, hasUpstreamPrerequisite }) {
  if (!hasUpstreamPrerequisite && total === 0) {
    return { status: 'not_started', label: 'Not Started' };
  }
  if (total === 0) {
    return { status: 'not_started', label: 'Not Started' };
  }
  if (needsReview > 0) {
    return { status: 'pending_review', label: 'Pending Review' };
  }
  if (approved === total && approved > 0) {
    return { status: 'completed', label: 'Completed' };
  }
  if (approved > 0 && pending > 0) {
    return { status: 'approved', label: 'Approved' };
  }
  if (pending > 0) {
    return { status: 'pending_review', label: 'Pending Review' };
  }
  return { status: 'generated', label: 'Generated' };
}

function isRequirementApproved(req) {
  return req.approvalStatus === 'approved' || req.status === 'approved';
}

async function getWorkflowProgress(project) {
  const projectId = project._id;

  const [
    plan,
    team,
    technology,
    requirements,
    epics,
    stories,
    criteria,
    backlogItems,
    productBacklog,
    sprintPlan,
    sprints,
    tasks,
    testCases,
    bugs,
    sprintReviews,
    feedbackItems,
    changeRequests,
  ] = await Promise.all([
    ProjectPlan.findOne({ projectId }).lean(),
    TeamRecommendation.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    Requirement.find({ projectId }).select('_id status approvalStatus needsReview').lean(),
    Epic.find({ projectId }).select('_id approvalStatus needsReview').lean(),
    UserStory.find({ projectId }).select('_id approvalStatus needsReview').lean(),
    AcceptanceCriteria.find({ projectId }).select('_id approvalStatus needsReview').lean(),
    BacklogItem.find({ projectId })
      .select('_id approvalStatus needsReview estimatedStoryPoints priority mvpClassification')
      .lean(),
    ProductBacklog.findOne({ projectId }).lean(),
    SprintPlan.findOne({ projectId }).lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .select('_id name sprintNumber approvalStatus executionStatus needsReview plannedStoryIds completedAt')
      .lean(),
    Task.find({ projectId })
      .select('_id approvalStatus executionStatus needsReview estimatedHours')
      .lean(),
    TestCase.find({ projectId }).select('_id executionStatus').lean(),
    Bug.find({ projectId }).select('_id severity status').lean(),
    SprintReview.find({ projectId }).select('_id sprintId approvalStatus goalAssessment').lean(),
    StakeholderFeedback.find({ projectId }).select('_id status priority convertedChangeRequestId').lean(),
    ChangeRequest.find({ projectId }).select('_id status impactAnalyzedAt').lean(),
  ]);

  const activeRequirements = requirements.filter(
    (r) => r.status !== 'rejected' && r.approvalStatus !== 'rejected'
  );
  const reqApproved = requirements.filter(isRequirementApproved).length;
  const reqPending = activeRequirements.filter((r) => !isRequirementApproved(r)).length;
  const reqNeedsReview = requirements.filter((r) => r.needsReview).length;

  const epicApproved = epics.filter((e) => e.approvalStatus === 'approved').length;
  const epicPending = epics.filter((e) => e.approvalStatus === 'pending_review').length;
  const epicNeedsReview = epics.filter((e) => e.needsReview).length;

  const storyApproved = stories.filter((s) => s.approvalStatus === 'approved').length;
  const storyPending = stories.filter((s) => s.approvalStatus === 'pending_review').length;
  const storyNeedsReview = stories.filter((s) => s.needsReview).length;

  const criteriaApproved = criteria.filter((c) => c.approvalStatus === 'approved').length;
  const criteriaPending = criteria.filter((c) => c.approvalStatus === 'pending_review').length;
  const criteriaNeedsReview = criteria.filter((c) => c.needsReview).length;

  const activeBacklogItems = backlogItems.filter((b) => b.approvalStatus !== 'rejected');
  const backlogApproved = backlogItems.filter((b) => b.approvalStatus === 'approved').length;
  const backlogPending = backlogItems.filter((b) => b.approvalStatus === 'pending_review').length;
  const backlogNeedsReview = backlogItems.filter((b) => b.needsReview).length;
  const totalEstimatedStoryPoints = activeBacklogItems.reduce(
    (sum, b) => sum + (Number(b.estimatedStoryPoints) || 0),
    0
  );
  const mvpBacklogItems = activeBacklogItems.filter((b) => b.mvpClassification === 'mvp').length;
  const mustHaveBacklogItems = activeBacklogItems.filter((b) => b.priority === 'must').length;

  const hasProjectInfo = Boolean(project?.name && project?.description);
  const hasPlan = Boolean(plan);
  const planApproved = plan?.approvalStatus === 'approved';
  const hasLegacyVision = Boolean(project?.vision?.productVision);
  const requirementsUnlocked = planApproved || (!hasPlan && hasLegacyVision);

  const hasApprovedRequirements = reqApproved > 0;
  const hasApprovedEpics = epicApproved > 0;
  const hasApprovedStories = storyApproved > 0;
  const hasApprovedCriteria = criteriaApproved > 0;
  const backlogUnlocked = hasApprovedStories && hasApprovedCriteria;
  const backlogCompleted = Boolean(productBacklog?.sprintPlanningReady);

  const sprintApproved = sprints.filter((s) => s.approvalStatus === 'approved').length;
  const sprintPending = sprints.filter((s) => s.approvalStatus === 'pending_review').length;
  const sprintNeedsReview = sprints.filter((s) => s.needsReview).length;
  const activeTasks = tasks.filter((t) => t.approvalStatus !== 'rejected');
  const taskApproved = activeTasks.filter((t) => t.approvalStatus === 'approved').length;
  const taskNeedsReview = tasks.filter((t) => t.needsReview).length;
  const sprintPlanningUnlocked = backlogCompleted || backlogApproved > 0;
  const sprintPlanningCompleted = Boolean(sprintPlan?.approvalStatus === 'approved');
  const activeSprintsCount = sprints.filter((s) => s.executionStatus === 'active').length;
  const completedSprintsCount = sprints.filter((s) => s.executionStatus === 'completed').length;
  const completedTasksCount = activeTasks.filter((t) => t.executionStatus === 'done').length;
  const kanbanUnlocked = Boolean(
    sprintPlanningCompleted || sprintPlan?.kanbanReady || activeSprintsCount > 0 || completedSprintsCount > 0
  );
  const kanbanCompleted = completedSprintsCount > 0;

  const projectInfoStatus = hasProjectInfo
    ? { status: 'completed', label: 'Completed' }
    : { status: 'in_progress', label: 'In Progress' };

  let planStatus = { status: 'not_started', label: 'Not Started' };
  if (plan) {
    if (plan.approvalStatus === 'approved') {
      planStatus = { status: 'completed', label: 'Approved' };
    } else if (plan.approvalStatus === 'rejected') {
      planStatus = { status: 'in_progress', label: 'Needs Revision' };
    } else {
      planStatus = { status: 'pending_review', label: 'Pending Review' };
    }
  }

  const reqStatus = computeArtifactStageStatus({
    total: activeRequirements.length,
    approved: reqApproved,
    pending: reqPending,
    needsReview: reqNeedsReview,
    hasUpstreamPrerequisite: requirementsUnlocked,
  });

  const epicStatus = computeArtifactStageStatus({
    total: epics.length,
    approved: epicApproved,
    pending: epicPending,
    needsReview: epicNeedsReview,
    hasUpstreamPrerequisite: hasApprovedRequirements,
  });

  const storyStatus = computeArtifactStageStatus({
    total: stories.length,
    approved: storyApproved,
    pending: storyPending,
    needsReview: storyNeedsReview,
    hasUpstreamPrerequisite: hasApprovedEpics,
  });

  const criteriaStatus = computeArtifactStageStatus({
    total: criteria.length,
    approved: criteriaApproved,
    pending: criteriaPending,
    needsReview: criteriaNeedsReview,
    hasUpstreamPrerequisite: hasApprovedStories,
  });

  let backlogStatus = computeArtifactStageStatus({
    total: activeBacklogItems.length,
    approved: backlogApproved,
    pending: backlogPending,
    needsReview: backlogNeedsReview,
    hasUpstreamPrerequisite: backlogUnlocked,
  });
  if (backlogCompleted && backlogNeedsReview === 0) {
    backlogStatus = { status: 'completed', label: 'Completed' };
  } else if (backlogStatus.status === 'completed' && !backlogCompleted) {
    backlogStatus = { status: 'approved', label: 'Approved' };
  }

  let sprintStatus = computeArtifactStageStatus({
    total: sprints.length,
    approved: sprintApproved,
    pending: sprintPending,
    needsReview: sprintNeedsReview + taskNeedsReview,
    hasUpstreamPrerequisite: sprintPlanningUnlocked,
  });
  if (sprintPlanningCompleted && sprintNeedsReview === 0 && taskNeedsReview === 0) {
    sprintStatus = { status: 'completed', label: 'Approved' };
  } else if (sprintStatus.status === 'completed' && !sprintPlanningCompleted) {
    sprintStatus = { status: 'pending_review', label: 'Pending Plan Approval' };
  }

  let kanbanStatus = { status: 'not_started', label: 'Not Started' };
  if (kanbanCompleted && activeSprintsCount === 0) {
    kanbanStatus = { status: 'completed', label: 'Completed' };
  } else if (activeSprintsCount > 0 || completedTasksCount > 0) {
    kanbanStatus = { status: 'in_progress', label: 'In Execution' };
  } else if (kanbanUnlocked) {
    kanbanStatus = { status: 'approved', label: 'Ready to Start' };
  }

  const visionApprovalStatus = project?.workflowMeta?.visionApprovalStatus;
  let visionStatus = { status: 'in_progress', label: 'In Progress' };
  if (visionApprovalStatus === 'approved') {
    visionStatus = { status: 'completed', label: 'Approved' };
  } else if (visionApprovalStatus === 'changes_requested') {
    visionStatus = { status: 'changes_requested', label: 'Changes Requested' };
  } else if (hasLegacyVision || planApproved) {
    visionStatus = planApproved
      ? { status: 'completed', label: 'Completed' }
      : { status: 'pending_review', label: 'Pending Review' };
  } else if (!hasProjectInfo) {
    visionStatus = { status: 'not_started', label: 'Not Started' };
  }

  const passedTestsCount = testCases.filter((tc) => tc.executionStatus === 'passed').length;
  const failedTestsCount = testCases.filter((tc) => tc.executionStatus === 'failed').length;
  const openBugsCount = bugs.filter((b) => ['open', 'in_progress'].includes(b.status)).length;
  const openHighSeverityBugsCount = bugs.filter(
    (b) => ['open', 'in_progress'].includes(b.status) && ['critical', 'high'].includes(b.severity)
  ).length;
  const testingUnlocked = kanbanUnlocked || testCases.length > 0 || bugs.length > 0;
  let testingStatus = { status: 'not_started', label: 'Not Started' };
  if (testCases.length > 0) {
    if (failedTestsCount > 0 || openHighSeverityBugsCount > 0) {
      testingStatus = { status: 'blocked', label: 'Issues Found' };
    } else if (passedTestsCount === testCases.length && openBugsCount === 0) {
      testingStatus = { status: 'completed', label: 'Passed' };
    } else {
      testingStatus = { status: 'in_progress', label: 'Testing In Progress' };
    }
  } else if (bugs.length > 0) {
    testingStatus =
      openHighSeverityBugsCount > 0
        ? { status: 'blocked', label: 'Open Bugs' }
        : { status: 'in_progress', label: 'Bugs Logged' };
  } else if (testingUnlocked) {
    testingStatus = { status: 'pending_review', label: 'Ready for QA' };
  }

  const reviewUnlocked = Boolean(
    completedSprintsCount > 0 || activeSprintsCount > 0 || sprintReviews.length > 0
  );
  const approvedReviewsCount = sprintReviews.filter((r) => r.approvalStatus === 'approved').length;
  let sprintReviewStatus = { status: 'not_started', label: 'Not Started' };
  if (approvedReviewsCount > 0 || (completedSprintsCount > 0 && sprintReviews.length > 0)) {
    sprintReviewStatus = { status: 'completed', label: 'Reviewed' };
  } else if (sprintReviews.length > 0) {
    sprintReviewStatus = { status: 'pending_review', label: 'Pending Sign-off' };
  } else if (completedSprintsCount > 0) {
    sprintReviewStatus = { status: 'pending_review', label: 'Review Due' };
  } else if (reviewUnlocked) {
    sprintReviewStatus = { status: 'in_progress', label: 'In Progress' };
  }

  const newFeedbackCount = feedbackItems.filter((f) => f.status === 'new').length;
  let feedbackStatus = { status: 'not_started', label: 'Not Started' };
  if (feedbackItems.length > 0) {
    feedbackStatus =
      newFeedbackCount > 0
        ? { status: 'pending_review', label: 'Pending Triage' }
        : { status: 'completed', label: 'Triaged' };
  } else if (reviewUnlocked) {
    feedbackStatus = { status: 'in_progress', label: 'Open for Feedback' };
  }

  const pendingChangesCount = changeRequests.filter((c) =>
    ['proposed', 'analyzed'].includes(c.status)
  ).length;
  const approvedChangesCount = changeRequests.filter((c) =>
    ['approved', 'implemented'].includes(c.status)
  ).length;
  let changesStatus = { status: 'not_started', label: 'Not Started' };
  if (pendingChangesCount > 0) {
    changesStatus = { status: 'pending_review', label: 'Pending Decision' };
  } else if (approvedChangesCount > 0 || changeRequests.length > 0) {
    changesStatus = { status: 'completed', label: 'Processed' };
  } else if (feedbackItems.length > 0 || completedSprintsCount > 0) {
    changesStatus = { status: 'in_progress', label: 'No Open Changes' };
  }

  const nextSprintPlannedCount = sprints.filter(
    (s) => s.executionStatus === 'planned' && (s.plannedStoryIds || []).length > 0
  ).length;
  const nextSprintUnlocked = Boolean(
    completedSprintsCount > 0 ||
      sprintReviews.length > 0 ||
      changeRequests.length > 0 ||
      backlogCompleted
  );
  let nextSprintStatus = { status: 'not_started', label: 'Not Started' };
  if (project?.workflowMeta?.nextSprintPreparedAt || nextSprintPlannedCount > 0) {
    nextSprintStatus = { status: 'ready', label: 'Ready for Next Sprint' };
  } else if (completedSprintsCount > 0 || sprintReviews.length > 0) {
    nextSprintStatus = { status: 'in_progress', label: 'Plan Next Iteration' };
  }

  const currentSprint =
    sprints.find((s) => s.executionStatus === 'active') ||
    sprints.find((s) => s.executionStatus === 'completed') ||
    sprints[0] ||
    null;

  let recommendedStage = 'vision';
  if (visionStatus.status !== 'completed' && !hasPlan && !hasLegacyVision) recommendedStage = 'vision';
  else if (!planApproved && !(!hasPlan && hasLegacyVision)) recommendedStage = 'plan';
  else if (!hasApprovedRequirements) recommendedStage = 'requirements';
  else if (!hasApprovedEpics) recommendedStage = 'epics';
  else if (!hasApprovedStories) recommendedStage = 'stories';
  else if (!hasApprovedCriteria) recommendedStage = 'acceptance-criteria';
  else if (!backlogCompleted) recommendedStage = 'backlog';
  else if (!sprintPlanningCompleted || (!activeSprintsCount && !kanbanCompleted)) {
    recommendedStage = 'sprint-planning';
  } else if (activeSprintsCount > 0 && failedTestsCount === 0 && openHighSeverityBugsCount === 0) {
    recommendedStage = 'development';
  } else if (failedTestsCount > 0 || openHighSeverityBugsCount > 0 || (activeSprintsCount > 0 && testCases.length === 0)) {
    recommendedStage = 'testing';
  } else if (completedSprintsCount > 0 && sprintReviews.length === 0) {
    recommendedStage = 'sprint-review';
  } else if (newFeedbackCount > 0) {
    recommendedStage = 'feedback';
  } else if (pendingChangesCount > 0) {
    recommendedStage = 'changes';
  } else if (completedSprintsCount > 0) {
    recommendedStage = 'next-sprint';
  } else {
    recommendedStage = 'development';
  }

  const stageMetaByKey = Object.fromEntries(WORKFLOW_STAGES.map((stage) => [stage.key, stage]));
  const totalAlerts =
    reqNeedsReview +
    epicNeedsReview +
    storyNeedsReview +
    criteriaNeedsReview +
    backlogNeedsReview +
    sprintNeedsReview +
    taskNeedsReview;

  return {
    project: {
      _id: project._id,
      name: project.name,
      key: project.key,
      description: project.description,
      status: project.status,
      vision: project.vision || {},
      visionComplete: Boolean(
        visionApprovalStatus === 'approved' || planApproved || hasLegacyVision
      ),
      workflowMeta: project.workflowMeta || {},
    },
    planSummary: {
      exists: hasPlan,
      approvalStatus: plan?.approvalStatus || null,
      generationStatus: plan?.generationStatus || null,
      recommendedTeamSize: team?.recommendedTeamSize || null,
      technologyCount: technology?.technologies?.length || 0,
    },
    currentSprint: currentSprint
      ? {
          _id: currentSprint._id,
          name: currentSprint.name,
          sprintNumber: currentSprint.sprintNumber,
          executionStatus: currentSprint.executionStatus,
        }
      : null,
    recommendedStage,
    counts: {
      requirements: activeRequirements.length,
      approvedRequirements: reqApproved,
      pendingRequirements: reqPending,
      totalRequirements: requirements.length,
      epics: epics.length,
      approvedEpics: epicApproved,
      pendingEpics: epicPending,
      stories: stories.length,
      approvedStories: storyApproved,
      pendingStories: storyPending,
      acceptanceCriteria: criteria.length,
      approvedAcceptanceCriteria: criteriaApproved,
      pendingAcceptanceCriteria: criteriaPending,
      backlogItems: backlogItems.length,
      activeBacklogItems: activeBacklogItems.length,
      approvedBacklogItems: backlogApproved,
      pendingBacklogItems: backlogPending,
      totalEstimatedStoryPoints,
      mvpBacklogItems,
      mustHaveBacklogItems,
      sprints: sprints.length,
      approvedSprints: sprintApproved,
      activeSprints: activeSprintsCount,
      completedSprints: completedSprintsCount,
      tasks: activeTasks.length,
      approvedTasks: taskApproved,
      testCases: testCases.length,
      passedTestCases: passedTestsCount,
      failedTestCases: failedTestsCount,
      bugs: bugs.length,
      openBugs: openBugsCount,
      sprintReviews: sprintReviews.length,
      feedbackItems: feedbackItems.length,
      changeRequests: changeRequests.length,
      pendingChangeRequests: pendingChangesCount,
    },
    downstreamReviewAlerts: {
      requirementsNeedingReview: reqNeedsReview,
      epicsNeedingReview: epicNeedsReview,
      storiesNeedingReview: storyNeedsReview,
      criteriaNeedingReview: criteriaNeedsReview,
      backlogItemsNeedingReview: backlogNeedsReview,
      sprintsNeedingReview: sprintNeedsReview,
      tasksNeedingReview: taskNeedsReview,
      hasAnyAlert: totalAlerts > 0,
    },
    stages: [
      {
        key: 'vision',
        order: 1,
        title: stageMetaByKey.vision.title,
        shortTitle: stageMetaByKey.vision.shortTitle,
        routeSegment: stageMetaByKey.vision.routeSegment,
        status: visionStatus.status,
        statusLabel: visionStatus.label,
        unlocked: true,
        lockReason: null,
        needsReviewCount: 0,
      },
      {
        key: 'plan',
        order: 2,
        title: stageMetaByKey.plan.title,
        shortTitle: stageMetaByKey.plan.shortTitle,
        routeSegment: stageMetaByKey.plan.routeSegment,
        status: planStatus.status,
        statusLabel: planStatus.label,
        unlocked: hasProjectInfo,
        lockReason: hasProjectInfo ? null : 'Provide product vision details first.',
        needsReviewCount: 0,
      },
      {
        key: 'requirements',
        order: 3,
        title: stageMetaByKey.requirements.title,
        shortTitle: stageMetaByKey.requirements.shortTitle,
        routeSegment: stageMetaByKey.requirements.routeSegment,
        status: reqStatus.status,
        statusLabel: reqStatus.label,
        unlocked: requirementsUnlocked,
        lockReason: requirementsUnlocked
          ? null
          : 'Review and approve the Project Plan before Requirement Collection.',
        needsReviewCount: reqNeedsReview,
      },
      {
        key: 'epics',
        order: 4,
        title: stageMetaByKey.epics.title,
        shortTitle: stageMetaByKey.epics.shortTitle,
        routeSegment: stageMetaByKey.epics.routeSegment,
        status: epicStatus.status,
        statusLabel: epicStatus.label,
        unlocked: hasApprovedRequirements,
        lockReason: hasApprovedRequirements
          ? null
          : 'Approve at least one requirement before generating epics.',
        needsReviewCount: epicNeedsReview,
      },
      {
        key: 'stories',
        order: 5,
        title: stageMetaByKey.stories.title,
        shortTitle: stageMetaByKey.stories.shortTitle,
        routeSegment: stageMetaByKey.stories.routeSegment,
        status: storyStatus.status,
        statusLabel: storyStatus.label,
        unlocked: hasApprovedEpics,
        lockReason: hasApprovedEpics
          ? null
          : 'Approve at least one epic before generating user stories.',
        needsReviewCount: storyNeedsReview,
      },
      {
        key: 'acceptance-criteria',
        order: 6,
        title: stageMetaByKey['acceptance-criteria'].title,
        shortTitle: stageMetaByKey['acceptance-criteria'].shortTitle,
        routeSegment: stageMetaByKey['acceptance-criteria'].routeSegment,
        status: criteriaStatus.status,
        statusLabel: criteriaStatus.label,
        unlocked: hasApprovedStories,
        lockReason: hasApprovedStories
          ? null
          : 'Approve at least one user story before generating acceptance criteria.',
        needsReviewCount: criteriaNeedsReview,
      },
      {
        key: 'backlog',
        order: 7,
        title: stageMetaByKey.backlog.title,
        shortTitle: stageMetaByKey.backlog.shortTitle,
        routeSegment: stageMetaByKey.backlog.routeSegment,
        status: backlogStatus.status,
        statusLabel: backlogStatus.label,
        unlocked: backlogUnlocked,
        lockReason: backlogUnlocked
          ? null
          : 'Approve user stories and acceptance criteria before generating the Product Backlog.',
        needsReviewCount: backlogNeedsReview,
      },
      {
        key: 'sprint-planning',
        order: 8,
        title: stageMetaByKey['sprint-planning'].title,
        shortTitle: stageMetaByKey['sprint-planning'].shortTitle,
        routeSegment: stageMetaByKey['sprint-planning'].routeSegment,
        status: sprintStatus.status,
        statusLabel: sprintStatus.label,
        unlocked: sprintPlanningUnlocked,
        lockReason: sprintPlanningUnlocked
          ? null
          : 'Approve the Product Backlog before Sprint Planning and Task Allocation.',
        needsReviewCount: sprintNeedsReview + taskNeedsReview,
      },
      {
        key: 'development',
        order: 9,
        title: stageMetaByKey.development.title,
        shortTitle: stageMetaByKey.development.shortTitle,
        routeSegment: stageMetaByKey.development.routeSegment,
        status: kanbanStatus.status,
        statusLabel: kanbanStatus.label,
        unlocked: kanbanUnlocked,
        lockReason: kanbanUnlocked
          ? null
          : 'Approve the Sprint Plan and start an active sprint to track development.',
        needsReviewCount: 0,
      },
      {
        key: 'testing',
        order: 10,
        title: stageMetaByKey.testing.title,
        shortTitle: stageMetaByKey.testing.shortTitle,
        routeSegment: stageMetaByKey.testing.routeSegment,
        status: testingStatus.status,
        statusLabel: testingStatus.label,
        unlocked: testingUnlocked,
        lockReason: testingUnlocked
          ? null
          : 'Start sprint execution to run QA test cases and bug tracking.',
        needsReviewCount: failedTestsCount + openHighSeverityBugsCount,
      },
      {
        key: 'sprint-review',
        order: 11,
        title: stageMetaByKey['sprint-review'].title,
        shortTitle: stageMetaByKey['sprint-review'].shortTitle,
        routeSegment: stageMetaByKey['sprint-review'].routeSegment,
        status: sprintReviewStatus.status,
        statusLabel: sprintReviewStatus.label,
        unlocked: reviewUnlocked,
        lockReason: reviewUnlocked
          ? null
          : 'Start or complete a sprint before conducting the Sprint Review.',
        needsReviewCount: 0,
      },
      {
        key: 'feedback',
        order: 12,
        title: stageMetaByKey.feedback.title,
        shortTitle: stageMetaByKey.feedback.shortTitle,
        routeSegment: stageMetaByKey.feedback.routeSegment,
        status: feedbackStatus.status,
        statusLabel: feedbackStatus.label,
        unlocked: reviewUnlocked,
        lockReason: reviewUnlocked
          ? null
          : 'Start sprint execution or complete a sprint to capture stakeholder feedback.',
        needsReviewCount: newFeedbackCount,
      },
      {
        key: 'changes',
        order: 13,
        title: stageMetaByKey.changes.title,
        shortTitle: stageMetaByKey.changes.shortTitle,
        routeSegment: stageMetaByKey.changes.routeSegment,
        status: changesStatus.status,
        statusLabel: changesStatus.label,
        unlocked: true,
        lockReason: null,
        needsReviewCount: pendingChangesCount,
      },
      {
        key: 'next-sprint',
        order: 14,
        title: stageMetaByKey['next-sprint'].title,
        shortTitle: stageMetaByKey['next-sprint'].shortTitle,
        routeSegment: stageMetaByKey['next-sprint'].routeSegment,
        status: nextSprintStatus.status,
        statusLabel: nextSprintStatus.label,
        unlocked: nextSprintUnlocked,
        lockReason: nextSprintUnlocked
          ? null
          : 'Approve the backlog or complete a sprint before planning the next iteration.',
        needsReviewCount: pendingChangesCount,
      },
    ],
  };
}

async function getProjectTraceability(project) {
  const projectId = project._id;

  const [
    plan,
    team,
    technology,
    requirements,
    epics,
    stories,
    criteria,
    backlogItems,
    productBacklog,
    sprintPlan,
    teamCapacity,
    sprints,
    tasks,
    openBlockers,
    sprintReviews,
    members,
    generationLogs,
    testCases,
    bugs,
    feedbackItems,
    changeRequests,
  ] = await Promise.all([
    ProjectPlan.findOne({ projectId }).lean(),
    TeamRecommendation.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    Requirement.find({ projectId, status: { $ne: 'rejected' } })
      .sort({ createdAt: 1 })
      .lean(),
    Epic.find({ projectId }).sort({ createdAt: 1 }).lean(),
    UserStory.find({ projectId }).sort({ createdAt: 1 }).lean(),
    AcceptanceCriteria.find({ projectId }).sort({ order: 1, createdAt: 1 }).lean(),
    BacklogItem.find({ projectId }).sort({ implementationOrder: 1, createdAt: 1 }).lean(),
    ProductBacklog.findOne({ projectId }).lean(),
    SprintPlan.findOne({ projectId }).lean(),
    TeamCapacity.findOne({ projectId }).lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId })
      .populate('assigneeId', 'name email')
      .sort({ createdAt: 1 })
      .lean(),
    TaskBlocker.find({ projectId, status: 'open' }).lean(),
    SprintReview.find({ projectId }).select('sprintId goalAssessment createdAt').lean(),
    ProjectMember.find({ projectId }).populate('userId', 'name email').lean(),
    AIGenerationLog.find({ projectId }).sort({ createdAt: -1 }).limit(20).lean(),
    TestCase.find({ projectId }).select('_id executionStatus').lean(),
    Bug.find({ projectId }).select('_id severity status').lean(),
    StakeholderFeedback.find({ projectId }).select('_id status').lean(),
    ChangeRequest.find({ projectId }).select('_id status').lean(),
  ]);

  const criteriaByStory = new Map();
  for (const c of criteria) {
    const key = String(c.userStoryId);
    if (!criteriaByStory.has(key)) criteriaByStory.set(key, []);
    criteriaByStory.get(key).push(c);
  }

  const backlogByStory = new Map();
  for (const b of backlogItems) {
    backlogByStory.set(String(b.userStoryId), b);
  }

  const sprintByStory = new Map();
  for (const sp of sprints) {
    for (const a of sp.assignedStories || []) {
      sprintByStory.set(String(a.userStoryId), sp);
    }
  }

  const tasksByStory = new Map();
  for (const t of tasks) {
    const key = String(t.userStoryId);
    if (!tasksByStory.has(key)) tasksByStory.set(key, []);
    tasksByStory.get(key).push(t);
  }

  const storiesByEpic = new Map();
  for (const s of stories) {
    const key = String(s.epicId);
    if (!storiesByEpic.has(key)) storiesByEpic.set(key, []);
    storiesByEpic.get(key).push({
      ...s,
      acceptanceCriteria: criteriaByStory.get(String(s._id)) || [],
      backlogItem: backlogByStory.get(String(s._id)) || null,
      sprint: sprintByStory.get(String(s._id)) || null,
      tasks: tasksByStory.get(String(s._id)) || [],
    });
  }

  const reqMap = new Map(requirements.map((r) => [String(r._id), r]));
  const coveredReqIds = new Set();

  const epicTree = epics.map((epic) => {
    const relatedReqs = (epic.relatedRequirementIds || [])
      .map((id) => reqMap.get(String(id)))
      .filter(Boolean);
    for (const r of relatedReqs) coveredReqIds.add(String(r._id));

    const childStories = (storiesByEpic.get(String(epic._id)) || []).map((st) => {
      for (const rId of st.relatedRequirementIds || []) coveredReqIds.add(String(rId));
      return st;
    });

    return {
      ...epic,
      relatedRequirements: relatedReqs.map((r) => ({ _id: r._id, code: r.code, title: r.title })),
      stories: childStories,
    };
  });

  const requirementTraceability = requirements.map((req) => {
    const linkedEpics = epics.filter((e) =>
      (e.relatedRequirementIds || []).some((id) => String(id) === String(req._id))
    );
    const linkedStories = stories.filter((s) =>
      (s.relatedRequirementIds || []).some((id) => String(id) === String(req._id))
    );
    const linkedStoryIds = new Set(linkedStories.map((s) => String(s._id)));
    const linkedCriteria = criteria.filter((c) => linkedStoryIds.has(String(c.userStoryId)));
    const linkedBacklogItems = backlogItems.filter(
      (b) =>
        linkedStoryIds.has(String(b.userStoryId)) ||
        (b.relatedRequirementIds || []).some((id) => String(id) === String(req._id))
    );

    return {
      _id: req._id,
      code: req.code,
      title: req.title,
      category: req.category || '',
      requirementType: req.requirementType,
      approvalStatus: req.approvalStatus,
      sourceType: req.sourceType,
      epics: linkedEpics.map((e) => ({
        _id: e._id,
        code: e.code,
        title: e.title,
        approvalStatus: e.approvalStatus,
      })),
      stories: linkedStories.map((s) => ({
        _id: s._id,
        code: s.code,
        title: s.title,
        approvalStatus: s.approvalStatus,
      })),
      acceptanceCriteriaCount: linkedCriteria.length,
      backlogItems: linkedBacklogItems.map((b) => ({
        _id: b._id,
        code: b.code,
        priority: b.priority,
        estimatedStoryPoints: b.estimatedStoryPoints,
        mvpClassification: b.mvpClassification,
        approvalStatus: b.approvalStatus,
        implementationOrder: b.implementationOrder,
      })),
      sprints: Array.from(
        new Map(
          linkedStories
            .map((s) => sprintByStory.get(String(s._id)))
            .filter(Boolean)
            .map((sp) => [
              String(sp._id),
              {
                _id: sp._id,
                code: sp.code,
                sprintNumber: sp.sprintNumber,
                name: sp.name,
                approvalStatus: sp.approvalStatus,
                executionStatus: sp.executionStatus,
              },
            ])
        ).values()
      ),
      tasks: linkedStories.flatMap((s) =>
        (tasksByStory.get(String(s._id)) || []).map((t) => ({
          _id: t._id,
          code: t.code,
          title: t.title,
          category: t.category,
          estimatedHours: t.estimatedHours,
          actualHours: t.actualHours || 0,
          isBlocked: Boolean(t.isBlocked || t.executionStatus === 'blocked'),
          approvalStatus: t.approvalStatus,
          executionStatus: t.executionStatus,
          assigneeName: t.assigneeId?.name || null,
        }))
      ),
    };
  });

  const uncoveredRequirements = requirements
    .filter((r) => !coveredReqIds.has(String(r._id)))
    .map((r) => ({ _id: r._id, code: r.code, title: r.title }));

  const approvedRequirements = requirements.filter(isRequirementApproved).length;
  const approvedEpics = epics.filter((e) => e.approvalStatus === 'approved').length;
  const approvedStories = stories.filter((s) => s.approvalStatus === 'approved').length;
  const approvedCriteria = criteria.filter((c) => c.approvalStatus === 'approved').length;
  const pendingCriteria = criteria.filter((c) => c.approvalStatus === 'pending_review').length;

  const activeBacklogItems = backlogItems.filter((b) => b.approvalStatus !== 'rejected');
  const approvedBacklogItems = backlogItems.filter((b) => b.approvalStatus === 'approved').length;
  const pendingBacklogItems = backlogItems.filter(
    (b) => b.approvalStatus === 'pending_review'
  ).length;
  const totalEstimatedStoryPoints = activeBacklogItems.reduce(
    (sum, b) => sum + (Number(b.estimatedStoryPoints) || 0),
    0
  );
  const mvpFeatureCount = activeBacklogItems.filter((b) => b.mvpClassification === 'mvp').length;
  const priorityDistribution = { must: 0, should: 0, could: 0, wont: 0 };
  for (const b of activeBacklogItems) {
    if (priorityDistribution[b.priority] !== undefined) {
      priorityDistribution[b.priority] += 1;
    }
  }

  const requirementEngineeringCompleted =
    Boolean(!plan || plan.approvalStatus === 'approved') &&
    approvedRequirements > 0 &&
    approvedEpics > 0 &&
    approvedStories > 0 &&
    approvedCriteria > 0 &&
    pendingCriteria === 0;

  const backlogCompletionStatus = productBacklog?.sprintPlanningReady
    ? 'completed'
    : backlogItems.length > 0
      ? 'in_review'
      : 'not_started';

  const backlogCompleted = Boolean(productBacklog?.sprintPlanningReady);
  const workload = computeWorkloadSummary({ sprints, tasks, teamCapacity, members });
  const activeTasks = tasks.filter((t) => t.approvalStatus !== 'rejected');
  const plannedStoryIds = new Set(
    sprints.flatMap((sp) => (sp.assignedStories || []).map((a) => String(a.userStoryId)))
  );
  const sprintPlanningCompleted = Boolean(sprintPlan?.approvalStatus === 'approved');
  const activeSprintsCount = sprints.filter((s) => s.executionStatus === 'active').length;
  const completedSprintsCount = sprints.filter((s) => s.executionStatus === 'completed').length;
  const completedTasksCount = activeTasks.filter((t) => t.executionStatus === 'done').length;
  const blockedTasksCount = activeTasks.filter(
    (t) => t.isBlocked || t.executionStatus === 'blocked'
  ).length;
  const totalActualHours = activeTasks.reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0);
  const completedStoriesCount = stories.filter((s) => s.executionStatus === 'completed').length;
  const passedCriteriaCount = criteria.filter((c) => c.verificationStatus === 'passed').length;
  const failedCriteriaCount = criteria.filter((c) => c.verificationStatus === 'failed').length;
  const kanbanReady = Boolean(
    sprintPlan?.kanbanReady || activeSprintsCount > 0 || completedSprintsCount > 0
  );
  const kanbanCompleted = completedSprintsCount > 0;

  return {
    project: {
      _id: project._id,
      name: project.name,
      key: project.key,
      description: project.description,
      status: project.status,
      vision: project.vision || {},
    },
    plan,
    team,
    technology,
    productBacklog,
    backlogItems,
    sprintPlan,
    teamCapacity,
    sprints,
    workload,
    summary: {
      planApproved: plan?.approvalStatus === 'approved',
      teamSize: team?.recommendedTeamSize || 0,
      technologyCount: technology?.technologies?.length || 0,
      totalRequirements: requirements.length,
      approvedRequirements,
      totalEpics: epics.length,
      approvedEpics,
      totalStories: stories.length,
      approvedStories,
      totalAcceptanceCriteria: criteria.length,
      approvedAcceptanceCriteria: approvedCriteria,
      uncoveredRequirementCount: uncoveredRequirements.length,
      totalBacklogItems: backlogItems.length,
      approvedBacklogItems,
      pendingBacklogItems,
      totalEstimatedStoryPoints,
      mvpFeatureCount,
      priorityDistribution,
      backlogCompletionStatus,
      requirementEngineeringCompleted,
      backlogCompleted,
      totalPlannedSprints: sprints.length,
      approvedSprints: sprints.filter((s) => s.approvalStatus === 'approved').length,
      activeSprints: activeSprintsCount,
      completedSprints: completedSprintsCount,
      totalPlannedStories: plannedStoryIds.size,
      completedStoriesCount,
      passedAcceptanceCriteriaCount: passedCriteriaCount,
      failedAcceptanceCriteriaCount: failedCriteriaCount,
      totalGeneratedTasks: activeTasks.length,
      approvedTasks: activeTasks.filter((t) => t.approvalStatus === 'approved').length,
      completedTasks: completedTasksCount,
      blockedTasksCount,
      openBlockersCount: openBlockers.length,
      totalActualHours: Math.round(totalActualHours * 10) / 10,
      sprintReviewsCount: sprintReviews.length,
      testCasesCount: testCases.length,
      passedTestCasesCount: testCases.filter((tc) => tc.executionStatus === 'passed').length,
      failedTestCasesCount: testCases.filter((tc) => tc.executionStatus === 'failed').length,
      bugsCount: bugs.length,
      openBugsCount: bugs.filter((b) => ['open', 'in_progress'].includes(b.status)).length,
      feedbackCount: feedbackItems.length,
      changeRequestsCount: changeRequests.length,
      pendingChangeRequestsCount: changeRequests.filter((c) => ['proposed', 'analyzed'].includes(c.status)).length,
      totalEstimatedDevelopmentHours: workload.overall.totalAssignedHours,
      plannedProjectDuration: sprintPlan?.estimatedProjectDuration || '',
      teamCapacityHoursPerSprint: teamCapacity?.totalAvailableDevHoursPerSprint || 0,
      workloadUtilizationPercent: workload.overall.utilizationPercent,
      sprintPlanningApprovalStatus: sprintPlan?.approvalStatus || 'not_started',
      sprintPlanningCompleted,
      kanbanReady,
      kanbanCompleted,
      workflowCompleted: Boolean(
        requirementEngineeringCompleted &&
          backlogCompleted &&
          sprintPlanningCompleted &&
          kanbanCompleted
      ),
    },
    epicTree,
    requirementTraceability,
    uncoveredRequirements,
    generationLogs,
  };
}

module.exports = {
  getWorkflowProgress,
  getProjectTraceability,
};
