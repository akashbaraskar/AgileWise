process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-analytics-test-secret';

const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const User = require('../models/User');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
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
const { AnalyticsSnapshot } = require('../models/AnalyticsSnapshot');
const { ProjectAnalysis } = require('../models/ProjectAnalysis');
const { ProjectRisk } = require('../models/ProjectRisk');
const { StakeholderFeedback } = require('../models/StakeholderFeedback');
const { ProjectReport } = require('../models/ProjectReport');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const { setGeminiAdapterForTests } = require('../config/gemini');

let mongoServer;

async function registerUser(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return res.body.data;
}

async function seedAnalyticsProject() {
  const owner = await registerUser('Owner One', 'owner@analytics.dev');
  const po = await registerUser('PO Two', 'po@analytics.dev');
  const dev = await registerUser('Dev Three', 'dev@analytics.dev');
  const stakeholder = await registerUser('Stakeholder Four', 'sh@analytics.dev');
  const outsider = await registerUser('Outsider', 'outsider@analytics.dev');

  const project = await Project.create({
    name: 'NovaMetrics ERP',
    key: 'NM',
    description: 'Enterprise analytics ERP delivery platform.',
    settings: { timezone: 'UTC', defaultSprintLengthDays: 14 },
    ownerId: owner.user._id,
  });

  await ProjectMember.insertMany([
    { projectId: project._id, userId: owner.user._id, role: 'project_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: po.user._id, role: 'product_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: dev.user._id, role: 'developer', invitedBy: owner.user._id },
    { projectId: project._id, userId: stakeholder.user._id, role: 'stakeholder', invitedBy: owner.user._id },
  ]);

  await ProjectPlan.create({
    projectId: project._id,
    vision: {
      productVisionStatement: 'Provide unified operational metrics.',
      problemStatement: 'Metrics fragmented across spreadsheets.',
      proposedSolution: 'Unified dashboards & forecasting.',
      targetUsers: 'Operations & Product Teams',
      businessGoals: ['Real-time forecasting'],
      projectScope: 'Analytics, Risk, Reports',
      expectedOutcomes: '30% faster sprint decisions',
    },
    timeline: { estimatedDuration: '6 weeks' },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: owner.user._id,
    approvedAt: new Date(),
  });

  await TeamRecommendation.create({
    projectId: project._id,
    projectPlanId: new mongoose.Types.ObjectId(),
    recommendedTeamSize: 4,
    teamSizeRationale: 'Balanced delivery pod.',
    roles: [{ roleName: 'Backend Engineer', category: 'backend', count: 2, responsibilities: ['API'] }],
  });

  const [req1, req2] = await Requirement.insertMany([
    {
      projectId: project._id,
      code: 'NM-REQ-1',
      title: 'Telemetry Ingestion',
      rawText: 'Must ingest sprint events.',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: owner.user._id,
    },
    {
      projectId: project._id,
      code: 'NM-REQ-2',
      title: 'Audit Reporting',
      rawText: 'Must generate compliance PDF/CSV reports.',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: owner.user._id,
    },
  ]);

  const epic1 = await Epic.create({
    projectId: project._id,
    code: 'NM-EP-1',
    title: 'Core Analytics Engine',
    description: 'Compute delivery progress and burndown metrics.',
    businessValue: 'Live transparency',
    relatedRequirementIds: [req1._id],
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const story1 = await UserStory.create({
    projectId: project._id,
    epicId: epic1._id,
    relatedRequirementIds: [req1._id],
    code: 'NM-US-1',
    title: 'Completed Burndown Story',
    userRole: 'PM',
    goal: 'view burndown charts',
    businessBenefit: 'spot sprint drift early',
    description: 'As a PM, I want to view burndown charts, so that I spot sprint drift early.',
    estimatedStoryPoints: 8,
    approvalStatus: 'approved',
    executionStatus: 'completed',
    completedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    createdBy: po.user._id,
  });

  const story2 = await UserStory.create({
    projectId: project._id,
    epicId: epic1._id,
    relatedRequirementIds: [req1._id],
    code: 'NM-US-2',
    title: 'Active Forecast Story',
    userRole: 'PM',
    goal: 'view completion forecast',
    businessBenefit: 'plan releases',
    description: 'As a PM, I want to view completion forecast, so that I plan releases.',
    estimatedStoryPoints: 5,
    approvalStatus: 'approved',
    executionStatus: 'in_progress',
    createdBy: po.user._id,
  });

  // Deferred story (Wont Have) must be excluded from committed total story points
  const story3 = await UserStory.create({
    projectId: project._id,
    epicId: epic1._id,
    relatedRequirementIds: [req1._id],
    code: 'NM-US-3',
    title: 'Deferred VR Mode',
    userRole: 'Exec',
    goal: 'view metrics in VR',
    businessBenefit: 'novelty demo',
    description: 'As an Exec, I want to view metrics in VR, so that we demo novelty.',
    estimatedStoryPoints: 13,
    approvalStatus: 'approved',
    executionStatus: 'not_started',
    createdBy: po.user._id,
  });

  await AcceptanceCriteria.insertMany([
    {
      projectId: project._id,
      userStoryId: story1._id,
      epicId: epic1._id,
      code: 'NM-AC-1',
      given: 'completed sprint',
      when: 'burndown loads',
      then: 'remaining points equal zero',
      approvalStatus: 'approved',
      verificationStatus: 'passed',
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      userStoryId: story2._id,
      epicId: epic1._id,
      code: 'NM-AC-2',
      given: 'active project',
      when: 'forecast runs',
      then: 'uncertainty is shown',
      approvalStatus: 'approved',
      verificationStatus: 'failed',
      createdBy: po.user._id,
    },
  ]);

  await BacklogItem.insertMany([
    {
      projectId: project._id,
      userStoryId: story1._id,
      epicId: epic1._id,
      code: 'NM-BL-1',
      title: story1.title,
      description: story1.description,
      priority: 'must',
      estimatedStoryPoints: 8,
      implementationOrder: 1,
      mvpClassification: 'mvp',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      userStoryId: story2._id,
      epicId: epic1._id,
      code: 'NM-BL-2',
      title: story2.title,
      description: story2.description,
      priority: 'should',
      estimatedStoryPoints: 5,
      implementationOrder: 2,
      mvpClassification: 'mvp',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      userStoryId: story3._id,
      epicId: epic1._id,
      code: 'NM-BL-3',
      title: story3.title,
      description: story3.description,
      priority: 'wont',
      estimatedStoryPoints: 13,
      implementationOrder: 3,
      mvpClassification: 'future_scope',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
  ]);

  await TeamCapacity.create({
    projectId: project._id,
    workingDaysPerSprint: 10,
    hoursPerDay: 6,
    focusFactor: 0.8,
    totalAvailableDevHoursPerSprint: 48,
    memberCapacities: [{ userId: dev.user._id, availableHoursPerSprint: 10 }],
    updatedBy: po.user._id,
  });

  await SprintPlan.create({
    projectId: project._id,
    totalSprints: 2,
    sprintDurationWeeks: 2,
    sprintDurationDays: 14,
    estimatedProjectDuration: '4 weeks',
    suggestedSprintCapacityPoints: 8,
    projectStartDate: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const sprint1 = await Sprint.create({
    projectId: project._id,
    sprintNumber: 1,
    code: 'NM-SPR-1',
    name: 'Sprint 1: Metrics Core',
    goal: 'Build burndown and KPI endpoints',
    durationWeeks: 2,
    durationDays: 14,
    assignedStories: [{ userStoryId: story1._id, storyPoints: 8 }],
    initialCommittedPoints: 5, // simulates mid-sprint scope increase to 8
    totalStoryPoints: 8,
    approvalStatus: 'approved',
    executionStatus: 'completed',
    actualStartDate: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
    actualEndDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    completionSnapshot: {
      completedTasksCount: 1,
      incompleteTasksCount: 0,
      completedStoryPoints: 8,
      remainingStoryPoints: 0,
      initialCommittedPoints: 5,
    },
    createdBy: po.user._id,
  });

  const sprint2 = await Sprint.create({
    projectId: project._id,
    sprintNumber: 2,
    code: 'NM-SPR-2',
    name: 'Sprint 2: Forecasting',
    goal: 'Deliver delivery forecast & health engine',
    durationWeeks: 2,
    durationDays: 14,
    assignedStories: [{ userStoryId: story2._id, storyPoints: 5 }],
    initialCommittedPoints: 5,
    totalStoryPoints: 5,
    approvalStatus: 'approved',
    executionStatus: 'active',
    actualStartDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    plannedStartDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    plannedEndDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
    createdBy: po.user._id,
  });

  const task1 = await Task.create({
    projectId: project._id,
    sprintId: sprint1._id,
    userStoryId: story1._id,
    epicId: epic1._id,
    code: 'NM-TSK-1',
    title: 'Implement burndown endpoint',
    description: 'Aggregate remaining story points per sprint day.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: dev.user._id,
    assignmentStatus: 'assigned',
    estimatedHours: 6,
    actualHours: 6,
    priority: 'high',
    approvalStatus: 'approved',
    executionStatus: 'done',
    createdBy: po.user._id,
  });

  const task2 = await Task.create({
    projectId: project._id,
    sprintId: sprint2._id,
    userStoryId: story2._id,
    epicId: epic1._id,
    code: 'NM-TSK-2',
    title: 'Build forecast API',
    description: 'Compute deterministic sprint remaining forecast.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: dev.user._id,
    assignmentStatus: 'assigned',
    estimatedHours: 8, // 6 + 8 = 14h > 10h dev cap (overloaded!)
    actualHours: 2,
    isBlocked: true,
    blockerCount: 1,
    priority: 'critical',
    dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // overdue
    approvalStatus: 'approved',
    executionStatus: 'in_progress',
    createdBy: po.user._id,
  });

  // Rejected task must be excluded from analytics totals
  await Task.create({
    projectId: project._id,
    sprintId: sprint2._id,
    userStoryId: story2._id,
    epicId: epic1._id,
    code: 'NM-TSK-3',
    title: 'Rejected Cancelled Task',
    description: 'Should not pollute dashboard totals.',
    category: 'frontend',
    recommendedTeamRole: 'Frontend Engineer',
    estimatedHours: 4,
    approvalStatus: 'rejected',
    executionStatus: 'todo',
    createdBy: po.user._id,
  });

  await TaskBlocker.create({
    projectId: project._id,
    sprintId: sprint2._id,
    taskId: task2._id,
    reportedBy: dev.user._id,
    title: 'Missing velocity index',
    description: 'Need index migration before deploy.',
    severity: 'high',
    category: 'technical',
    status: 'open',
  });

  return { owner, po, dev, stakeholder, outsider, project, req1, req2, story1, story2, sprint1, sprint2, task1, task2 };
}

describe('Phase 10: AI-Powered Dashboard & Project Analytics', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    setGeminiAdapterForTests(null);
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      ProjectMember.deleteMany({}),
      ProjectPlan.deleteMany({}),
      TeamRecommendation.deleteMany({}),
      Requirement.deleteMany({}),
      Epic.deleteMany({}),
      UserStory.deleteMany({}),
      AcceptanceCriteria.deleteMany({}),
      BacklogItem.deleteMany({}),
      SprintPlan.deleteMany({}),
      TeamCapacity.deleteMany({}),
      Sprint.deleteMany({}),
      Task.deleteMany({}),
      TaskBlocker.deleteMany({}),
      AnalyticsSnapshot.deleteMany({}),
      ProjectAnalysis.deleteMany({}),
      ProjectRisk.deleteMany({}),
      StakeholderFeedback.deleteMany({}),
      ProjectReport.deleteMany({}),
      AIGenerationLog.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  test('Computes exact progress, burndown, burnup, velocity, CFD, coverage, health, forecast & privacy rules without Gemini', async () => {
    const { owner, dev, stakeholder, outsider, project, sprint1, sprint2 } =
      await seedAnalyticsProject();

    // Cross-project/outsider blocked (403)
    const outsiderRes = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/overview`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(outsiderRes.status, 403);

    // Owner views full analytics
    const ownerRes = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/overview`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(ownerRes.status, 200);
    const data = ownerRes.body.data;

    // Separate progress metrics (13 total committed pts = 8 + 5; Wont Have 13pt excluded)
    assert.equal(data.progress.tasks.total, 2); // rejected excluded
    assert.equal(data.progress.tasks.completed, 1);
    assert.equal(data.progress.tasks.percent, 50);
    assert.equal(data.progress.storyPoints.total, 13);
    assert.equal(data.progress.storyPoints.completed, 8);
    assert.equal(data.progress.storyPoints.percent, 62);
    assert.equal(data.progress.sprints.completed, 1);
    assert.equal(data.progress.sprints.total, 2);
    assert.equal(data.progress.acceptanceCriteria.passed, 1);
    assert.equal(data.progress.acceptanceCriteria.total, 2);

    // Velocity strictly uses completed Sprint 1 (8 pts vs initial 5 pts)
    assert.equal(data.velocity.hasMeasuredVelocity, true);
    assert.equal(data.velocity.averageVelocity, 8);
    assert.equal(data.velocity.series[0].initialCommittedPoints, 5);
    assert.equal(data.velocity.series[0].finalCommittedPoints, 8);

    // Requirement Coverage catches NM-REQ-2 uncovered
    assert.equal(data.requirementCoverage.totalRequirements, 2);
    assert.equal(data.requirementCoverage.uncoveredRequirementsCount, 1);
    assert.equal(data.requirementCoverage.uncoveredRequirements[0].code, 'NM-REQ-2');

    // Deterministic Health flags Blocked + Overdue + Failed AC + Overloaded Dev -> critical or at_risk cleanly
    assert.ok(['at_risk', 'critical'].includes(data.health.status));
    assert.ok(data.health.reasons.length >= 4);

    // Deterministic Forecast computes baseline remaining sprints (5 / 8 = ceil -> 1)
    assert.equal(data.forecast.remainingStoryPoints, 5);
    assert.equal(data.forecast.estimatedRemainingSprints, 1);
    assert.equal(data.forecast.isGuaranteedDeadline, false);

    // Team Workload detects dev overloaded (14h / 12h avg sprint cap = 117%)
    const devRow = data.teamWorkload.members.find((m) => m.role === 'developer');
    assert.equal(devRow.estimatedHours, 14);
    assert.equal(devRow.utilizationPercent, 117);
    assert.equal(devRow.workloadStatus, 'overloaded');

    // Stakeholder sees aggregate summary & role totals, NOT private member details
    const shRes = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/overview`)
      .set('Authorization', `Bearer ${stakeholder.token}`);
    assert.equal(shRes.status, 200);
    assert.equal(shRes.body.data.teamWorkload.privacyRedactedForStakeholder, true);
    assert.equal(shRes.body.data.teamWorkload.members.length, 0);

    // Filter by current sprint scopes tasks cleanly to Sprint 2
    const filteredRes = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/overview?preset=current_sprint`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(filteredRes.status, 200);
    assert.equal(filteredRes.body.data.summary.totalTasks, 1);
    assert.equal(filteredRes.body.data.burndown.sprint.code, sprint2.code);

    // Filter by sprint1 shows Sprint 1 burndown with scope increase (5 -> 8)
    const sp1Res = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/overview?sprintId=${sprint1._id}`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(sp1Res.status, 200);
    assert.equal(sp1Res.body.data.burndown.sprint.scopeChangePoints, 3);
  });

  test('Handles empty brand-new project with zero division errors and captures deduplicated daily snapshots', async () => {
    const owner = await registerUser('Empty Owner', 'empty@analytics.dev');
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Zero State App', description: 'Brand new empty project.' });
    const projId = projRes.body.data.project._id;

    const overviewRes = await request(app)
      .get(`/api/v1/projects/${projId}/analytics/overview`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(overviewRes.status, 200);
    const d = overviewRes.body.data;
    assert.equal(d.health.status, 'insufficient_data');
    assert.equal(d.progress.tasks.percent, 0);
    assert.equal(d.progress.storyPoints.percent, 0);
    assert.equal(d.velocity.hasMeasuredVelocity, false);

    // Workflow progress returns the 14-stage lifecycle and unlocks Stage 13 Changes immediately
    const wfRes = await request(app)
      .get(`/api/v1/projects/${projId}/workflow/progress`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(wfRes.body.data.progress.stages.length, 14);
    assert.equal(wfRes.body.data.progress.stages[12].key, 'changes');
    assert.equal(wfRes.body.data.progress.stages[12].unlocked, true);

    // Capturing snapshot twice on the same day upserts cleanly (no duplicates)
    await request(app)
      .post(`/api/v1/projects/${projId}/analytics/snapshots`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    await request(app)
      .post(`/api/v1/projects/${projId}/analytics/snapshots`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(await AnalyticsSnapshot.countDocuments({ projectId: projId, sprintId: null }), 1);
  });

  test('AI Project Analysis, Risks CRUD + AI suggestions, Stakeholder Feedback + AI triage, Reports & CSV Export', async () => {
    const { owner, po, dev, stakeholder, project, sprint2 } = await seedAnalyticsProject();

    // Malformed Gemini response returns 502 cleanly
    setGeminiAdapterForTests(async () => ({ text: '{bad json' }));
    const badAi = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/analyze`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(badAi.status, 502);

    // Valid AI Project Analysis
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        overallHealth: 'at_risk',
        executiveSummary: 'Sprint 2 forecast shows 1 sprint remaining, blocked by NM-TSK-2.',
        healthExplanation: 'Failed AC-2 and overloaded dev require rebalancing.',
        majorDeliveryRisks: ['Unresolved database index blocker'],
        technicalBottlenecks: ['NM-TSK-2 overdue'],
        teamWorkloadConcerns: ['Developer utilization at 140%'],
        scheduleConcerns: ['Active sprint carries 1 overdue task'],
        scopeManagementConcerns: ['Sprint 1 scope increased from 5 to 8 points'],
        qualityConcerns: ['1 failed acceptance criterion'],
        missingRequirementCoverage: ['NM-REQ-2 lacks linked stories'],
        recommendations: [
          {
            title: 'Resolve NM-TSK-2 velocity index blocker',
            description: 'Prioritize index migration to unblock forecasting.',
            severity: 'high',
            supportingMetrics: ['1 blocked task', '140% utilization'],
            affectedArtifacts: ['NM-TSK-2', 'NM-AC-2'],
            suggestedAction: 'Assign index migration review immediately',
            expectedBenefit: 'Unblocks Sprint 2 completion',
            confidenceNote: 'Advisory insight based on current Sprint 2 telemetry',
          },
        ],
        suggestedUpcomingPriorities: ['Cover NM-REQ-2 in Backlog'],
        forecastNarrative: 'Baseline forecast projects 1 remaining sprint if current velocity holds.',
        forecastAssumptions: ['Average velocity of 8 pts/sprint continues'],
        forecastRisks: ['Failed AC-2 could extend Sprint 2'],
        forecastUncertaintyNote: 'Single completed sprint limits historical confidence.',
      }),
    }));

    const aiRes = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/analyze`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(aiRes.status, 200);
    const analysis = aiRes.body.data.analysis;
    assert.equal(analysis.recommendations[0].status, 'advisory');

    // Developer cannot approve AI recommendation (403), Owner approves
    const devApproveRec = await request(app)
      .post(
        `/api/v1/projects/${project._id}/analytics/analyses/${analysis._id}/recommendations/${analysis.recommendations[0]._id}/decide`
      )
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ decision: 'approved' });
    assert.equal(devApproveRec.status, 403);

    const ownerApproveRec = await request(app)
      .post(
        `/api/v1/projects/${project._id}/analytics/analyses/${analysis._id}/recommendations/${analysis.recommendations[0]._id}/decide`
      )
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ decision: 'approved', reviewNote: 'Scheduled for standup' });
    assert.equal(ownerApproveRec.status, 200);
    assert.equal(ownerApproveRec.body.data.analysis.recommendations[0].status, 'approved');

    // Manual + AI Risk Management (AI risks marked pending human acknowledgement)
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        risks: [
          {
            title: 'Index bottleneck delays Sprint 2',
            description: 'NM-TSK-2 blocker prevents QA sign-off.',
            category: 'schedule_delay',
            severity: 'high',
            likelihood: 'high',
            potentialImpact: 'Delays forecasting module release',
            affectedSprintCode: 'NM-SPR-2',
            affectedTaskCode: 'NM-TSK-2',
            recommendedMitigation: 'Pair backend dev on DB index',
          },
        ],
      }),
    }));

    const aiRisks = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/risks/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(aiRisks.status, 200);
    assert.equal(aiRisks.body.data.risks[0].isAiSuggestionPendingReview, true);

    const ackRisk = await request(app)
      .patch(`/api/v1/projects/${project._id}/analytics/risks/${aiRisks.body.data.risks[0]._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ acknowledgeAiSuggestion: true, status: 'mitigating' });
    assert.equal(ackRisk.status, 200);
    assert.equal(ackRisk.body.data.risk.isAiSuggestionPendingReview, false);
    assert.equal(ackRisk.body.data.risk.status, 'mitigating');

    // Stakeholder Feedback + AI Analysis (never mutates Requirements/Backlog automatically)
    const fbCreate = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/feedback`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({
        targetType: 'sprint',
        targetId: sprint2._id,
        category: 'feature_request',
        title: 'Add scheduled PDF email compliance export',
        description: 'Auditors need weekly PDF export for Audit Reporting.',
      });
    assert.equal(fbCreate.status, 201);
    const fbId = fbCreate.body.data.feedback._id;

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        summary: 'Aligns directly with Audit Reporting (NM-REQ-2).',
        suggestedPriority: 'should',
        duplicateFeedbackCodes: [],
        relatedRequirementCodes: ['NM-REQ-2'],
        relatedStoryCodes: ['NM-US-2'],
        recommendedBacklogAction: 'Propose adding audit PDF story under NM-REQ-2.',
        confidenceNote: 'Strong match to NM-REQ-2.',
      }),
    }));

    const fbAi = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/feedback/${fbId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(fbAi.status, 200);
    assert.equal(fbAi.body.data.feedback.aiTriage.decisionStatus, 'pending_review');
    assert.equal(await BacklogItem.countDocuments({ projectId: project._id }), 3); // unchanged!

    // PO triages feedback
    const fbTriage = await request(app)
      .patch(`/api/v1/projects/${project._id}/analytics/feedback/${fbId}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ status: 'accepted', aiDecision: 'approved', triageNote: 'Approved for next backlog grooming' });
    assert.equal(fbTriage.status, 200);
    assert.equal(fbTriage.body.data.feedback.status, 'accepted');

    // Generate Project Status Report & Export CSV
    const repRes = await request(app)
      .post(`/api/v1/projects/${project._id}/analytics/reports`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ reportType: 'project_status', preset: 'entire_project' });
    assert.equal(repRes.status, 201);
    assert.ok(repRes.body.data.report.code.startsWith('NM-RPT-'));

    const csvRes = await request(app)
      .get(`/api/v1/projects/${project._id}/analytics/export?dataset=tasks`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.text.includes('NM-TSK-1'));
    assert.ok(csvRes.headers['content-type'].includes('text/csv'));
  });
});
