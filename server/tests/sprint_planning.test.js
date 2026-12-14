process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-sprint-test-secret';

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
const { TaskAllocation } = require('../models/TaskAllocation');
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

async function seedProjectWithApprovedBacklog({ ownerOnly = false } = {}) {
  const owner = await registerUser('Owner', 'owner@sprint.dev');
  const po = ownerOnly ? null : await registerUser('PO', 'po@sprint.dev');
  const dev = ownerOnly ? null : await registerUser('Backend Dev', 'dev@sprint.dev');
  const stakeholder = ownerOnly ? null : await registerUser('Stakeholder', 'sh@sprint.dev');

  const project = await Project.create({
    name: 'CloudVault Docs',
    key: 'CV',
    description: 'Encrypted collaborative document vault for distributed teams.',
    counters: { requirement: 2, epic: 1, story: 4, acceptanceCriteria: 4, backlogItem: 4 },
    workflowMeta: { sprintPlanningReady: true },
    ownerId: owner.user._id,
  });

  const memberDocs = [
    { projectId: project._id, userId: owner.user._id, role: 'project_owner', invitedBy: owner.user._id },
  ];
  if (!ownerOnly) {
    memberDocs.push(
      { projectId: project._id, userId: po.user._id, role: 'product_owner', invitedBy: owner.user._id },
      { projectId: project._id, userId: dev.user._id, role: 'developer', invitedBy: owner.user._id },
      { projectId: project._id, userId: stakeholder.user._id, role: 'stakeholder', invitedBy: owner.user._id }
    );
  }
  await ProjectMember.insertMany(memberDocs);

  const actorId = ownerOnly ? owner.user._id : po.user._id;
  const plan = await ProjectPlan.create({
    projectId: project._id,
    vision: {
      productVisionStatement: 'Secure zero-trust document sharing for remote engineering teams.',
      problemStatement: 'Teams leak sensitive specs in ad-hoc chat links.',
      proposedSolution: 'Role-gated encrypted vault with audit logs.',
      productObjectives: ['Launch secure vault MVP in 4 weeks'],
      targetUsers: 'Engineering Managers, Developers',
      businessGoals: ['Zero unauthorized leaks'],
      expectedOutcomes: 'Auditable enterprise-ready document sharing.',
      projectScope: 'Auth, Vault Storage, Audit Logs',
    },
    architecture: { architectureStyle: 'Modular REST API + SPA' },
    timeline: { estimatedDuration: '4 weeks' },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: actorId,
    approvedAt: new Date(),
  });

  await TeamRecommendation.create({
    projectId: project._id,
    projectPlanId: plan._id,
    recommendedTeamSize: 3,
    teamSizeRationale: 'Small focused 3-role squad.',
    roles: [
      { roleName: 'Backend Developer', category: 'backend', count: 1, responsibilities: ['Auth & APIs'] },
      { roleName: 'Frontend Developer', category: 'frontend', count: 1, responsibilities: ['Vault UI'] },
      { roleName: 'QA Engineer', category: 'qa', count: 1, responsibilities: ['Security & E2E tests'] },
    ],
  });

  await TechnologyRecommendation.create({
    projectId: project._id,
    projectPlanId: plan._id,
    stackRationale: 'Standard MERN stack.',
    technologies: [
      { category: 'frontend', technologyName: 'React', purpose: 'UI', suitabilityReason: 'Fast SPA' },
      { category: 'backend', technologyName: 'Node.js + Express', purpose: 'API', suitabilityReason: 'Unified JS' },
      { category: 'database', technologyName: 'MongoDB', purpose: 'Storage', suitabilityReason: 'Flexible docs' },
    ],
  });

  const [req1, req2] = await Requirement.insertMany([
    {
      projectId: project._id,
      code: 'CV-REQ-1',
      title: 'Zero-Trust Authentication',
      rawText: 'Users must sign in with JWT and encrypted password storage.',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: actorId,
    },
    {
      projectId: project._id,
      code: 'CV-REQ-2',
      title: 'Document Upload & Sharing',
      rawText: 'Users can upload encrypted documents and share read/write links.',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: actorId,
    },
  ]);

  const epic = await Epic.create({
    projectId: project._id,
    code: 'CV-EP-1',
    title: 'Core Auth & Encrypted Sharing',
    description: 'Authentication and document vault.',
    businessValue: 'Enables core secure collaboration.',
    relatedRequirementIds: [req1._id, req2._id],
    approvalStatus: 'approved',
    createdBy: actorId,
  });

  const [s1, s2, s3, s4] = await UserStory.insertMany([
    {
      projectId: project._id,
      epicId: epic._id,
      relatedRequirementIds: [req1._id],
      code: 'CV-US-1',
      title: 'JWT Auth Foundation',
      userRole: 'User',
      goal: 'sign in securely with JWT',
      businessBenefit: 'vault access is protected',
      description: 'As a User, I want to sign in securely with JWT, so that vault access is protected.',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      code: 'CV-US-2',
      title: 'Encrypted File Upload',
      userRole: 'User',
      goal: 'upload documents with client/server encryption',
      businessBenefit: 'files stay confidential',
      description: 'As a User, I want to upload documents with encryption, so that files stay confidential.',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      code: 'CV-US-3',
      title: 'Future Blockchain Notarization',
      userRole: 'Auditor',
      goal: 'anchor document hashes on chain',
      businessBenefit: 'immutable proof exists',
      description: 'As an Auditor, I want to anchor hashes on chain, so that immutable proof exists.',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      code: 'CV-US-4',
      title: 'Unapproved Draft Story',
      userRole: 'User',
      goal: 'preview draft docs',
      businessBenefit: 'faster triage',
      description: 'As a User, I want to preview draft docs, so that faster triage happens.',
      approvalStatus: 'pending_review',
      createdBy: actorId,
    },
  ]);

  const [ac1, ac2, ac3] = await AcceptanceCriteria.insertMany([
    {
      projectId: project._id,
      userStoryId: s1._id,
      epicId: epic._id,
      relatedRequirementIds: [req1._id],
      code: 'CV-AC-1',
      given: 'valid credentials',
      when: 'logging in',
      then: 'JWT token is returned',
      statement: 'GIVEN valid credentials\nWHEN logging in\nTHEN JWT token is returned',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      userStoryId: s2._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      code: 'CV-AC-2',
      given: 'authenticated user',
      when: 'uploading file',
      then: 'encrypted file metadata is saved',
      statement: 'GIVEN authenticated user\nWHEN uploading file\nTHEN encrypted file metadata is saved',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      userStoryId: s3._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      code: 'CV-AC-3',
      given: 'audit log enabled',
      when: 'notarizing',
      then: 'hash is stored',
      statement: 'GIVEN audit log enabled\nWHEN notarizing\nTHEN hash is stored',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
  ]);

  const [bl1, bl2, bl3, bl4] = await BacklogItem.insertMany([
    {
      projectId: project._id,
      code: 'CV-BL-1',
      userStoryId: s1._id,
      epicId: epic._id,
      relatedRequirementIds: [req1._id],
      relatedAcceptanceCriteriaIds: [ac1._id],
      title: s1.title,
      description: s1.description,
      priority: 'must',
      estimatedStoryPoints: 5,
      complexityLevel: 'medium',
      implementationOrder: 1,
      mvpClassification: 'mvp',
      recommendedTeamRole: 'Backend Developer',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      code: 'CV-BL-2',
      userStoryId: s2._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      relatedAcceptanceCriteriaIds: [ac2._id],
      title: s2.title,
      description: s2.description,
      priority: 'must',
      estimatedStoryPoints: 13,
      needsDecomposition: true,
      complexityLevel: 'high',
      implementationOrder: 2,
      mvpClassification: 'mvp',
      recommendedTeamRole: 'Backend Developer',
      dependencies: [{ prerequisiteStoryId: s1._id, dependencyType: 'security', reason: 'Auth first' }],
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      code: 'CV-BL-3',
      userStoryId: s3._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      relatedAcceptanceCriteriaIds: [ac3._id],
      title: s3.title,
      description: s3.description,
      priority: 'wont',
      estimatedStoryPoints: 8,
      complexityLevel: 'high',
      implementationOrder: 3,
      mvpClassification: 'future_scope',
      recommendedTeamRole: 'Backend Developer',
      approvalStatus: 'approved',
      createdBy: actorId,
    },
    {
      projectId: project._id,
      code: 'CV-BL-4',
      userStoryId: s4._id,
      epicId: epic._id,
      relatedRequirementIds: [req2._id],
      relatedAcceptanceCriteriaIds: [],
      title: s4.title,
      description: s4.description,
      priority: 'should',
      estimatedStoryPoints: 3,
      complexityLevel: 'low',
      implementationOrder: 4,
      mvpClassification: 'mvp',
      recommendedTeamRole: 'Frontend Developer',
      approvalStatus: 'pending_review',
      createdBy: actorId,
    },
  ]);

  await ProductBacklog.create({
    projectId: project._id,
    mvpScopeSummary: { mvpObjectives: ['Secure Auth & Vault'], reviewed: true },
    workflowStatus: 'completed',
    sprintPlanningReady: true,
  });

  return { owner, po, dev, stakeholder, project, stories: [s1, s2, s3, s4], backlog: [bl1, bl2, bl3, bl4] };
}

function buildMockSprintPlanPayload({ includeDisallowed = false } = {}) {
  const s1Stories = [{ userStoryCode: 'CV-US-1', assignmentRationale: 'Foundational JWT auth must ship first.' }];
  const s2Stories = [
    { userStoryCode: 'CV-US-2', assignmentRationale: 'Depends on JWT auth from Sprint 1.' },
  ];
  if (includeDisallowed) {
    // Attempt duplicate, Won't Have (CV-US-3), and unapproved (CV-US-4) — backend MUST filter all of them out!
    s2Stories.push(
      { userStoryCode: 'CV-US-1', assignmentRationale: 'Duplicate test' },
      { userStoryCode: 'CV-US-3', assignmentRationale: 'Wont Have future scope test' },
      { userStoryCode: 'CV-US-4', assignmentRationale: 'Unapproved test' }
    );
  }

  return {
    configuration: {
      totalSprints: 2,
      sprintDurationWeeks: 2,
      estimatedProjectDuration: '4 weeks (2 two-week sprints)',
      suggestedSprintCapacityPoints: 15,
      developmentSequence: ['Sprint 1: Auth Foundation', 'Sprint 2: Encrypted Vault'],
      testingStrategy: 'Automated unit/integration tests + E2E verification per story.',
      releaseMilestones: [{ name: 'MVP Release', targetSprintNumber: 2, deliverables: 'Auth + Vault' }],
      majorRisks: [{ risk: 'Oversized 13-pt upload story', severity: 'high', mitigation: 'Split encryption and UI tasks' }],
      planningAssumptions: ['Provisional velocity assumes 15 pts/sprint until Sprint 1 completes.'],
      configurationRationale: 'Two 2-week sprints isolate security foundations before file upload.',
    },
    teamCapacity: {
      workingDaysPerSprint: 10,
      workingHoursPerDay: 6,
      ceremonyAndBufferPercent: 20,
      velocityAssumptionBasis: 'Provisional velocity for new 3-person team without historical sprints.',
      assumedStoryPointsPerSprint: 15,
      roleCapacities: [
        { roleName: 'Backend Developer', category: 'backend', headcount: 1, allocationPercent: 100, assumptions: 'Full-time API dev' },
        { roleName: 'Frontend Developer', category: 'frontend', count: 1, headcount: 1, allocationPercent: 100, assumptions: 'Full-time UI dev' },
        { roleName: 'QA Engineer', category: 'qa', headcount: 1, allocationPercent: 50, assumptions: 'Part-time QA across projects' },
      ],
      assumptions: ['6 focus hours per working day; 20% reserved for Scrum ceremonies & reviews.'],
      uncertaintyNotes: ['No historical velocity yet; adjust after Sprint 1 retrospective.'],
    },
    sprints: [
      {
        sprintNumber: 1,
        name: 'Sprint 1: Security & Auth',
        goal: 'Implement JWT authentication foundation.',
        durationWeeks: 2,
        relativeWindow: 'Weeks 1–2',
        estimatedCapacityPoints: 15,
        assignedStories: s1Stories,
        expectedDeliverables: ['JWT Auth endpoints and UI'],
        milestones: ['Auth ready'],
        dependencies: ['Database setup'],
        risks: ['Token rotation edge cases'],
        planningRationale: 'Foundation sprint for security prerequisites.',
      },
      {
        sprintNumber: 2,
        name: 'Sprint 2: Encrypted Vault',
        goal: 'Deliver encrypted file upload and sharing.',
        durationWeeks: 2,
        relativeWindow: 'Weeks 3–4',
        estimatedCapacityPoints: 15,
        assignedStories: s2Stories,
        expectedDeliverables: ['Encrypted upload pipeline'],
        milestones: ['Vault MVP'],
        dependencies: ['Sprint 1 JWT Auth'],
        risks: ['Large 13-pt story scope'],
        planningRationale: 'Core vault capabilities built atop Sprint 1 auth.',
      },
    ],
  };
}

function buildMockTasksPayload(storiesInBatch) {
  return {
    tasksByStory: storiesInBatch.map((st) => {
      if (st.code === 'CV-US-1') {
        return {
          userStoryCode: 'CV-US-1',
          tasks: [
            {
              title: 'Create User Schema & Password Hashing',
              description: 'Implement Mongoose User model and bcrypt hashing.',
              category: 'database',
              requiredSkills: ['MongoDB', 'bcryptjs'],
              recommendedTeamRole: 'Backend Developer',
              estimatedHours: 6,
              priority: 'critical',
              dependsOnTitles: [],
              expectedDeliverables: ['User.js model'],
              definitionOfDone: ['Unit tests pass'],
            },
            {
              title: 'Build Login & JWT Auth API',
              description: 'Implement /auth/login endpoint issuing signed JWTs.',
              category: 'backend',
              requiredSkills: ['Express', 'JWT'],
              recommendedTeamRole: 'Backend Developer',
              estimatedHours: 8,
              priority: 'high',
              dependsOnTitles: ['Create User Schema & Password Hashing'],
              expectedDeliverables: ['authController & authRoutes'],
              definitionOfDone: ['Integration tests pass'],
            },
            {
              title: 'Write Authentication QA Tests',
              description: 'Verify login AC with automated Supertest cases.',
              category: 'testing_qa',
              requiredSkills: ['Supertest'],
              recommendedTeamRole: 'QA Engineer',
              estimatedHours: 4,
              priority: 'high',
              dependsOnTitles: ['Build Login & JWT Auth API'],
              expectedDeliverables: ['Auth test suite'],
              definitionOfDone: ['All auth assertions green'],
            },
          ],
        };
      }
      return {
        userStoryCode: st.code,
        tasks: [
          {
            title: 'Implement Encrypted Upload Endpoint',
            description: 'Stream and encrypt uploaded files cleanly.',
            category: 'backend',
            requiredSkills: ['Node.js', 'Crypto'],
            recommendedTeamRole: 'Backend Developer',
            estimatedHours: 10,
            priority: 'high',
            dependsOnTitles: [],
            expectedDeliverables: ['Upload API'],
            definitionOfDone: ['Files encrypted at rest'],
          },
          {
            title: 'Build Upload Vault UI',
            description: 'Create drag-and-drop encrypted upload interface.',
            category: 'frontend',
            requiredSkills: ['React'],
            recommendedTeamRole: 'Frontend Developer',
            estimatedHours: 8,
            priority: 'medium',
            dependsOnTitles: ['Implement Encrypted Upload Endpoint'],
            expectedDeliverables: ['VaultUpload.jsx'],
            definitionOfDone: ['UI tested'],
          },
        ],
      };
    }),
  };
}

describe('Phase 8 — AI-Powered Sprint Planning & Task Allocation', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    setGeminiAdapterForTests(null);
    await Promise.all([
      AIGenerationLog.deleteMany({}),
      TaskAllocation.deleteMany({}),
      Task.deleteMany({}),
      Sprint.deleteMany({}),
      TeamCapacity.deleteMany({}),
      SprintPlan.deleteMany({}),
      ProductBacklog.deleteMany({}),
      BacklogItem.deleteMany({}),
      AcceptanceCriteria.deleteMany({}),
      UserStory.deleteMany({}),
      Epic.deleteMany({}),
      Requirement.deleteMany({}),
      TechnologyRecommendation.deleteMany({}),
      TeamRecommendation.deleteMany({}),
      ProjectPlan.deleteMany({}),
      ProjectMember.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  });

  after(async () => {
    setGeminiAdapterForTests(null);
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  test('Rejects sprint generation when no approved backlog items exist', async () => {
    const owner = await registerUser('Owner', 'nobacklog@sprint.dev');
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Empty Project', key: 'EMP' });
    const projectId = projRes.body.data.project._id;

    let aiCalled = false;
    setGeminiAdapterForTests(async () => {
      aiCalled = true;
      return { text: '{}' };
    });

    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'APPROVED_BACKLOG_REQUIRED');
    assert.equal(aiCalled, false);
  });

  test('Generates Sprint Plan, Team Capacity, excludes unapproved/Wont Have/Future Scope/duplicate stories, and handles owner-only unassigned tasks', async () => {
    const { owner, project } = await seedProjectWithApprovedBacklog({ ownerOnly: true });

    setGeminiAdapterForTests(async ({ stage, stories }) => {
      if (stage === 'sprint_plan_generation') {
        return { text: JSON.stringify(buildMockSprintPlanPayload({ includeDisallowed: true })) };
      }
      if (stage === 'task_decomposition_generation') {
        return { text: JSON.stringify(buildMockTasksPayload(stories)) };
      }
      if (stage === 'task_allocation_generation') {
        return {
          text: JSON.stringify({
            allocations: [
              {
                taskCode: 'CV-TSK-1',
                recommendedRole: 'Backend Developer',
                suggestedAssigneeEmail: 'fake.person@invented.dev', // Not a real member -> must become null!
                assignmentRationale: 'Requires Backend Developer skills.',
                workloadImpact: 'Adds 6h to Backend Developer role',
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected stage ${stage}`);
    });

    const genRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});

    assert.equal(genRes.status, 200);
    const { sprintPlan, teamCapacity, sprints } = genRes.body.data;
    assert.equal(sprints.length, 2);
    assert.equal(sprintPlan.approvalStatus, 'pending_review');
    assert.equal(sprintPlan.oversizedStoriesFlagged.length, 1); // CV-US-2 (13 pts)
    assert.equal(sprintPlan.unplannedBacklogSummary.length, 1); // CV-US-3 (wont/future_scope)

    // Verify disallowed & duplicate stories were stripped
    assert.equal(sprints[0].assignedStories.length, 1);
    assert.equal(sprints[0].assignedStories[0].userStoryId.code, 'CV-US-1');
    assert.equal(sprints[1].assignedStories.length, 1);
    assert.equal(sprints[1].assignedStories[0].userStoryId.code, 'CV-US-2');
    assert.equal(sprints[0].plannedStartDate, null); // Relative window until confirmed

    // Capacity math: Backend 1*10*6*100%*(1-0.2)=48h, Frontend 48h, QA 1*10*6*50%*(1-0.2)=24h -> 120h total!
    assert.equal(teamCapacity.totalGrossHoursPerSprint, 150);
    assert.equal(teamCapacity.totalReservedBufferHours, 30);
    assert.equal(teamCapacity.totalAvailableDevHoursPerSprint, 120);
    assert.equal(teamCapacity.isProvisionalVelocity, true);

    // Task Decomposition -> all To Do, pending_review, unassigned
    const taskRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(taskRes.status, 200);
    assert.equal(taskRes.body.data.tasks.length, 5);
    for (const t of taskRes.body.data.tasks) {
      assert.equal(t.executionStatus, 'todo');
      assert.equal(t.approvalStatus, 'pending_review');
      assert.equal(t.assigneeId, null);
      assert.equal(t.assignmentStatus, 'unassigned');
    }

    // AI Allocation with fake email on owner-only project -> keeps assigneeId null (never invents fake users!)
    const allocRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-allocations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(allocRes.status, 200);
    const tsk1Alloc = allocRes.body.data.allocations.find((a) => a.taskId.code === 'CV-TSK-1');
    assert.equal(tsk1Alloc.suggestedAssigneeId, null);
    assert.equal(tsk1Alloc.assignedMemberId, null);
  });

  test('Supports capacity updates, story moving, task dependencies + cycle rejection, workload calc, regeneration preservation, AI analysis, sprint activation, RBAC & traceability', async () => {
    const { po, dev, stakeholder, project, stories } = await seedProjectWithApprovedBacklog({ ownerOnly: false });
    const outsider = await registerUser('Outsider', 'outsider@sprint.dev');

    setGeminiAdapterForTests(async ({ stage, stories: batchStories }) => {
      if (stage === 'sprint_plan_generation') {
        return { text: JSON.stringify(buildMockSprintPlanPayload()) };
      }
      if (stage === 'task_decomposition_generation') {
        return { text: JSON.stringify(buildMockTasksPayload(batchStories)) };
      }
      if (stage === 'task_allocation_generation') {
        return {
          text: JSON.stringify({
            allocations: [
              {
                taskCode: 'CV-TSK-1',
                recommendedRole: 'Backend Developer',
                suggestedAssigneeEmail: 'dev@sprint.dev', // Valid registered member!
                assignmentRationale: 'Matches registered Backend Dev.',
                workloadImpact: 'Assigns 6h to Backend Dev',
              },
            ],
          }),
        };
      }
      if (stage === 'sprint_plan_analysis') {
        return {
          text: JSON.stringify({
            overallHealthScore: 86,
            summary: 'Sprint 1 is well balanced; monitor Sprint 2 13-pt upload story.',
            issues: [
              {
                category: 'overloaded_sprint',
                severity: 'medium',
                title: 'Large story in Sprint 2',
                description: 'CV-US-2 has 13 points.',
                affectedSprintNumbers: [2],
                affectedTaskCodes: ['CV-TSK-4'],
                affectedStoryCodes: ['CV-US-2'],
                suggestedSolution: 'Monitor encryption task hours closely.',
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected stage ${stage}`);
    });

    const genPlan = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genPlan.status, 200);
    const [sp1, sp2] = genPlan.body.data.sprints;

    const genTasks = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-tasks`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genTasks.status, 200);
    const allTasks = genTasks.body.data.tasks;
    const t1 = allTasks.find((t) => t.code === 'CV-TSK-1');
    const t2 = allTasks.find((t) => t.code === 'CV-TSK-2');

    // AI Allocation assigns valid member dev@sprint.dev to CV-TSK-1
    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-allocations`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({})
      .expect(200);

    // Rejects assigning a non-member user -> 400 INVALID_TASK_ASSIGNEE
    const badAssign = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${t2._id}/assign`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ assigneeId: outsider.user._id });
    assert.equal(badAssign.status, 400);
    assert.equal(badAssign.body.error.code, 'INVALID_TASK_ASSIGNEE');

    // Task dependency cycle validation: t2 already depends on t1; making t1 depend on t2 -> 400 CIRCULAR_DEPENDENCY_DETECTED
    const taskCycle = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${t1._id}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        dependencies: [{ prerequisiteTaskId: t2._id, reason: 'Cycle check' }],
      });
    assert.equal(taskCycle.status, 400);
    assert.equal(taskCycle.body.error.code, 'CIRCULAR_DEPENDENCY_DETECTED');

    // Developer CAN adjust task estimated hours, CANNOT approve sprint or start sprint
    const devEst = await request(app)
      .patch(`/api/v1/projects/${project._id}/tasks/${t1._id}/estimate`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ estimatedHours: 10 });
    assert.equal(devEst.status, 200);
    assert.equal(devEst.body.data.task.estimatedHours, 10);

    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sp1._id}/approve`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({})
      .expect(403);

    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sp1._id}/start`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({})
      .expect(403);

    // Stakeholder & Outsider blocked cleanly
    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({})
      .expect(403);

    await request(app)
      .get(`/api/v1/projects/${project._id}/sprints`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .expect(403);

    await request(app)
      .get(`/api/v1/projects/${project._id}/sprints`)
      .expect(401);

    // Update Team Capacity (zero QA hours edge case handled safely)
    const capRes = await request(app)
      .patch(`/api/v1/projects/${project._id}/sprints/capacity`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        workingDaysPerSprint: 10,
        workingHoursPerDay: 6,
        ceremonyAndBufferPercent: 20,
        roleCapacities: [
          { roleName: 'Backend Developer', category: 'backend', headcount: 1, allocationPercent: 100 },
          { roleName: 'Frontend Developer', category: 'frontend', headcount: 1, allocationPercent: 100 },
          { roleName: 'QA Engineer', category: 'qa', headcount: 0, allocationPercent: 0 },
        ],
      });
    assert.equal(capRes.status, 200);
    assert.equal(capRes.body.data.teamCapacity.totalAvailableDevHoursPerSprint, 96);

    // Workload check handles 0-capacity QA role cleanly without NaN/Infinity
    const workloadRes = await request(app)
      .get(`/api/v1/projects/${project._id}/sprints/workload`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(workloadRes.status, 200);
    const qaRole = workloadRes.body.data.workload.roleWorkload.find(
      (r) => r.roleName === 'QA Engineer'
    );
    assert.equal(qaRole.status, 'missing_capacity');
    assert.equal(qaRole.utilizationPercent, null);

    // Move CV-US-2 to Sprint 1 and back to Sprint 2 -> verifies duplicate prevention & metric recalculation
    const moveTo1 = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/move-story`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ userStoryId: stories[1]._id, fromSprintId: sp2._id, toSprintId: sp1._id });
    assert.equal(moveTo1.status, 200);
    const movedSp1 = moveTo1.body.data.sprints.find((s) => s._id === sp1._id);
    assert.equal(movedSp1.assignedStories.length, 2);
    assert.equal(movedSp1.totalStoryPoints, 18);

    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/move-story`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ userStoryId: stories[1]._id, fromSprintId: sp1._id, toSprintId: sp2._id })
      .expect(200);

    // Approve Sprint 1 -> Regenerate Sprint Plan preserves approved Sprint 1!
    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sp1._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' })
      .expect(200);

    const regenRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/regenerate-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ mode: 'replace_unapproved', confirmOverwrite: true });
    assert.equal(regenRes.status, 200);
    const preservedSp1 = regenRes.body.data.sprints.find((s) => s._id === sp1._id);
    assert.equal(preservedSp1.approvalStatus, 'approved');

    // AI Sprint Plan Analysis returns advisory issues
    const analyzeRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(analyzeRes.status, 200);
    assert.equal(analyzeRes.body.data.analysis.overallHealthScore, 86);
    assert.equal(analyzeRes.body.data.analysis.issues[0].status, 'advisory');

    // Starting Sprint 1 before tasks are approved is blocked -> 400 UNAPPROVED_TASKS_EXIST
    const blockedStart = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sp1._id}/start`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedStart.status, 400);
    assert.equal(blockedStart.body.error.code, 'UNAPPROVED_TASKS_EXIST');

    // Bulk approve all tasks, approve Sprint 2, approve complete Sprint Plan
    await request(app)
      .post(`/api/v1/projects/${project._id}/tasks/approve-bulk`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ scope: 'all_eligible', action: 'approve' })
      .expect(200);

    const newSp2 = regenRes.body.data.sprints.find((s) => s._id !== sp1._id);
    await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${newSp2._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' })
      .expect(200);

    const approvePlan = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/approve-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(approvePlan.status, 200);
    assert.equal(approvePlan.body.data.sprintPlan.approvalStatus, 'approved');

    // Start Sprint 1 -> succeeds, sets executionStatus='active', kanbanReady=true, identifies unassigned tasks
    const startRes = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${sp1._id}/start`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.sprint.executionStatus, 'active');
    assert.ok(startRes.body.data.sprint.actualStartDate);
    assert.equal(startRes.body.data.nextPhase.key, 'kanban');
    assert.ok(startRes.body.data.unassignedTasksCount >= 1);

    // Starting Sprint 2 while Sprint 1 is active -> blocked with 409 ACTIVE_SPRINT_EXISTS
    const doubleActive = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/${newSp2._id}/start`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(doubleActive.status, 409);
    assert.equal(doubleActive.body.error.code, 'ACTIVE_SPRINT_EXISTS');

    // Verify 9-stage progress & traceability
    const [progRes, traceRes] = await Promise.all([
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/progress`)
        .set('Authorization', `Bearer ${dev.token}`),
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/traceability`)
        .set('Authorization', `Bearer ${dev.token}`),
    ]);
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.progress.stages.length, 14);
    assert.equal(progRes.body.data.progress.stages[7].key, 'sprint-planning');
    assert.equal(progRes.body.data.progress.stages[7].status, 'completed');
    assert.equal(progRes.body.data.progress.stages[8].key, 'development');
    assert.equal(progRes.body.data.progress.stages[8].unlocked, true);

    const trace = traceRes.body.data.traceability;
    assert.equal(trace.summary.totalPlannedSprints, 2);
    assert.equal(trace.summary.activeSprints, 1);
    assert.equal(trace.summary.sprintPlanningCompleted, true);
    assert.equal(trace.summary.kanbanReady, true);
    assert.equal(trace.summary.kanbanCompleted, false);
    assert.equal(trace.summary.workflowCompleted, false);
    assert.ok(trace.requirementTraceability[0].sprints.length >= 1);
    assert.ok(trace.requirementTraceability[0].tasks.length >= 1);
  });

  test('Handles Gemini API failures cleanly without creating fake sprints or tasks', async () => {
    const { po, project } = await seedProjectWithApprovedBacklog();

    // Malformed JSON -> 502
    setGeminiAdapterForTests(async () => ({ text: 'not valid json' }));
    const bad = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(bad.status, 502);
    assert.equal(bad.body.error.code, 'AI_INVALID_RESPONSE');
    assert.equal(await Sprint.countDocuments({ projectId: project._id }), 0);

    // Rate limit -> 429
    setGeminiAdapterForTests(async () => {
      const err = new Error('Rate limit');
      err.status = 429;
      throw err;
    });
    const rl = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(rl.status, 429);
    assert.equal(rl.body.error.code, 'AI_PROVIDER_RATE_LIMIT');

    // Timeout -> 504
    setGeminiAdapterForTests(async () => {
      const err = new Error('Request aborted');
      err.name = 'AbortError';
      throw err;
    });
    const to = await request(app)
      .post(`/api/v1/projects/${project._id}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(to.status, 504);
    assert.equal(to.body.error.code, 'AI_TIMEOUT');
  });
});
