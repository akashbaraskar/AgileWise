process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-devphase-test-secret';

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
const { DevelopmentGuide } = require('../models/DevelopmentGuide');
const { DevelopmentWorkspace } = require('../models/DevelopmentWorkspace');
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

async function seedFullWorkflowThroughSprintPlanning() {
  const owner = await registerUser('Solo Owner', 'owner@devphase.dev');
  const dev = await registerUser('Nina Dev', 'nina@devphase.dev');

  // Step 1: Project Creation (name + description only)
  const createRes = await request(app)
    .post('/api/v1/projects')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({
      name: 'FinLedger Core API',
      description: 'Multi-tenant double-entry ledger service built with Express and MongoDB.',
    });
  assert.equal(createRes.status, 201);
  const projectId = createRes.body.data.project._id;

  await ProjectMember.create({
    projectId,
    userId: dev.user._id,
    role: 'developer',
    invitedBy: owner.user._id,
  });

  // Step 2: Approved Project Plan (tech stack & system architecture)
  const planDoc = await ProjectPlan.create({
    projectId,
    vision: {
      productVisionStatement: 'Provide deterministic double-entry accounting APIs.',
      problemStatement: 'Manual ledger reconciliation is error-prone.',
      proposedSolution: 'Immutable journal posting engine with idempotency keys.',
      targetUsers: 'Fintech engineering teams',
      businessGoals: ['100% balanced journal postings'],
      projectScope: 'Ledger accounts, journal entries, trial balance',
      expectedOutcomes: 'Auditable financial ledger',
    },
    architecture: {
      architectureStyle: 'Modular Monolith',
      majorModules: [
        { name: 'LedgerEngine', responsibility: 'Enforces atomic balanced postings' },
        { name: 'AuthGuard', responsibility: 'Validates JWT and tenant claims' },
      ],
      systemComponents: [
        { name: 'REST API Gateway', description: 'Express JSON routers with Zod validation' },
        { name: 'MongoDB Replica Set', description: 'Supports multi-document ACID sessions' },
      ],
      dataFlowOverview: 'Client -> Validation -> Idempotent Ledger Service -> MongoDB Session',
      securityConsiderations: ['JWT auth', 'Idempotency key enforcement'],
      scalabilityConsiderations: ['Indexed account balances'],
    },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: owner.user._id,
    approvedAt: new Date(),
  });

  await TechnologyRecommendation.create({
    projectId,
    projectPlanId: planDoc._id,
    stackRationale: 'Deterministic Express + MongoDB ACID transactions.',
    technologies: [
      {
        category: 'backend',
        technologyName: 'Node.js + Express',
        purpose: 'REST API server',
        suitabilityReason: 'Fast JSON handling and modular routing',
      },
      {
        category: 'database',
        technologyName: 'MongoDB',
        purpose: 'Operational ledger storage',
        suitabilityReason: 'Supports replica-set transactions',
      },
    ],
  });

  // Step 3-6: Requirement -> Epic -> User Story -> Acceptance Criteria
  const reqDoc = await Requirement.create({
    projectId,
    code: 'REQ-001',
    title: 'Double-Entry Journal Posting',
    rawText: 'Every journal transaction must balance total debits and credits.',
    requirementType: 'functional',
    priority: 'must',
    status: 'approved',
    approvalStatus: 'approved',
    submittedBy: owner.user._id,
  });

  const epic = await Epic.create({
    projectId,
    code: 'EPIC-001',
    title: 'Ledger Posting Engine',
    description: 'Core balanced ledger posting workflows.',
    businessValue: 'Prevents imbalanced ledger state',
    suggestedPriority: 'must',
    relatedRequirementIds: [reqDoc._id],
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const story1 = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-001',
    title: 'Post Balanced Journal Entry',
    userRole: 'Accountant',
    goal: 'submit debit and credit legs atomically',
    businessBenefit: 'ledger stays balanced',
    description: 'As an Accountant, I want to submit debit and credit legs atomically.',
    suggestedPriority: 'must',
    estimatedStoryPoints: 5,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const story2 = await UserStory.create({
    projectId,
    epicId: epic._id,
    relatedRequirementIds: [reqDoc._id],
    code: 'US-002',
    title: 'Query Account Balance',
    userRole: 'Auditor',
    goal: 'inspect real-time account balances',
    businessBenefit: 'audit readiness',
    description: 'As an Auditor, I want to inspect real-time account balances.',
    suggestedPriority: 'should',
    estimatedStoryPoints: 3,
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const ac1 = await AcceptanceCriteria.create({
    projectId,
    userStoryId: story1._id,
    epicId: epic._id,
    code: 'AC-001',
    title: 'Reject unbalanced postings',
    given: 'total debits do not equal total credits',
    when: 'POST /journals is invoked',
    then: 'HTTP 400 is returned and zero entries are persisted',
    statement: 'GIVEN unbalanced legs WHEN posted THEN HTTP 400',
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  const ac2 = await AcceptanceCriteria.create({
    projectId,
    userStoryId: story2._id,
    epicId: epic._id,
    code: 'AC-002',
    title: 'Return live ledger balance',
    given: 'committed journal postings exist',
    when: 'GET /accounts/:id/balance is requested',
    then: 'exact net balance is returned',
    statement: 'GIVEN committed postings WHEN queried THEN exact net balance',
    approvalStatus: 'approved',
    createdBy: owner.user._id,
  });

  // Step 7: Product Backlog
  const bl1 = await BacklogItem.create({
    projectId,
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
    createdBy: owner.user._id,
  });

  const bl2 = await BacklogItem.create({
    projectId,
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
    createdBy: owner.user._id,
  });

  await ProductBacklog.create({
    projectId,
    sprintPlanningReady: true,
    createdBy: owner.user._id,
  });

  // Step 8 & 9: Sprint Planning + Task Allocation
  await TeamCapacity.create({
    projectId,
    workingDaysPerSprint: 10,
    hoursPerDay: 6,
    focusFactor: 0.8,
    totalAvailableDevHoursPerSprint: 48,
    memberCapacities: [{ userId: dev.user._id, availableHoursPerSprint: 30 }],
    updatedBy: owner.user._id,
  });

  const sprintPlan = await SprintPlan.create({
    projectId,
    totalSprints: 2,
    sprintDurationWeeks: 2,
    estimatedProjectDuration: '4 weeks',
    approvalStatus: 'pending_review', // start unapproved first to verify validation guard
    kanbanReady: false,
    createdBy: owner.user._id,
  });

  const sprint1 = await Sprint.create({
    projectId,
    sprintNumber: 1,
    code: 'SPR-01',
    name: 'Sprint 1: Ledger Core',
    goal: 'Implement balanced journal posting endpoints',
    durationWeeks: 2,
    relativeWindow: 'Weeks 1-2',
    assignedStories: [{ userStoryId: story1._id, backlogItemId: bl1._id, storyPoints: 5 }],
    totalStoryPoints: 5,
    estimatedCapacityPoints: 20,
    estimatedCapacityHours: 48,
    plannedWorkloadHours: 12,
    approvalStatus: 'pending_review',
    executionStatus: 'planned',
    createdBy: owner.user._id,
  });

  const sprint2 = await Sprint.create({
    projectId,
    sprintNumber: 2,
    code: 'SPR-02',
    name: 'Sprint 2: Balance Query',
    goal: 'Expose audited balance query API',
    durationWeeks: 2,
    relativeWindow: 'Weeks 3-4',
    assignedStories: [{ userStoryId: story2._id, backlogItemId: bl2._id, storyPoints: 3 }],
    totalStoryPoints: 3,
    estimatedCapacityPoints: 20,
    estimatedCapacityHours: 48,
    plannedWorkloadHours: 6,
    approvalStatus: 'approved',
    executionStatus: 'planned',
    createdBy: owner.user._id,
  });

  const task1 = await Task.create({
    projectId,
    sprintId: sprint1._id,
    userStoryId: story1._id,
    backlogItemId: bl1._id,
    epicId: epic._id,
    relatedAcceptanceCriteriaIds: [ac1._id],
    code: 'TASK-001',
    title: 'Build Zod validation and debit/credit balance check',
    description: 'Ensure sum(debits) === sum(credits) before opening DB session.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: dev.user._id,
    assignmentStatus: 'assigned',
    estimatedHours: 6,
    priority: 'critical',
    boardOrder: 0,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: owner.user._id,
  });

  const task2 = await Task.create({
    projectId,
    sprintId: sprint1._id,
    userStoryId: story1._id,
    backlogItemId: bl1._id,
    epicId: epic._id,
    relatedAcceptanceCriteriaIds: [ac1._id],
    code: 'TASK-002',
    title: 'Implement transactional journal writer service',
    description: 'Persist atomic journal documents inside Mongoose session.',
    category: 'database',
    recommendedTeamRole: 'Database Architect',
    assigneeId: null, // unassigned role allocation must be preserved cleanly
    assignmentStatus: 'unassigned',
    dependencies: [{ prerequisiteTaskId: task1._id, reason: 'Needs schema validation first' }],
    estimatedHours: 6,
    priority: 'high',
    boardOrder: 1,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: owner.user._id,
  });

  const task3 = await Task.create({
    projectId,
    sprintId: sprint2._id,
    userStoryId: story2._id,
    backlogItemId: bl2._id,
    epicId: epic._id,
    relatedAcceptanceCriteriaIds: [ac2._id],
    code: 'TASK-003',
    title: 'Add balance aggregation endpoint',
    description: 'Aggregate ledger postings for requested accountId.',
    category: 'backend',
    recommendedTeamRole: 'Backend Engineer',
    assigneeId: owner.user._id, // solo owner acting as developer in Sprint 2
    assignmentStatus: 'assigned',
    estimatedHours: 6,
    priority: 'medium',
    boardOrder: 0,
    approvalStatus: 'approved',
    executionStatus: 'todo',
    createdBy: owner.user._id,
  });

  return {
    owner,
    dev,
    projectId,
    sprintPlan,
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

describe('Development Phase & End-to-End Execution Verification', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  after(async () => {
    setGeminiAdapterForTests(null);
    await mongoose.disconnect();
    await mongoServer.stop();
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
      TechnologyRecommendation.deleteMany({}),
      DevelopmentGuide.deleteMany({}),
      DevelopmentWorkspace.deleteMany({}),
      AIGenerationLog.deleteMany({}),
    ]);
  });

  test('Start Development validates approvals, activates first sprint, avoids duplicates on Resume, and computes accurate non-inflated progress', async () => {
    const ctx = await seedFullWorkflowThroughSprintPlanning();

    // Unapproved sprint must be rejected
    const unapprovedRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ sprintId: String(ctx.sprint1._id) });
    assert.equal(unapprovedRes.status, 400);

    // Approve SprintPlan and SPR-01
    await SprintPlan.updateOne({ _id: ctx.sprintPlan._id }, { $set: { approvalStatus: 'approved' } });
    await Sprint.updateOne({ _id: ctx.sprint1._id }, { $set: { approvalStatus: 'approved' } });

    // Start Development
    const startRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.resumed, false);
    assert.equal(startRes.body.data.sprint.code, 'SPR-01');
    assert.equal(startRes.body.data.sprint.executionStatus, 'active');
    assert.equal(startRes.body.data.tasks.length, 2);
    assert.ok(startRes.body.data.redirectUrl.includes(`/projects/${ctx.projectId}/development`));

    // Verify Project recorded developmentStartedAt and stayed non-100%
    const refreshedProject = await Project.findById(ctx.projectId).lean();
    assert.ok(refreshedProject.workflowMeta.developmentStartedAt);
    assert.equal(startRes.body.data.progress.sprintProgress.sprintCompletionPercent, 0);
    assert.equal(startRes.body.data.progress.projectProgress.projectExecutionProgress, 0);

    // Clicking Start Development again or Resume Development must NOT create another active sprint
    const resumeRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.body.data.resumed, true);
    assert.equal(resumeRes.body.data.sprint._id, String(ctx.sprint1._id));

    const activeCount = await Sprint.countDocuments({
      projectId: ctx.projectId,
      executionStatus: 'active',
    });
    assert.equal(activeCount, 1);

    // Development workspace loads rich project/architecture/task context + unassigned role preservation
    const wsRes = await request(app)
      .get(`/api/v1/projects/${ctx.projectId}/development`)
      .set('Authorization', `Bearer ${ctx.dev.token}`);
    assert.equal(wsRes.status, 200);
    assert.equal(wsRes.body.data.project.name, 'FinLedger Core API');
    assert.equal(wsRes.body.data.activeSprint.code, 'SPR-01');
    assert.equal(wsRes.body.data.architecture.architectureStyle, 'Modular Monolith');
    assert.equal(wsRes.body.data.technologyStack.length, 2);
    assert.equal(wsRes.body.data.tasks.length, 2);
    const unassignedTask = wsRes.body.data.tasks.find((t) => t.code === 'TASK-002');
    assert.equal(unassignedTask.recommendedTeamRole, 'Database Architect');
    assert.equal(unassignedTask.assigneeId, null);
  });

  test('AI Development Guide & Coding Agent Prompt persist in MongoDB without auto-completing tasks, and normal execution works if Gemini fails', async () => {
    const ctx = await seedFullWorkflowThroughSprintPlanning();
    await SprintPlan.updateOne({ _id: ctx.sprintPlan._id }, { $set: { approvalStatus: 'approved' } });
    await Sprint.updateOne({ _id: ctx.sprint1._id }, { $set: { approvalStatus: 'approved' } });

    await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});

    // Mock structured Gemini outputs
    setGeminiAdapterForTests(async ({ stage }) => {
      if (stage === 'task_development_guide') {
        return {
          text: JSON.stringify({
            taskObjective: 'Build Zod request validation and debit-credit equilibrium guard for FinLedger Core API.',
            prerequisites: ['Express app initialized', 'Zod validator middleware ready'],
            requiredTechnologies: ['Node.js + Express', 'Zod'],
            stepByStepInstructions: [
              {
                stepNumber: 1,
                title: 'Define journal schema',
                details: 'Validate non-empty legs array with positive amounts and debit/credit sides.',
              },
              {
                stepNumber: 2,
                title: 'Enforce balanced ledger rule',
                details: 'Compute sum(debits) - sum(credits) and reject with 400 when non-zero.',
              },
            ],
            recommendedFolderStructure: [
              { path: 'src/validators/journalValidator.js', purpose: 'Zod journal request schema' },
            ],
            requiredFiles: [
              {
                path: 'src/validators/journalValidator.js',
                role: 'Validator',
                summary: 'Validates incoming POST /journals payloads',
              },
            ],
            databaseSchemaSuggestions: ['JournalEntry { tenantId, legs[], postedAt }'],
            apiEndpointSuggestions: [
              {
                method: 'POST',
                path: '/api/journals',
                purpose: 'Post balanced double-entry journal',
                requestShape: '{ legs: [{ accountId, side, amountCents }] }',
                responseShape: '{ entryId, balanced: true }',
              },
            ],
            frontendComponentSuggestions: [],
            exampleCodeSnippets: [
              {
                title: 'Equilibrium Guard',
                filePath: 'src/validators/journalValidator.js',
                language: 'javascript',
                code: 'const isBalanced = (debits, credits) => debits === credits;',
              },
            ],
            validationRequirements: ['Reject negative or zero amounts'],
            securityConsiderations: ['Enforce JWT auth and tenant isolation'],
            testingInstructions: ['Run supertest POST /api/journals with unbalanced legs -> 400'],
            definitionOfDone: ['Unit & integration tests passing'],
          }),
          modelName: 'gemini-test-model',
        };
      }

      return {
        text: JSON.stringify({
          summary: 'Implement balanced ledger validation for TASK-001 in FinLedger Core API.',
          targetRepositoryNotice:
            'Inspect the FinLedger Core API repository before editing files. Do NOT modify the AgileWise repository.',
          filesExpectedToModify: ['src/validators/journalValidator.js', 'tests/journal.test.js'],
          verificationChecklist: [
            'Inspect target repository layout first',
            'Verify AC-001 HTTP 400 on unbalanced legs',
          ],
          promptText:
            'You are a coding agent working inside the FinLedger Core API repository (NOT AgileWise). First inspect the existing folder structure, package.json, and routes. Then implement Zod validation for TASK-001 ensuring debit sum equals credit sum, write automated tests for AC-001, run the test suite, and report exact verified results.',
        }),
        modelName: 'gemini-test-model',
      };
    });

    // Generate Development Guide
    const guideRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/development-guide`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(guideRes.status, 200);
    assert.ok(guideRes.body.data.developmentGuide.guide.taskObjective.includes('FinLedger'));
    assert.ok(
      guideRes.body.data.developmentGuide.guide.disclaimer.includes('does not implement')
    );

    // Must NOT mark task implemented or done automatically
    const taskAfterGuide = await Task.findById(ctx.task1._id).lean();
    assert.equal(taskAfterGuide.executionStatus, 'todo');

    // Generate Implementation Prompt
    const promptRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/implementation-prompt`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(promptRes.status, 200);
    assert.ok(
      promptRes.body.data.implementationPrompt.targetRepositoryNotice.includes('Do NOT modify the AgileWise')
    );

    // Revisit persisted guide & prompt via GET
    const getGuideRes = await request(app)
      .get(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/development-guide`)
      .set('Authorization', `Bearer ${ctx.dev.token}`);
    assert.equal(getGuideRes.status, 200);
    assert.equal(
      getGuideRes.body.data.developmentGuide.guide.requiredFiles[0].path,
      'src/validators/journalValidator.js'
    );

    // Simulate Gemini failure: endpoint errors cleanly, but manual task movement still works!
    setGeminiAdapterForTests(async () => {
      const err = new Error('Simulated Gemini timeout');
      err.code = 'AI_TIMEOUT';
      err.statusCode = 504;
      throw err;
    });
    const aiFailRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task2._id}/development-guide`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(aiFailRes.status, 504);

    // Normal Kanban movement remains fully operational
    const moveRes = await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'in_progress' });
    assert.equal(moveRes.status, 200);
  });

  test('Full task lifecycle, blocker management, same-column reordering, AC gating, sprint rollover & project completion', async () => {
    const ctx = await seedFullWorkflowThroughSprintPlanning();
    await SprintPlan.updateOne({ _id: ctx.sprintPlan._id }, { $set: { approvalStatus: 'approved' } });
    await Sprint.updateOne({ _id: ctx.sprint1._id }, { $set: { approvalStatus: 'approved' } });

    await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});

    // Same-column drag-and-drop reorder inside 'todo' (move task2 to boardOrder 0)
    const reorderRes = await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task2._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'todo', targetOrder: 0 });
    assert.equal(reorderRes.status, 200);
    const orderedTodo = reorderRes.body.data.columns.todo.map((t) => t.code);
    assert.deepEqual(orderedTodo, ['TASK-002', 'TASK-001']);

    // Cannot complete project prematurely
    const prematureComplete = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/complete-project`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(prematureComplete.status, 400);

    // Start, Pause, Resume, Blocker, Resolve, Review, Test, Record Testing Results, Complete TASK-001
    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'in_progress' });

    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'todo', reason: 'Paused for design review' });

    const pausedTask = await Task.findById(ctx.task1._id).lean();
    assert.ok(pausedTask.pausedAt);

    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'in_progress' });

    const blockerRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/blockers`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({
        title: 'Missing Decimal helper',
        description: 'Need integer cents rounding specification.',
        severity: 'high',
        category: 'technical',
      });
    assert.equal(blockerRes.status, 201);
    const blockerId = blockerRes.body.data.blocker._id;

    const resolveRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/blockers/${blockerId}/resolve`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ resolutionNotes: 'Standardized integer minor units (cents).' });
    assert.equal(resolveRes.status, 200);

    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.dev.token}`)
      .send({ targetStatus: 'in_review' });

    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ targetStatus: 'testing' });

    // Record Testing Results on task
    const testSaveRes = await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/execution`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({
        testingStatus: 'passed',
        testingNotes: 'Verified unbalanced journal rejection returns 400.',
        testingEvidence: 'npm test ledger-validator passed 12/12',
      });
    assert.equal(testSaveRes.status, 200);
    assert.equal(testSaveRes.body.data.task.testingStatus, 'passed');

    await request(app)
      .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task1._id}/move`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ targetStatus: 'done' });

    // Check progress formula: 1 of 2 tasks done in SPR-01 = 50%
    let progRes = await request(app)
      .get(`/api/v1/projects/${ctx.projectId}/development/progress`)
      .set('Authorization', `Bearer ${ctx.owner.token}`);
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.sprintProgress.completedTasks, 1);
    assert.equal(progRes.body.data.sprintProgress.totalTasks, 2);
    assert.equal(progRes.body.data.sprintProgress.sprintCompletionPercent, 50);

    // Complete TASK-002 as well, but keep AC-001 pending -> story1 MUST NOT be marked completed!
    for (const st of ['in_progress', 'in_review', 'testing', 'done']) {
      const actor = ['in_progress', 'in_review'].includes(st) ? ctx.dev.token : ctx.owner.token;
      await request(app)
        .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task2._id}/move`)
        .set('Authorization', `Bearer ${actor}`)
        .send({ targetStatus: st });
    }
    const storyPendingAc = await UserStory.findById(ctx.story1._id).lean();
    assert.notEqual(storyPendingAc.executionStatus, 'completed');

    // Now verify AC-001 -> Passed -> story1 auto-transitions to completed & storyPoints = 5/5 (100%)
    const acPassRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/acceptance-criteria/${ctx.ac1._id}/verify`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ verificationStatus: 'passed', testingNotes: 'QA verified', taskId: String(ctx.task1._id) });
    assert.equal(acPassRes.status, 200);

    const storyCompleted = await UserStory.findById(ctx.story1._id).lean();
    assert.equal(storyCompleted.executionStatus, 'completed');

    progRes = await request(app)
      .get(`/api/v1/projects/${ctx.projectId}/development/progress`)
      .set('Authorization', `Bearer ${ctx.owner.token}`);
    assert.equal(progRes.body.data.sprintProgress.sprintCompletionPercent, 100);
    assert.equal(progRes.body.data.sprintProgress.storyPointProgressPercent, 100);

    // Complete SPR-01
    const completeSprint1 = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/sprints/${ctx.sprint1._id}/complete`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ incompleteTaskAction: 'move_to_backlog', summaryNotes: 'Sprint 1 shipped cleanly.' });
    assert.equal(completeSprint1.status, 200);

    // Start next eligible sprint (SPR-02) via Start Development
    const startNextRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/start`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({});
    assert.equal(startNextRes.status, 200);
    assert.equal(startNextRes.body.data.sprint.code, 'SPR-02');

    // Complete TASK-003 and AC-002 in SPR-02
    for (const st of ['in_progress', 'in_review', 'testing', 'done']) {
      await request(app)
        .patch(`/api/v1/projects/${ctx.projectId}/tasks/${ctx.task3._id}/move`)
        .set('Authorization', `Bearer ${ctx.owner.token}`)
        .send({ targetStatus: st });
    }
    await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/acceptance-criteria/${ctx.ac2._id}/verify`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ verificationStatus: 'passed', testingNotes: 'Audit balance verified', taskId: String(ctx.task3._id) });

    await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/sprints/${ctx.sprint2._id}/complete`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ incompleteTaskAction: 'move_to_backlog', summaryNotes: 'Sprint 2 finished.' });

    // Complete Project cleanly now that all tasks & AC are done/passed
    const completeProjRes = await request(app)
      .post(`/api/v1/projects/${ctx.projectId}/development/complete-project`)
      .set('Authorization', `Bearer ${ctx.owner.token}`)
      .send({ summary: 'Delivered balanced double-entry ledger API and audit balance queries.' });
    assert.equal(completeProjRes.status, 200);
    assert.equal(completeProjRes.body.data.project.status, 'completed');
  });
});
