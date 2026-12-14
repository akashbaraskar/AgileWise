process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-kanban-test-secret';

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
const { TaskComment } = require('../models/TaskComment');
const { TaskActivity } = require('../models/TaskActivity');
const { TaskBlocker } = require('../models/TaskBlocker');
const { SprintAnalysis } = require('../models/SprintAnalysis');
const { TaskReallocationRecommendation } = require('../models/TaskReallocationRecommendation');
const { SprintReview } = require('../models/SprintReview');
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

async function seedActiveSprintScenario() {
  const owner = await registerUser('Owner', 'owner@kanban.dev');
  const po = await registerUser('PO Lead', 'po@kanban.dev');
  const dev1 = await registerUser('Alice Dev', 'alice@kanban.dev');
  const dev2 = await registerUser('Bob Dev', 'bob@kanban.dev');
  const stakeholder = await registerUser('Stakeholder', 'sh@kanban.dev');

  const project = await Project.create({
    name: 'PulseOps Kanban',
    key: 'PK',
    description: 'Real-time operational monitoring platform.',
    counters: {
      requirement: 1,
      epic: 1,
      story: 2,
      acceptanceCriteria: 2,
      backlogItem: 2,
      sprint: 2,
      task: 4,
    },
    workflowMeta: {
      sprintPlanningReady: true,
      kanbanReady: true,
    },
    ownerId: owner.user._id,
  });

  await ProjectMember.insertMany([
    { projectId: project._id, userId: owner.user._id, role: 'project_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: po.user._id, role: 'product_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: dev1.user._id, role: 'developer', invitedBy: owner.user._id },
    { projectId: project._id, userId: dev2.user._id, role: 'developer', invitedBy: owner.user._id },
    { projectId: project._id, userId: stakeholder.user._id, role: 'stakeholder', invitedBy: owner.user._id },
  ]);

  await ProjectPlan.create({
    projectId: project._id,
    vision: {
      productVisionStatement: 'Monitor incidents in real time.',
      problemStatement: 'Slow incident detection.',
      proposedSolution: 'Webhook alerting pipeline.',
      targetUsers: 'SRE Teams',
      businessGoals: ['Reduce MTTR'],
      projectScope: 'Core monitoring portal',
      expectedOutcomes: 'Faster alerts',
    },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: po.user._id,
    approvedAt: new Date(),
  });

  const reqDoc = await Requirement.create({
    projectId: project._id,
    code: 'REQ-001',
    title: 'Alert Ingestion Pipeline',
    rawText: 'System must ingest and display webhook alerts.',
    requirementType: 'functional',
    priority: 'must',
    status: 'approved',
    approvalStatus: 'approved',
    submittedBy: owner.user._id,
  });

  const epic = await Epic.create({
    projectId: project._id,
    code: 'EPIC-001',
    title: 'Real-Time Alert Engine',
    description: 'Ingest and triage operational alerts.',
    businessValue: 'Immediate incident visibility',
    suggestedPriority: 'must',
    relatedRequirementIds: [reqDoc._id],
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const story1 = await UserStory.create({
    projectId: project._id,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-001',
    title: 'Webhook Alert Receiver',
    userRole: 'SRE',
    goal: 'ingest incoming alerts via webhook',
    businessBenefit: 'incidents appear within seconds',
    description: 'As an SRE, I want to ingest incoming alerts via webhook, so that incidents appear within seconds.',
    suggestedPriority: 'must',
    estimatedStoryPoints: 5,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const story2 = await UserStory.create({
    projectId: project._id,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-002',
    title: 'Alert Escalation Rules',
    userRole: 'SRE',
    goal: 'escalate unacknowledged critical alerts',
    businessBenefit: 'no outage is missed',
    description: 'As an SRE, I want to escalate unacknowledged critical alerts, so that no outage is missed.',
    suggestedPriority: 'should',
    estimatedStoryPoints: 3,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const ac1 = await AcceptanceCriteria.create({
    projectId: project._id,
    userStoryId: story1._id,
    epicId: epic._id,
    code: 'AC-001',
    title: 'Accept signed webhook payload',
    given: 'a valid signed alert payload',
    when: 'POST /webhooks/alerts is called',
    then: 'the alert is persisted and queued within 200ms',
    statement: 'GIVEN valid payload WHEN posted THEN persisted',
    approvalStatus: 'approved',
    createdBy: po.user._id,
  });

  const ac2 = await AcceptanceCriteria.create({
    projectId: project._id,
    userStoryId: story1._id,
    epicId: epic._id,
    code: 'AC-002',
    title: 'Reject invalid signatures',
    given: 'an unsigned payload',
    when: 'POST /webhooks/alerts is called',
    then: 'HTTP 401 is returned cleanly',
    statement: 'GIVEN unsigned payload WHEN posted THEN 401 returned',
    approvalStatus: 'approved',
    createdBy: po.user._id,
  });

  const bl1 = await BacklogItem.create({
    projectId: project._id,
    userStoryId: story1._id,
    epicId: epic._id,
    code: 'BL-001',
    title: story1.title,
    description: story1.description,
    priority: 'must',
    estimatedStoryPoints: 5,
    implementationOrder: 1,
    mvpClassification: 'mvp',
    approvalStatus: 'approved',
    createdBy: po.user._id,
  });

  const bl2 = await BacklogItem.create({
    projectId: project._id,
    userStoryId: story2._id,
    epicId: epic._id,
    code: 'BL-002',
    title: story2.title,
    description: story2.description,
    priority: 'should',
    estimatedStoryPoints: 3,
    implementationOrder: 2,
    mvpClassification: 'mvp',
    approvalStatus: 'approved',
    createdBy: po.user._id,
  });

  await ProductBacklog.create({
    projectId: project._id,
    sprintPlanningReady: true,
    createdBy: po.user._id,
  });

  await TeamCapacity.create({
    projectId: project._id,
    workingDaysPerSprint: 10,
    hoursPerDay: 6,
    focusFactor: 0.8,
    totalAvailableDevHoursPerSprint: 96,
    memberCapacities: [
      { userId: dev1.user._id, availableHoursPerSprint: 14 },
      { userId: dev2.user._id, availableHoursPerSprint: 30 },
    ],
    updatedBy: po.user._id,
  });

  await SprintPlan.create({
    projectId: project._id,
    totalSprints: 2,
    sprintDurationWeeks: 2,
    estimatedProjectDuration: '4 weeks',
    approvalStatus: 'approved',
    kanbanReady: true,
    createdBy: po.user._id,
  });

  const sprint1 = await Sprint.create({
    projectId: project._id,
    sprintNumber: 1,
    code: 'SPR-01',
    name: 'Sprint 1: Core Ingestion',
    goal: 'Deliver core webhook alert receiver and escalation rules',
    durationWeeks: 2,
    relativeWindow: 'Weeks 1-2',
    assignedStories: [
      { userStoryId: story1._id, backlogItemId: bl1._id, storyPoints: 5 },
      { userStoryId: story2._id, backlogItemId: bl2._id, storyPoints: 3 },
    ],
    totalStoryPoints: 8,
    estimatedCapacityPoints: 20,
    estimatedCapacityHours: 96,
    plannedWorkloadHours: 24,
    approvalStatus: 'approved',
    executionStatus: 'active',
    actualStartDate: new Date(),
    createdBy: po.user._id,
  });

  const sprint2 = await Sprint.create({
    projectId: project._id,
    sprintNumber: 2,
    code: 'SPR-02',
    name: 'Sprint 2: Hardening',
    goal: 'Polish alerting dashboard',
    durationWeeks: 2,
    relativeWindow: 'Weeks 3-4',
    assignedStories: [],
    totalStoryPoints: 0,
    estimatedCapacityPoints: 20,
    estimatedCapacityHours: 96,
    plannedWorkloadHours: 0,
    approvalStatus: 'approved',
    executionStatus: 'planned',
    createdBy: po.user._id,
  });

  const task1 = await Task.create({
    projectId: project._id,
    sprintId: sprint1._id,
    userStoryId: story1._id,
    backlogItemId: bl1._id,
    epicId: epic._id,
    relatedAcceptanceCriteriaIds: [ac1._id, ac2._id],
    code: 'TASK-001',
    title: 'Implement webhook signature middleware',
    description: 'Verify HMAC signature on incoming webhook requests.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: dev1.user._id,
    assignmentStatus: 'assigned',
    estimatedHours: 8,
    priority: 'critical',
    dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // overdue
    boardOrder: 0,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: po.user._id,
  });

  const task2 = await Task.create({
    projectId: project._id,
    sprintId: sprint1._id,
    userStoryId: story1._id,
    backlogItemId: bl1._id,
    epicId: epic._id,
    relatedAcceptanceCriteriaIds: [ac1._id],
    code: 'TASK-002',
    title: 'Build alert persistence worker',
    description: 'Persist validated alerts into MongoDB queue.',
    category: 'database',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: dev1.user._id,
    assignmentStatus: 'assigned',
    estimatedHours: 10, // pushes dev1 to 18h > 14h capacity
    priority: 'high',
    dependencies: [{ prerequisiteTaskId: task1._id, reason: 'Needs middleware first' }],
    boardOrder: 1,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: po.user._id,
  });

  const task3 = await Task.create({
    projectId: project._id,
    sprintId: sprint1._id,
    userStoryId: story2._id,
    backlogItemId: bl2._id,
    epicId: epic._id,
    code: 'TASK-003',
    title: 'Add escalation timer scheduler',
    description: 'Escalate unacknowledged alerts after SLA timeout.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: null,
    assignmentStatus: 'unassigned',
    estimatedHours: 6,
    priority: 'medium',
    boardOrder: 2,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: po.user._id,
  });

  // Unapproved task must NOT appear on Kanban Board
  await Task.create({
    projectId: project._id,
    sprintId: sprint1._id,
    userStoryId: story2._id,
    backlogItemId: bl2._id,
    epicId: epic._id,
    code: 'TASK-004',
    title: 'Unapproved experimental metric task',
    description: 'Should stay hidden until approved in Sprint Planning.',
    category: 'testing_qa',
    recommendedTeamRole: 'QA Engineer',
    estimatedHours: 4,
    approvalStatus: 'pending_review',
    executionStatus: 'todo',
    createdBy: po.user._id,
  });

  return {
    owner,
    po,
    dev1,
    dev2,
    stakeholder,
    project,
    sprint1,
    sprint2,
    story1,
    story2,
    ac1,
    ac2,
    task1,
    task2,
    task3,
  };
}

describe('Phase 9: Kanban Board, Execution, QA, AI Insights & Sprint Completion', () => {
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
      Requirement.deleteMany({}),
      Epic.deleteMany({}),
      UserStory.deleteMany({}),
      AcceptanceCriteria.deleteMany({}),
      BacklogItem.deleteMany({}),
      ProductBacklog.deleteMany({}),
      SprintPlan.deleteMany({}),
      TeamCapacity.deleteMany({}),
      Sprint.deleteMany({}),
      Task.deleteMany({}),
      TaskComment.deleteMany({}),
      TaskActivity.deleteMany({}),
      TaskBlocker.deleteMany({}),
      SprintAnalysis.deleteMany({}),
      TaskReallocationRecommendation.deleteMany({}),
      SprintReview.deleteMany({}),
      AIGenerationLog.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  test('Kanban board loads only approved tasks without generating new tasks and handles empty sprints safely', async () => {
    const { po, project, sprint1, sprint2 } = await seedActiveSprintScenario();

    const boardRes = await request(app)
      .get(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/board`)
      .set('Authorization', `Bearer ${po.token}`);

    assert.equal(boardRes.status, 200);
    const board = boardRes.body.data;
    assert.equal(board.tasks.length, 3);
    assert.equal(board.unapprovedTasksCount, 1);
    assert.equal(board.columns.todo.length, 3);
    assert.equal(board.progress.overdueTasksCount, 1);
    assert.ok(board.progress.timelineNote);

    // Workload shows only registered ProjectMembers (zero fake names) + 1 unassigned task
    assert.equal(board.workload.members.length, 5);
    assert.equal(board.workload.unassignedTasksCount, 1);
    assert.equal(board.workload.unassignedHours, 6);

    // Empty sprint 2 handles division-by-zero cleanly
    const emptyBoard = await request(app)
      .get(`/api/v1/projects/${project._id}/sprints/${sprint2._id}/board`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(emptyBoard.status, 200);
    assert.equal(emptyBoard.body.data.progress.totalTasks, 0);
    assert.equal(emptyBoard.body.data.progress.taskCompletionPercent, 0);
    assert.equal(emptyBoard.body.data.progress.storyPointsCompletionPercent, 0);
    assert.equal(await Task.countDocuments({ projectId: project._id }), 4);
  });

  test('Enforces transition order, dependency completion, RBAC review guard, return reason, and optimistic concurrency', async () => {
    const { po, dev1, stakeholder, project, sprint1, task1, task2 } =
      await seedActiveSprintScenario();

    // Stakeholder cannot move tasks
    const shMove = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(shMove.status, 403);

    // Cannot jump todo -> done
    const skipDone = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });
    assert.equal(skipDone.status, 400);
    assert.equal(skipDone.body.error.code, 'INVALID_STATUS_TRANSITION');

    // Dependent task2 cannot start until prerequisite task1 is done
    const depBlocked = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(depBlocked.status, 409);
    assert.equal(depBlocked.body.error.code, 'DEPENDENCY_INCOMPLETE');

    // Version conflict returns 409
    const staleVersion = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress', expectedVersion: 99 });
    assert.equal(staleVersion.status, 409);
    assert.equal(staleVersion.body.error.code, 'TASK_VERSION_CONFLICT');

    // Developer moves task1: todo -> in_progress -> in_review
    const toProg = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(toProg.status, 200);

    const toReview = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });
    assert.equal(toReview.status, 200);

    // Developer cannot bypass review to move into testing (403)
    const devApproveReview = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'testing' });
    assert.equal(devApproveReview.status, 403);
    assert.equal(devApproveReview.body.error.code, 'UNAUTHORIZED_REVIEW_TRANSITION');

    // Returning from review without a reason fails (400)
    const missingReason = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(missingReason.status, 400);
    assert.equal(missingReason.body.error.code, 'RETURN_REASON_REQUIRED');

    // PO returns with reason, dev resubmits, PO moves to testing & done
    const rejectedReview = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'in_progress', reason: 'Add unit test for invalid signature' });
    assert.equal(rejectedReview.status, 200);

    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });

    const toTesting = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'testing' });
    assert.equal(toTesting.status, 200);

    const toDone = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });
    assert.equal(toDone.status, 200);

    // Now task2 dependency is unblocked
    const depUnblocked = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(depUnblocked.status, 200);

    const updatedSprint = await Sprint.findById(sprint1._id);
    assert.ok(updatedSprint);
  });

  test('Blockers, effort logging, comments, activity log & Acceptance Criteria story completion rules', async () => {
    const { po, dev1, project, sprint1, story1, ac1, ac2, task1, task2 } =
      await seedActiveSprintScenario();

    // Advance task1 to in_progress
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });

    // Log effort and add comment
    const effortRes = await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/${task1._id}/effort`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ incrementHours: 3.5, note: 'Implemented HMAC verification' });
    assert.equal(effortRes.status, 200);
    assert.equal(effortRes.body.data.task.actualHours, 3.5);

    const commentRes = await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/${task1._id}/comments`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ body: 'Ready for security review soon.', commentType: 'comment' });
    assert.equal(commentRes.status, 201);

    // Report blocker
    const blockerRes = await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/${task1._id}/blockers`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({
        title: 'Missing webhook secret in staging env',
        description: 'Need DevOps to provision WEBHOOK_SECRET.',
        severity: 'high',
        category: 'environment',
      });
    assert.equal(blockerRes.status, 201);
    const blockerId = blockerRes.body.data.blocker._id;

    // Blocked task stays in current column with isBlocked flag and cannot advance forward
    const blockedMove = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });
    assert.equal(blockedMove.status, 409);
    assert.equal(blockedMove.body.error.code, 'TASK_BLOCKED');

    // Developer cannot resolve blocker (403); PO resolves it
    const devResolve = await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/${task1._id}/blockers/${blockerId}/resolve`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ resolutionNotes: 'Trying to resolve myself' });
    assert.equal(devResolve.status, 403);

    const poResolve = await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/${task1._id}/blockers/${blockerId}/resolve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ resolutionNotes: 'Provisioned staging secret.' });
    assert.equal(poResolve.status, 200);

    // Fail AC-002 -> unauthorized dev blocked (403), PO succeeds and blocks finishing task1
    const devAc = await request(app)
      .post(`/api/v1/projects/${project._id}/acceptance-criteria/${ac2._id}/verify`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ verificationStatus: 'passed' });
    assert.equal(devAc.status, 403);

    await request(app)
      .post(`/api/v1/projects/${project._id}/acceptance-criteria/${ac2._id}/verify`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ verificationStatus: 'failed', testingNotes: 'Returned 500 instead of 401', taskId: task1._id });

    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'testing' });

    const failAcBlocksDone = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });
    assert.equal(failAcBlocksDone.status, 409);
    assert.equal(failAcBlocksDone.body.error.code, 'ACCEPTANCE_CRITERIA_FAILED');

    // Pass both ACs, finish both story1 tasks -> story1 becomes completed ONLY after both tasks done & both ACs passed
    await request(app)
      .post(`/api/v1/projects/${project._id}/acceptance-criteria/${ac2._id}/verify`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ verificationStatus: 'passed', testingNotes: '401 verified', taskId: task1._id });

    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });

    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'testing' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task2._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });

    // AC-001 is still pending, so story1 MUST stay in_progress
    const midStory = await UserStory.findById(story1._id);
    assert.equal(midStory.executionStatus, 'in_progress');

    // Passing AC-001 marks story1 as completed automatically
    const finalAc = await request(app)
      .post(`/api/v1/projects/${project._id}/acceptance-criteria/${ac1._id}/verify`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ verificationStatus: 'passed', testingNotes: '200ms SLA verified', taskId: task2._id });
    assert.equal(finalAc.status, 200);
    assert.equal(finalAc.body.data.storyExecutionStatus, 'completed');

    // Verify activity trail recorded everything
    const detailRes = await request(app)
      .get(`/api/v1/projects/${project._id}/tasks/${task1._id}/details`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(detailRes.status, 200);
    assert.ok(detailRes.body.data.activities.length >= 6);
    const boardAfter = await request(app)
      .get(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/board`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(boardAfter.body.data.progress.completedStoryPoints, 5);
  });

  test('AI Sprint Progress Analysis, human-approved Task Reallocation, Sprint Completion, Snapshot lock & Sprint Review', async () => {
    const { po, dev1, dev2, stakeholder, project, sprint1, sprint2, task1, task2, task3 } =
      await seedActiveSprintScenario();

    // Malformed Gemini analysis returns 502 cleanly
    setGeminiAdapterForTests(async () => ({ text: 'broken json' }));
    const badAi = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/analyze-progress`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(badAi.status, 502);

    // Valid AI Sprint Progress Analysis
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        overallHealth: 'at_risk',
        healthScore: 62,
        summary: 'TASK-001 is overdue and Alice Dev exceeds sprint capacity.',
        bottlenecks: [
          {
            title: 'Backend overload on Alice Dev',
            severity: 'high',
            description: 'Alice Dev is assigned 18h vs 14h capacity.',
            affectedTaskCodes: ['TASK-002'],
          },
        ],
        atRiskTaskCodes: ['TASK-001', 'TASK-002'],
        recommendations: [
          {
            title: 'Rebalance TASK-002 to Bob Dev',
            actionType: 'reallocation',
            rationale: 'Bob Dev has 30h available capacity.',
            priority: 'high',
          },
        ],
      }),
    }));

    const analysisRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/analyze-progress`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(analysisRes.status, 200);
    assert.equal(analysisRes.body.data.analysis.overallHealth, 'at_risk');

    // AI Task Reallocation Recommendations (pending until approved)
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        summary: 'Rebalance TASK-002 and TASK-003 to Bob Dev (30h capacity).',
        recommendations: [
          {
            taskCode: 'TASK-002',
            toAssigneeEmail: 'bob@kanban.dev',
            reason: 'Alice Dev is overloaded at 18h/14h capacity.',
            expectedImpact: 'Brings Alice under 100% utilization.',
          },
          {
            taskCode: 'TASK-003',
            toAssigneeEmail: 'bob@kanban.dev',
            reason: 'TASK-003 is unassigned.',
            expectedImpact: 'Covers escalation scheduler delivery.',
          },
        ],
      }),
    }));

    const reallocRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/reallocate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(reallocRes.status, 200);
    const plan = reallocRes.body.data.reallocationPlan;
    assert.equal(plan.recommendations.length, 2);

    // Not automatically applied yet
    assert.equal(String((await Task.findById(task2._id)).assigneeId), String(dev1.user._id));

    // Developer cannot approve reallocation (403)
    const devDecide = await request(app)
      .post(
        `/api/v1/projects/${project._id}/sprints/${sprint1._id}/reallocate/${plan._id}/items/${plan.recommendations[0]._id}/decide`
      )
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ decision: 'approved' });
    assert.equal(devDecide.status, 403);

    // PO approves TASK-002 -> Bob Dev & rejects TASK-003
    const approveRealloc = await request(app)
      .post(
        `/api/v1/projects/${project._id}/sprints/${sprint1._id}/reallocate/${plan._id}/items/${plan.recommendations[0]._id}/decide`
      )
      .set('Authorization', `Bearer ${po.token}`)
      .send({ decision: 'approved', decisionNote: 'Balances workload' });
    assert.equal(approveRealloc.status, 200);
    assert.equal(String((await Task.findById(task2._id)).assigneeId), String(dev2.user._id));

    const rejectRealloc = await request(app)
      .post(
        `/api/v1/projects/${project._id}/sprints/${sprint1._id}/reallocate/${plan._id}/items/${plan.recommendations[1]._id}/decide`
      )
      .set('Authorization', `Bearer ${po.token}`)
      .send({ decision: 'rejected' });
    assert.equal(rejectRealloc.status, 200);
    assert.equal((await Task.findById(task3._id)).assigneeId, null);

    // Finish task1 so Sprint 1 has 1 completed + 2 incomplete tasks before Sprint Completion
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_progress' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'in_review' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'testing' });
    await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'done' });

    // Developer cannot complete sprint (403)
    const devComplete = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/complete`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ incompleteTaskAction: 'move_to_next_sprint', targetSprintId: sprint2._id });
    assert.equal(devComplete.status, 403);

    // PO completes Sprint 1 moving incomplete tasks to planned Sprint 2
    const completeRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/complete`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        incompleteTaskAction: 'move_to_next_sprint',
        targetSprintId: sprint2._id,
        completionNotes: 'Shipped webhook signature checks; carried over worker + scheduler.',
      });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.sprint.executionStatus, 'completed');
    assert.equal(completeRes.body.data.completionSnapshot.completedTasksCount, 1);
    assert.equal(completeRes.body.data.completionSnapshot.incompleteTasksCount, 3);
    assert.equal(completeRes.body.data.movedTasksCount, 3);

    // Task2 is now in Sprint 2
    const movedTask2 = await Task.findById(task2._id);
    assert.equal(String(movedTask2.sprintId), String(sprint2._id));

    // Completed Sprint 1 is locked against edits
    const lockedMove = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${task1._id}/move`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ targetStatus: 'in_progress', reason: 'Try reopening completed sprint' });
    assert.equal(lockedMove.status, 409);
    assert.equal(lockedMove.body.error.code, 'SPRINT_COMPLETED_LOCKED');

    // Generate AI Sprint Review & Retrospective Report
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        goalAssessment: 'partially_achieved',
        summary: 'Webhook signature checks completed; carryover queued cleanly for Sprint 2.',
        achievements: ['Delivered HMAC webhook verification (TASK-001).'],
        incompleteWorkSummary: ['TASK-002 and TASK-003 carried into Sprint 2.'],
        carryoverRecommendations: ['Keep TASK-002 assigned to Bob Dev in Sprint 2.'],
        retrospectiveInsights: {
          wentWell: ['Early blocker resolution unblocked review pipeline.'],
          needsImprovement: ['Balance heavy tasks earlier in sprint planning.'],
          actionItems: [
            {
              title: 'Run capacity rebalancing check mid-sprint',
              ownerRole: 'Scrum Master / PO',
              priority: 'high',
            },
          ],
        },
      }),
    }));

    const reviewRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/review`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.body.data.review.goalAssessment, 'partially_achieved');

    // Developer & Stakeholder add retrospective feedback
    const fbRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/review/feedback`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({
        sentiment: 'positive',
        feedback: 'Rebalancing TASK-002 helped keep Sprint 2 realistic.',
        actionSuggestion: 'Automate staging secret checks',
      });
    assert.equal(fbRes.status, 201);
    assert.equal(fbRes.body.data.review.developerFeedback.length, 1);

    const shFbRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sprint1._id}/review/feedback`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({ sentiment: 'neutral', feedback: 'Looking forward to Sprint 2 alert SLA.' });
    assert.equal(shFbRes.status, 201);

    // Verify 9-stage progress & 8-hop traceability completion
    const [progRes, traceRes] = await Promise.all([
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/progress`)
        .set('Authorization', `Bearer ${dev1.token}`),
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/traceability`)
        .set('Authorization', `Bearer ${dev1.token}`),
    ]);
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.progress.stages[8].key, 'development');
    assert.equal(progRes.body.data.progress.stages[8].status, 'completed');
    assert.equal(traceRes.body.data.traceability.summary.kanbanCompleted, true);
    assert.equal(traceRes.body.data.traceability.summary.workflowCompleted, true);
  });
});
