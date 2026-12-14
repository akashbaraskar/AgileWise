process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-story-dev-kanban-secret';

const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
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
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { StoryActivity } = require('../models/StoryActivity');

let mongoServer;

async function registerUser(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return res.body.data;
}

async function seedProjectForStoryWorkflow() {
  const owner = await registerUser('Owner Lead', 'owner@storyflow.dev');
  const dev1 = await registerUser('Dev One', 'dev1@storyflow.dev');
  const dev2 = await registerUser('Dev Two', 'dev2@storyflow.dev');

  const createProj = await request(app)
    .post('/api/v1/projects')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({
      name: 'AgileFlow Platform',
      key: 'AF',
      description: 'Enterprise Agile delivery & tracking platform.',
    });
  assert.equal(createProj.status, 201);
  const projectId = createProj.body.data.project._id;

  await ProjectMember.insertMany([
    { projectId, userId: dev1.user._id, role: 'developer', invitedBy: owner.user._id },
    { projectId, userId: dev2.user._id, role: 'developer', invitedBy: owner.user._id },
  ]);

  await ProjectPlan.create({
    projectId,
    vision: { productVisionStatement: 'Deliver reliable sprint workflows.' },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: owner.user._id,
    approvedAt: new Date(),
  });

  const reqDoc = await Requirement.create({
    projectId,
    code: 'AF-REQ-1',
    title: 'Sprint Delivery Core',
    rawText: 'Support prioritized story development and Kanban tracking.',
    requirementType: 'functional',
    priority: 'must',
    status: 'approved',
    approvalStatus: 'approved',
    submittedBy: owner.user._id,
  });

  const epic = await Epic.create({
    projectId,
    code: 'AF-EP-1',
    title: 'Core Execution',
    description: 'Execution & tracking epic.',
    businessValue: 'End-to-end delivery',
    relatedRequirementIds: [reqDoc._id],
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  // Low priority story created first, Critical story created second -> sorting must put Critical first!
  const storyLow = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-001',
    title: 'Export CSV Summary',
    userRole: 'Manager',
    goal: 'export sprint summary to CSV',
    businessBenefit: 'easy reporting',
    description: 'As a Manager, I want to export sprint summary to CSV, so that reporting is easy.',
    suggestedPriority: 'could',
    estimatedStoryPoints: 2,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const storyCritical = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-002',
    title: 'Implement OAuth Session Guard',
    userRole: 'Developer',
    goal: 'enforce token validation on protected endpoints',
    businessBenefit: 'secure API access',
    description: 'As a Developer, I want to enforce token validation on protected endpoints, so that APIs stay secure.',
    suggestedPriority: 'must',
    estimatedStoryPoints: 5,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const storyHigh = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-003',
    title: 'Add Audit Trail Pagination',
    userRole: 'Admin',
    goal: 'paginate audit logs efficiently',
    businessBenefit: 'fast dashboard loads',
    description: 'As an Admin, I want to paginate audit logs efficiently, so that dashboards load fast.',
    suggestedPriority: 'should',
    estimatedStoryPoints: 3,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const storyBacklogOnly = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-004',
    title: 'Dark Theme Accent Picker',
    userRole: 'User',
    goal: 'customize UI accent colors',
    businessBenefit: 'personalized experience',
    description: 'As a User, I want to customize UI accent colors, so that the UI feels personalized.',
    suggestedPriority: 'could',
    estimatedStoryPoints: 2,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const acCritical = await AcceptanceCriteria.create({
    projectId,
    userStoryId: storyCritical._id,
    epicId: epic._id,
    code: 'AC-001',
    title: 'Reject missing bearer tokens with 401',
    given: 'an unauthenticated request',
    when: 'GET /protected is called',
    then: 'HTTP 401 is returned',
    statement: 'GIVEN unauthenticated request WHEN called THEN 401 returned',
    approvalStatus: 'approved',
    verificationStatus: 'pending',
    createdBy: owner.user._id,
  });

  const blLow = await BacklogItem.create({
    projectId,
    userStoryId: storyLow._id,
    epicId: epic._id,
    code: 'BL-001',
    title: storyLow.title,
    description: storyLow.description,
    priority: 'could',
    estimatedStoryPoints: 2,
    implementationOrder: 3,
    mvpClassification: 'post_mvp',
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const blCritical = await BacklogItem.create({
    projectId,
    userStoryId: storyCritical._id,
    epicId: epic._id,
    code: 'BL-002',
    title: storyCritical.title,
    description: storyCritical.description,
    priority: 'must',
    estimatedStoryPoints: 5,
    implementationOrder: 1,
    mvpClassification: 'mvp',
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const blHigh = await BacklogItem.create({
    projectId,
    userStoryId: storyHigh._id,
    epicId: epic._id,
    code: 'BL-003',
    title: storyHigh.title,
    description: storyHigh.description,
    priority: 'should',
    estimatedStoryPoints: 3,
    implementationOrder: 2,
    mvpClassification: 'mvp',
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  await ProductBacklog.create({
    projectId,
    sprintPlanningReady: true,
    createdBy: owner.user._id,
  });

  await SprintPlan.create({
    projectId,
    totalSprints: 1,
    sprintDurationWeeks: 2,
    estimatedProjectDuration: '2 weeks',
    approvalStatus: 'approved',
    kanbanReady: true,
    createdBy: owner.user._id,
  });

  const sprint1 = await Sprint.create({
    projectId,
    sprintNumber: 1,
    code: 'SPR-01',
    name: 'Sprint 1: Core Security',
    goal: 'Deliver OAuth guard, audit pagination, and CSV export',
    durationWeeks: 2,
    assignedStories: [
      { userStoryId: storyLow._id, backlogItemId: blLow._id, storyPoints: 2 },
      { userStoryId: storyCritical._id, backlogItemId: blCritical._id, storyPoints: 5 },
      { userStoryId: storyHigh._id, backlogItemId: blHigh._id, storyPoints: 3 },
    ],
    totalStoryPoints: 10,
    estimatedCapacityPoints: 20,
    approvalStatus: 'approved',
    executionStatus: 'active',
    actualStartDate: new Date(),
    createdBy: owner.user._id,
  });

  await Task.create({
    projectId,
    sprintId: sprint1._id,
    userStoryId: storyCritical._id,
    backlogItemId: blCritical._id,
    epicId: epic._id,
    code: 'TASK-001',
    title: 'Implement JWT middleware',
    description: 'Validate bearer JWT and attach user context.',
    category: 'backend',
    recommendedTeamRole: 'Backend Developer',
    estimatedHours: 6,
    priority: 'critical',
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: owner.user._id,
  });

  return {
    owner,
    dev1,
    dev2,
    projectId,
    sprint1,
    storyLow,
    storyCritical,
    storyHigh,
    storyBacklogOnly,
    acCritical,
  };
}

describe('Development & Kanban Board Separation, Priority Queue, Sync & QA Gating', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Promise.all(
      Object.values(mongoose.connection.collections).map((c) => c.deleteMany({}))
    );
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  test('Phase 7 title, priority sorting, highest-priority selection, checklist gating, parallel dev conflict guard & QA->Done sync', async () => {
    const {
      owner,
      dev1,
      dev2,
      projectId,
      storyLow,
      storyCritical,
      storyHigh,
      storyBacklogOnly,
      acCritical,
    } = await seedProjectForStoryWorkflow();

    // 1. Verify Phase 7 renamed to "Product Backlog & Prioritisation"
    const progRes = await request(app)
      .get(`/api/v1/projects/${projectId}/workflow/progress`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(progRes.status, 200);
    const stage7 = progRes.body.data.progress.stages.find((s) => s.key === 'backlog');
    assert.equal(stage7.title, 'Product Backlog & Prioritisation');

    // 2. Fetch Development stories -> sorted Critical (US-002), High (US-003), Medium/Could (US-001)
    const devRes = await request(app)
      .get(`/api/v1/projects/${projectId}/development/stories`)
      .set('Authorization', `Bearer ${dev1.token}`);
    assert.equal(devRes.status, 200);
    const queue = devRes.body.data.stories;
    assert.equal(queue.length, 3);
    assert.deepEqual(
      queue.map((s) => s.code),
      ['US-002', 'US-003', 'US-001']
    );
    assert.equal(devRes.body.data.highestPriorityPendingStoryId, String(storyCritical._id));
    assert.equal(queue[0].isHighestPriorityPending, true);

    // 3. Kanban Board shows 7 columns with Product Backlog (US-004) & Ready for Development (3 sprint stories)
    const initialBoard = await request(app)
      .get(`/api/v1/projects/${projectId}/kanban/board`)
      .set('Authorization', `Bearer ${dev1.token}`);
    assert.equal(initialBoard.status, 200);
    assert.equal(initialBoard.body.data.columns.product_backlog.length, 1);
    assert.equal(initialBoard.body.data.columns.product_backlog[0].code, 'US-004');
    assert.equal(initialBoard.body.data.columns.ready_for_development.length, 3);
    assert.equal(storyBacklogOnly.code, 'US-004');

    // 4. Dev1 clicks Start Development on US-002 -> moves to In Progress and syncs to Kanban
    const startRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/start`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ expectedVersion: 0 });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.story.developmentStatus, 'in_progress');
    assert.equal(startRes.body.data.story.workflowStatus, 'in_progress');
    assert.equal(String(startRes.body.data.story.assignedDeveloperId._id), String(dev1.user._id));

    // Concurrent Start Development by Dev2 on the same story fails with 409!
    const conflictRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/start`)
      .set('Authorization', `Bearer ${dev2.token}`)
      .send({ expectedVersion: 0 });
    assert.equal(conflictRes.status, 409);

    // Meanwhile Dev2 CAN start US-003 in parallel!
    const parallelRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/stories/${storyHigh._id}/start`)
      .set('Authorization', `Bearer ${dev2.token}`)
      .send({ expectedVersion: 0 });
    assert.equal(parallelRes.status, 200);
    assert.equal(parallelRes.body.data.story.developmentStatus, 'in_progress');

    // Now highest-priority pending story automatically advances to US-001!
    const midDevRes = await request(app)
      .get(`/api/v1/projects/${projectId}/development/stories`)
      .set('Authorization', `Bearer ${dev1.token}`);
    assert.equal(midDevRes.body.data.highestPriorityPendingStoryId, String(storyLow._id));

    // 5. Dev1 adds implementation note and submits US-002 for Code Review
    const noteRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/notes`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ content: 'Added JWT verification middleware and 401 guard.', noteType: 'note' });
    assert.equal(noteRes.status, 201);

    const reviewSubmitRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/status`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'code_review' });
    assert.equal(reviewSubmitRes.status, 200);
    assert.equal(reviewSubmitRes.body.data.story.developmentStatus, 'code_review');

    // Cannot mark Development Completed while checklist is incomplete!
    const blockedDevDone = await request(app)
      .patch(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/status`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'development_completed', confirmDevelopmentCompleted: true });
    assert.equal(blockedDevDone.status, 400);
    assert.equal(blockedDevDone.body.error.code, 'CHECKLIST_INCOMPLETE');

    // Complete all checklist items
    for (const item of reviewSubmitRes.body.data.story.implementationChecklist) {
      const toggleRes = await request(app)
        .patch(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/checklist`)
        .set('Authorization', `Bearer ${dev1.token}`)
        .send({ action: 'toggle', itemId: item._id, completed: true });
      assert.equal(toggleRes.status, 200);
    }

    // Cannot mark Development Completed without explicit confirmation!
    const noConfirmRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/status`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'development_completed', confirmDevelopmentCompleted: false });
    assert.equal(noConfirmRes.status, 400);
    assert.equal(noConfirmRes.body.error.code, 'CONFIRMATION_REQUIRED');

    // Explicit confirmation marks Development Completed and moves Kanban to Testing / QA
    const devCompletedRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/status`)
      .set('Authorization', `Bearer ${dev1.token}`)
      .send({ targetStatus: 'development_completed', confirmDevelopmentCompleted: true });
    assert.equal(devCompletedRes.status, 200);
    assert.equal(devCompletedRes.body.data.story.developmentStatus, 'development_completed');
    assert.equal(devCompletedRes.body.data.story.workflowStatus, 'testing');

    // 6. Verify Kanban Board shows US-002 in Testing / QA, US-003 in In Progress, US-001 in Ready for Dev
    const midBoard = await request(app)
      .get(`/api/v1/projects/${projectId}/kanban/board`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(midBoard.status, 200);
    assert.equal(midBoard.body.data.columns.testing.length, 1);
    assert.equal(midBoard.body.data.columns.testing[0].code, 'US-002');
    assert.equal(midBoard.body.data.columns.in_progress.length, 1);
    assert.equal(midBoard.body.data.columns.ready_for_development.length, 1);

    // 7. Invalid Kanban transitions are blocked (e.g. Ready for Dev -> Done, Testing -> Done before QA pass)
    const invalidJump = await request(app)
      .patch(`/api/v1/projects/${projectId}/kanban/stories/${storyLow._id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ targetColumn: 'done' });
    assert.equal(invalidJump.status, 400);
    assert.equal(invalidJump.body.error.code, 'INVALID_STATUS_TRANSITION');

    const prematureDone = await request(app)
      .patch(`/api/v1/projects/${projectId}/kanban/stories/${storyCritical._id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ targetColumn: 'done' });
    assert.equal(prematureDone.status, 409);
    assert.equal(prematureDone.body.error.code, 'QA_VERIFICATION_REQUIRED');

    // 8. Verify Acceptance Criterion & Pass QA -> story moves to Done cleanly
    await AcceptanceCriteria.findByIdAndUpdate(acCritical._id, {
      $set: { verificationStatus: 'passed', verifiedAt: new Date(), verifiedBy: owner.user._id },
    });

    const qaPassRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/stories/${storyCritical._id}/qa`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ qaStatus: 'passed', qaNotes: 'All token guard tests passed.' });
    assert.equal(qaPassRes.status, 200);
    assert.equal(qaPassRes.body.data.story.workflowStatus, 'done');
    assert.equal(qaPassRes.body.data.story.executionStatus, 'completed');

    // 9. Verify StoryActivity log captured transitions
    const activityCount = await StoryActivity.countDocuments({
      projectId,
      userStoryId: storyCritical._id,
    });
    assert.ok(activityCount >= 5);
  });
});
