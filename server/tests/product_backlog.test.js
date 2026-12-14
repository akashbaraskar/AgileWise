process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-backlog-test-secret';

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

async function seedProjectThroughStage6({ withApprovedAcForAll = true } = {}) {
  const owner = await registerUser('Owner', 'owner@backlog.dev');
  const po = await registerUser('PO', 'po@backlog.dev');
  const dev = await registerUser('Dev', 'dev@backlog.dev');
  const stakeholder = await registerUser('Stakeholder', 'sh@backlog.dev');

  const project = await Project.create({
    name: 'PulseCare Telehealth',
    key: 'PC',
    description: 'HIPAA-compliant telehealth scheduling and video consultation platform.',
    vision: {
      productVision: 'Enable seamless virtual patient-doctor consultations.',
      targetUsers: 'Patients, Physicians, Clinic Admins',
      businessGoals: 'Reduce no-show rate by 25%',
      projectScope: 'Auth, scheduling, video visits, e-prescriptions',
    },
    counters: { requirement: 2, epic: 1, story: 3, acceptanceCriteria: 3 },
    ownerId: owner.user._id,
  });

  await ProjectMember.insertMany([
    { projectId: project._id, userId: owner.user._id, role: 'project_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: po.user._id, role: 'product_owner', invitedBy: owner.user._id },
    { projectId: project._id, userId: dev.user._id, role: 'developer', invitedBy: owner.user._id },
    { projectId: project._id, userId: stakeholder.user._id, role: 'stakeholder', invitedBy: owner.user._id },
  ]);

  const plan = await ProjectPlan.create({
    projectId: project._id,
    vision: {
      productVisionStatement: 'Enable seamless virtual patient-doctor consultations.',
      problemStatement: 'Clinic visits suffer from long wait times and scheduling friction.',
      proposedSolution: 'Integrated booking and encrypted WebRTC consultations.',
      productObjectives: ['Launch MVP in 12 weeks', 'Maintain HIPAA security compliance'],
      targetUsers: 'Patients and Physicians',
      businessGoals: ['Reduce missed appointments by 25%'],
      expectedOutcomes: 'Faster clinical intake and higher patient retention.',
      projectScope: 'Core auth, booking, video visits, admin audit log',
    },
    timeline: { estimatedDuration: '12 weeks' },
    approvalStatus: 'approved',
    createdBy: owner.user._id,
    approvedBy: po.user._id,
    approvedAt: new Date(),
  });

  await TeamRecommendation.create({
    projectId: project._id,
    projectPlanId: plan._id,
    recommendedTeamSize: 4,
    teamSizeRationale: 'Focused cross-functional squad for telehealth MVP.',
    roles: [
      { roleName: 'Backend Engineer', category: 'backend', count: 2, responsibilities: ['Auth & APIs'] },
      { roleName: 'Frontend Engineer', category: 'frontend', count: 1, responsibilities: ['Booking & Video UI'] },
      { roleName: 'QA Engineer', category: 'qa', count: 1, responsibilities: ['E2E & Security QA'] },
    ],
  });

  await TechnologyRecommendation.create({
    projectId: project._id,
    projectPlanId: plan._id,
    stackRationale: 'Proven web stack with strong security tooling.',
    technologies: [
      { category: 'frontend', technologyName: 'React', purpose: 'SPA UI', suitabilityReason: 'Fast UI' },
      { category: 'backend', technologyName: 'Node.js + Express', purpose: 'REST API', suitabilityReason: 'Rapid API delivery' },
      { category: 'database', technologyName: 'PostgreSQL', purpose: 'Relational patient data', suitabilityReason: 'ACID guarantees' },
    ],
  });

  const [req1, req2] = await Requirement.insertMany([
    {
      projectId: project._id,
      code: 'PC-REQ-1',
      title: 'Role-Based Patient & Doctor Authentication',
      rawText: 'Users must authenticate securely with role-based permissions and MFA.',
      requirementType: 'non_functional',
      suggestedPriority: 'must',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: po.user._id,
    },
    {
      projectId: project._id,
      code: 'PC-REQ-2',
      title: 'Appointment Booking & Reminders',
      rawText: 'Patients can search doctors and book available telehealth slots.',
      requirementType: 'functional',
      suggestedPriority: 'must',
      approvalStatus: 'approved',
      status: 'approved',
      submittedBy: po.user._id,
    },
  ]);

  const epic1 = await Epic.create({
    projectId: project._id,
    code: 'PC-EP-1',
    title: 'Core Identity & Telehealth Scheduling',
    description: 'Secure authentication and patient appointment scheduling.',
    businessValue: 'Enables compliant onboarding and core booking revenue.',
    relatedRequirementIds: [req1._id, req2._id],
    suggestedPriority: 'must',
    approvalStatus: 'approved',
    createdBy: po.user._id,
  });

  const [s1, s2, s3] = await UserStory.insertMany([
    {
      projectId: project._id,
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      code: 'PC-US-1',
      title: 'Database & Secure JWT Authentication Foundation',
      userRole: 'Patient and Doctor',
      goal: 'register and sign in securely with role-based JWT tokens',
      businessBenefit: 'clinical data remains protected',
      description: 'As a Patient and Doctor, I want to register and sign in securely with role-based JWT tokens, so that clinical data remains protected.',
      suggestedPriority: 'must',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      epicId: epic1._id,
      relatedRequirementIds: [req2._id],
      code: 'PC-US-2',
      title: 'Patient Appointment Slot Booking',
      userRole: 'Patient',
      goal: 'book an available consultation slot with a physician',
      businessBenefit: 'I receive timely medical care',
      description: 'As a Patient, I want to book an available consultation slot with a physician, so that I receive timely medical care.',
      suggestedPriority: 'must',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      epicId: epic1._id,
      relatedRequirementIds: [req2._id],
      code: 'PC-US-3',
      title: 'AI Waiting Room Analytics Dashboard',
      userRole: 'Clinic Admin',
      goal: 'view predictive clinic wait-time trends across departments',
      businessBenefit: 'we optimize staffing long-term',
      description: 'As a Clinic Admin, I want to view predictive clinic wait-time trends across departments, so that we optimize staffing long-term.',
      suggestedPriority: 'could',
      approvalStatus: 'approved',
      createdBy: po.user._id,
    },
  ]);

  const acStatus = withApprovedAcForAll ? 'approved' : 'pending_review';
  await AcceptanceCriteria.insertMany([
    {
      projectId: project._id,
      userStoryId: s1._id,
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      code: 'PC-AC-1',
      title: 'Valid login issues JWT',
      given: 'a registered user with valid credentials',
      when: 'the user submits the login request',
      then: 'a signed JWT token and role payload are returned',
      statement: 'GIVEN a registered user with valid credentials\nWHEN the user submits the login request\nTHEN a signed JWT token and role payload are returned',
      order: 1,
      approvalStatus: acStatus,
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      userStoryId: s2._id,
      epicId: epic1._id,
      relatedRequirementIds: [req2._id],
      code: 'PC-AC-2',
      title: 'Slot booking creates confirmation',
      given: 'an authenticated patient viewing open slots',
      when: 'the patient confirms an available slot',
      then: 'the appointment is saved and marked booked',
      statement: 'GIVEN an authenticated patient viewing open slots\nWHEN the patient confirms an available slot\nTHEN the appointment is saved and marked booked',
      order: 1,
      approvalStatus: acStatus,
      createdBy: po.user._id,
    },
    {
      projectId: project._id,
      userStoryId: s3._id,
      epicId: epic1._id,
      relatedRequirementIds: [req2._id],
      code: 'PC-AC-3',
      title: 'Admin views trend chart',
      given: 'an authenticated clinic admin on the analytics tab',
      when: 'historical visit logs exist',
      then: 'average wait times are rendered per department',
      statement: 'GIVEN an authenticated clinic admin on the analytics tab\nWHEN historical visit logs exist\nTHEN average wait times are rendered per department',
      order: 1,
      approvalStatus: acStatus,
      createdBy: po.user._id,
    },
  ]);

  return { owner, po, dev, stakeholder, project, plan, req1, req2, epic1, stories: [s1, s2, s3] };
}

function buildValidBacklogAiResponse({ duplicateStory = false, circularDependency = false } = {}) {
  const items = [
    {
      userStoryCode: 'PC-US-1',
      priority: 'must',
      priorityRationale: 'Foundational authentication and database security required before any patient data flow.',
      businessValueScore: 98,
      estimatedStoryPoints: 5,
      complexityLevel: 'high',
      estimationRationale: 'Includes JWT auth, RBAC guards, password hashing, and database schema setup.',
      technicalRisks: ['Token expiry edge cases', 'HIPAA password policy enforcement'],
      estimationAssumptions: ['Standard PostgreSQL schema migrations'],
      needsDecomposition: false,
      decompositionReason: '',
      implementationOrder: 1,
      mvpClassification: 'mvp',
      mvpRationale: 'Essential security foundation for all MVP features.',
      recommendedTeamRole: 'Backend Engineer',
      dependencies: circularDependency
        ? [
            {
              prerequisiteStoryCode: 'PC-US-2',
              dependencyType: 'functional',
              reason: 'Artificial cycle for test verification',
            },
          ]
        : [],
    },
    {
      userStoryCode: 'PC-US-2',
      priority: 'must',
      priorityRationale: 'Core telehealth booking value proposition delivering direct patient utility.',
      businessValueScore: 92,
      estimatedStoryPoints: 13,
      complexityLevel: 'very_high',
      estimationRationale: 'Booking engine, conflict locking, timezone conversion, and notifications.',
      technicalRisks: ['Concurrent slot double-booking race conditions'],
      estimationAssumptions: ['Single clinic timezone in Phase 1'],
      needsDecomposition: true,
      decompositionReason: '13-point story spans calendar UI, locking API, and notification workflow.',
      implementationOrder: 2,
      mvpClassification: 'mvp',
      mvpRationale: 'Core deliverable for MVP launch.',
      recommendedTeamRole: 'Frontend Engineer',
      dependencies: [
        {
          prerequisiteStoryCode: 'PC-US-1',
          dependencyType: 'security',
          reason: 'Booking requires authenticated patient and doctor sessions.',
        },
      ],
    },
    {
      userStoryCode: 'PC-US-3',
      priority: 'could',
      priorityRationale: 'Valuable analytical insight but non-blocking for initial clinic launch.',
      businessValueScore: 45,
      estimatedStoryPoints: 8,
      complexityLevel: 'medium',
      estimationRationale: 'Requires aggregation queries and chart rendering.',
      technicalRisks: ['Insufficient historical telemetry in first month'],
      estimationAssumptions: ['Uses existing appointment timestamps'],
      needsDecomposition: false,
      decompositionReason: '',
      implementationOrder: 3,
      mvpClassification: 'post_mvp',
      mvpRationale: 'Deferred to Post-MVP once sufficient booking volume exists.',
      recommendedTeamRole: 'Frontend Engineer',
      dependencies: [
        {
          prerequisiteStoryCode: 'PC-US-2',
          dependencyType: 'data',
          reason: 'Wait-time analytics aggregates completed appointment bookings.',
        },
      ],
    },
  ];

  if (duplicateStory) {
    items.push({ ...items[0] });
  }

  return {
    items,
    mvpScopeSummary: {
      mvpObjectives: [
        'Deliver secure HIPAA-ready user authentication',
        'Enable end-to-end patient appointment booking',
      ],
      essentialFeatures: ['PC-US-1: Auth Foundation', 'PC-US-2: Slot Booking'],
      optionalFeatures: ['PC-US-3: Wait-time Analytics'],
      deferredFeatures: ['Predictive staffing alerts'],
      majorMvpRisks: ['Slot race conditions under peak morning traffic'],
    },
  };
}

describe('Phase 7 — AI-Powered Product Backlog & Prioritization', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    setGeminiAdapterForTests(null);
    await Promise.all([
      AIGenerationLog.deleteMany({}),
      BacklogItem.deleteMany({}),
      ProductBacklog.deleteMany({}),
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

  test('Prevents backlog generation when acceptance criteria or stories are unapproved', async () => {
    const { po, project, stories } = await seedProjectThroughStage6({ withApprovedAcForAll: false });

    let aiCalled = false;
    setGeminiAdapterForTests(async () => {
      aiCalled = true;
      return { text: JSON.stringify(buildValidBacklogAiResponse()) };
    });

    // All stories approved, but ACs are still pending_review -> blocked with 400
    const blockedByAc = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedByAc.status, 400);
    assert.equal(blockedByAc.body.error.code, 'APPROVED_CRITERIA_REQUIRED');
    assert.equal(aiCalled, false);

    // Unapproved story explicitly requested -> blocked with 400
    await UserStory.findByIdAndUpdate(stories[0]._id, { $set: { approvalStatus: 'pending_review' } });
    const blockedByStory = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ storyIds: [stories[0]._id] });
    assert.equal(blockedByStory.status, 400);
    assert.equal(blockedByStory.body.error.code, 'UNAPPROVED_STORY_FORBIDDEN');
    assert.equal(aiCalled, false);
  });

  test('Generates prioritized backlog from approved artifacts, deduplicates stories, preserves pending_review, and detects oversized stories', async () => {
    const { po, project } = await seedProjectThroughStage6();

    let capturedPrompt = '';
    setGeminiAdapterForTests(async ({ stage, prompt }) => {
      assert.equal(stage, 'product_backlog_generation');
      capturedPrompt = prompt;
      return {
        modelName: 'gemini-2.5-flash',
        text: JSON.stringify(buildValidBacklogAiResponse({ duplicateStory: true })),
      };
    });

    const genRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});

    assert.equal(genRes.status, 200);
    const { items, productBacklog, stats } = genRes.body.data;
    assert.equal(items.length, 3); // Duplicate PC-US-1 deduplicated
    assert.equal(stats.createdCount, 3);

    // Prompt included project vision, team, tech, requirements, epics, stories, and AC
    assert.match(capturedPrompt, /PulseCare Telehealth/);
    assert.match(capturedPrompt, /Backend Engineer/);
    assert.match(capturedPrompt, /PostgreSQL/);
    assert.match(capturedPrompt, /PC-REQ-1/);
    assert.match(capturedPrompt, /PC-EP-1/);
    assert.match(capturedPrompt, /PC-AC-1/);

    // All generated items start as pending_review (never auto-approved)
    for (const item of items) {
      assert.equal(item.approvalStatus, 'pending_review');
      assert.ok(item.code.startsWith('PC-BL-'));
      assert.ok(item.priorityRationale.length > 0);
      assert.ok(item.estimationRationale.length > 0);
      assert.ok(item.mvpRationale.length > 0);
    }

    // Oversized 13-pt story flagged for decomposition
    const bookingItem = items.find((i) => i.userStoryId.code === 'PC-US-2');
    assert.equal(bookingItem.estimatedStoryPoints, 13);
    assert.equal(bookingItem.needsDecomposition, true);
    assert.equal(bookingItem.dependencies.length, 1);
    assert.equal(bookingItem.dependencies[0].prerequisiteStoryId.code, 'PC-US-1');

    assert.equal(productBacklog.mvpScopeSummary.mvpObjectives.length, 2);
    assert.equal(productBacklog.dependencyHealth.hasCircularDependencies, false);
  });

  test('Detects and breaks AI circular dependencies with warnings & rejects manual self, cross-project, and circular dependencies', async () => {
    const { po, project, stories } = await seedProjectThroughStage6();
    const outsider = await registerUser('Outsider', 'outsider@other.dev');
    const otherProjRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ name: 'Other Project', key: 'OTH' });
    const otherStory = await UserStory.create({
      projectId: otherProjRes.body.data.project._id,
      epicId: new mongoose.Types.ObjectId(),
      code: 'OTH-US-1',
      title: 'External Story',
      userRole: 'User',
      goal: 'do something external',
      businessBenefit: 'external value',
      description: 'As a User, I want to do something external, so that external value.',
      approvalStatus: 'approved',
      createdBy: outsider.user._id,
    });

    // AI returns circular dependency PC-US-1 -> PC-US-2 -> PC-US-1
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(buildValidBacklogAiResponse({ circularDependency: true })),
    }));

    const genRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});

    assert.equal(genRes.status, 200);
    assert.equal(genRes.body.data.productBacklog.dependencyHealth.hasCircularDependencies, true);
    assert.ok(
      genRes.body.data.productBacklog.dependencyHealth.circularDependencyWarnings.length >= 1
    );
    assert.match(
      genRes.body.data.productBacklog.dependencyHealth.circularDependencyWarnings[0]
        .resolutionRecommendation,
      /Break the cycle/i
    );

    const item1 = genRes.body.data.items.find((i) => i.userStoryId.code === 'PC-US-1');
    const item2 = genRes.body.data.items.find((i) => i.userStoryId.code === 'PC-US-2');

    // Manual self-dependency -> 400
    const selfDep = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${item1._id}/dependencies`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        dependencies: [
          {
            prerequisiteStoryId: stories[0]._id,
            dependencyType: 'technical',
            reason: 'Self dependency should fail',
          },
        ],
      });
    assert.equal(selfDep.status, 400);
    assert.equal(selfDep.body.error.code, 'SELF_DEPENDENCY_FORBIDDEN');

    // Manual cross-project dependency -> 400
    const crossDep = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${item1._id}/dependencies`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        dependencies: [
          {
            prerequisiteStoryId: otherStory._id,
            dependencyType: 'technical',
            reason: 'Cross project reference should fail',
          },
        ],
      });
    assert.equal(crossDep.status, 400);
    assert.equal(crossDep.body.error.code, 'INVALID_DEPENDENCY_REFERENCE');

    // Manual circular dependency: reset item1 deps, ensure item2 depends on item1, then try item1 -> item2 -> 400
    await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${item1._id}/dependencies`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ dependencies: [] })
      .expect(200);

    await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${item2._id}/dependencies`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        dependencies: [
          { prerequisiteStoryId: stories[0]._id, dependencyType: 'security', reason: 'Auth first' },
        ],
      })
      .expect(200);

    const cycleRes = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${item1._id}/dependencies`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        dependencies: [
          {
            prerequisiteStoryId: stories[1]._id,
            dependencyType: 'functional',
            reason: 'Creates cycle with PC-US-2',
          },
        ],
      });
    assert.equal(cycleRes.status, 400);
    assert.equal(cycleRes.body.error.code, 'CIRCULAR_DEPENDENCY_DETECTED');
  });

  test('Supports editing, Fibonacci validation, reordering, approval, regeneration preservation, AI analysis, and Sprint Planning readiness gate', async () => {
    const { po, dev, stakeholder, project, stories } = await seedProjectThroughStage6();
    const outsider = await registerUser('Outsider', 'outsider2@backlog.dev');

    setGeminiAdapterForTests(async ({ stage }) => {
      if (stage === 'product_backlog_generation') {
        return { text: JSON.stringify(buildValidBacklogAiResponse()) };
      }
      if (stage === 'product_backlog_analysis') {
        return {
          text: JSON.stringify({
            overallHealthScore: 84,
            summary: 'Backlog is well-structured; consider decomposing PC-US-2 before Sprint 1.',
            recommendations: [
              {
                category: 'oversized_story',
                severity: 'high',
                title: 'Split 13-point booking story',
                description: 'PC-US-2 is 13 points and combines slot search with booking.',
                affectedCodes: ['PC-BL-2', 'PC-US-2'],
                suggestedAction: 'Decompose into slot search (5 pts) and reservation lock (8 pts).',
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected stage ${stage}`);
    });

    const genRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genRes.status, 200);
    const [bl1, bl2, bl3] = genRes.body.data.items;

    // Invalid Fibonacci story point rejected with 400
    const badEstimate = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${bl2._id}/estimate`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ estimatedStoryPoints: 4 });
    assert.equal(badEstimate.status, 400);
    assert.equal(badEstimate.body.error.code, 'VALIDATION_ERROR');

    // Developer CAN modify story point estimates manually
    const devEstimate = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${bl2._id}/estimate`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        estimatedStoryPoints: 8,
        complexityLevel: 'high',
        estimationRationale: 'Refined after splitting email reminders into post-MVP.',
      });
    assert.equal(devEstimate.status, 200);
    assert.equal(devEstimate.body.data.item.estimatedStoryPoints, 8);
    assert.equal(devEstimate.body.data.item.generationStatus, 'edited');
    assert.equal(devEstimate.body.data.item.needsDecomposition, false);

    // Developer CANNOT modify priority or approve, and Stakeholder CANNOT estimate
    await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${bl2._id}/priority`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ priority: 'should' })
      .expect(403);

    await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/${bl2._id}/approve`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({})
      .expect(403);

    await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${bl2._id}/estimate`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({ estimatedStoryPoints: 5 })
      .expect(403);

    // Cross-project outsider blocked (403) and unauthenticated blocked (401)
    await request(app)
      .get(`/api/v1/projects/${project._id}/backlog`)
      .expect(401);

    await request(app)
      .get(`/api/v1/projects/${project._id}/backlog`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .expect(403);

    // PO updates priority & MVP scope on bl3 and approves bl1
    await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/${bl3._id}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ priority: 'should', mvpClassification: 'mvp', mvpRationale: 'Include basic wait metrics in MVP.' })
      .expect(200);

    await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/${bl1._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({})
      .expect(200);

    // Regenerating backlog preserves approved bl1 and manually edited bl2 & bl3!
    const regenRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/regenerate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ mode: 'preserve_approved_and_edited' });
    assert.equal(regenRes.status, 200);
    assert.equal(regenRes.body.data.stats.preservedCount, 3);
    const bl1AfterRegen = regenRes.body.data.items.find((i) => i._id === bl1._id);
    const bl2AfterRegen = regenRes.body.data.items.find((i) => i._id === bl2._id);
    assert.equal(bl1AfterRegen.approvalStatus, 'approved');
    assert.equal(bl2AfterRegen.estimatedStoryPoints, 8);

    // Single-item regeneration on approved bl1 is blocked with 409 APPROVED_ITEM_PROTECTED
    const blockedSingleRegen = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/${bl1._id}/regenerate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedSingleRegen.status, 409);
    assert.equal(blockedSingleRegen.body.error.code, 'APPROVED_ITEM_PROTECTED');

    // Reorder backlog & verify persistence
    const reorderRes = await request(app)
      .patch(`/api/v1/projects/${project._id}/backlog/reorder`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ orderedItemIds: [bl1._id, bl2._id, bl3._id] });
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.body.data.items[0]._id, bl1._id);
    assert.equal(reorderRes.body.data.items[0].implementationOrder, 1);
    assert.equal(reorderRes.body.data.items[2].implementationOrder, 3);

    // AI Backlog Analysis returns advisory recommendations without modifying items
    const analyzeRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(analyzeRes.status, 200);
    assert.equal(analyzeRes.body.data.analysis.overallHealthScore, 84);
    assert.equal(analyzeRes.body.data.analysis.recommendations[0].status, 'advisory');

    // Upstream change flags affected backlog item needsReview without revoking approval
    await request(app)
      .patch(`/api/v1/projects/${project._id}/stories/${stories[0]._id}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ title: 'Database & Hardened JWT Auth Foundation' })
      .expect(200);

    const bl1Detail = await request(app)
      .get(`/api/v1/projects/${project._id}/backlog/${bl1._id}`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(bl1Detail.body.data.item.approvalStatus, 'approved');
    assert.equal(bl1Detail.body.data.item.needsReview, true);

    // Readiness gate blocks completion while items pending / needsReview / MVP unreviewed
    const blockedComplete = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/complete`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedComplete.status, 400);
    assert.equal(blockedComplete.body.error.code, 'BACKLOG_COMPLETION_BLOCKED');

    // Bulk approve all eligible items (clears needsReview and approves bl2, bl3)
    await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/approve-bulk`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ scope: 'all_eligible', action: 'approve' })
      .expect(200);

    // Mark MVP scope reviewed
    await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/mvp-review`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ reviewed: true })
      .expect(200);

    // Complete Product Backlog phase -> succeeds and prepares Sprint Planning
    const completeRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/complete`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.productBacklog.sprintPlanningReady, true);
    assert.equal(completeRes.body.data.nextPhase.key, 'sprint-planning');

    // Verify Overview & Traceability + Workflow Progress reflect Stage 7 completion
    const [progressRes, traceRes] = await Promise.all([
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/progress`)
        .set('Authorization', `Bearer ${dev.token}`),
      request(app)
        .get(`/api/v1/projects/${project._id}/workflow/traceability`)
        .set('Authorization', `Bearer ${dev.token}`),
    ]);

    assert.equal(progressRes.status, 200);
    assert.equal(progressRes.body.data.progress.stages.length, 14);
    assert.equal(progressRes.body.data.progress.stages[6].key, 'backlog');
    assert.equal(progressRes.body.data.progress.stages[6].status, 'completed');

    const trace = traceRes.body.data.traceability;
    assert.equal(trace.summary.totalBacklogItems, 3);
    assert.equal(trace.summary.approvedBacklogItems, 3);
    assert.equal(trace.summary.totalEstimatedStoryPoints, 21); // 5 + 8 + 8
    assert.equal(trace.summary.mvpFeatureCount, 3);
    assert.equal(trace.summary.backlogCompletionStatus, 'completed');
    assert.equal(trace.summary.backlogCompleted, true);
    assert.equal(trace.summary.sprintPlanningCompleted, false);
    assert.equal(trace.summary.workflowCompleted, false);
    assert.ok(trace.requirementTraceability[0].backlogItems.length >= 1);
  });

  test('Handles Gemini API failures cleanly without returning fake backlog items or corrupting existing data', async () => {
    const { po, project } = await seedProjectThroughStage6();

    // Malformed JSON -> 502 AI_INVALID_RESPONSE
    setGeminiAdapterForTests(async () => ({ text: '{ invalid json' }));
    const malformed = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(malformed.status, 502);
    assert.equal(malformed.body.error.code, 'AI_INVALID_RESPONSE');
    assert.equal(await BacklogItem.countDocuments({ projectId: project._id }), 0);

    // Rate limit 429 -> 429 AI_PROVIDER_RATE_LIMIT
    setGeminiAdapterForTests(async () => {
      const err = new Error('Quota exceeded');
      err.status = 429;
      throw err;
    });
    const rateLimited = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(rateLimited.status, 429);
    assert.equal(rateLimited.body.error.code, 'AI_PROVIDER_RATE_LIMIT');
    assert.equal(await BacklogItem.countDocuments({ projectId: project._id }), 0);

    // Timeout -> 504 AI_TIMEOUT
    setGeminiAdapterForTests(async () => {
      const err = new Error('Request aborted due to timeout');
      err.name = 'AbortError';
      throw err;
    });
    const timedOut = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(timedOut.status, 504);
    assert.equal(timedOut.body.error.code, 'AI_TIMEOUT');

    // Empty AI response -> 502 AI_INVALID_RESPONSE
    setGeminiAdapterForTests(async () => ({ text: '   ' }));
    const emptyRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(emptyRes.status, 502);
    assert.equal(emptyRes.body.error.code, 'AI_INVALID_RESPONSE');

    // Network error -> 503 AI_NETWORK_ERROR
    setGeminiAdapterForTests(async () => {
      const err = new Error('fetch failed');
      err.cause = { code: 'ECONNRESET' };
      throw err;
    });
    const netErrRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(netErrRes.status, 503);
    assert.equal(netErrRes.body.error.code, 'AI_NETWORK_ERROR');
  });

  test('Gemini responseSchema uses only valid string enums and backend Zod rejects non-Fibonacci story points', async () => {
    const { po, project } = await seedProjectThroughStage6();

    function collectInvalidEnums(node, path = 'root') {
      if (!node || typeof node !== 'object') return [];
      const issues = [];
      if (Array.isArray(node.enum)) {
        if (node.type !== 'STRING' && node.type !== 'string') {
          issues.push(`${path}: enum used on non-STRING type (${node.type})`);
        }
        for (let i = 0; i < node.enum.length; i += 1) {
          if (typeof node.enum[i] !== 'string') {
            issues.push(`${path}.enum[${i}]: expected string, got ${typeof node.enum[i]}`);
          }
        }
      }
      if (node.properties && typeof node.properties === 'object') {
        for (const [key, val] of Object.entries(node.properties)) {
          issues.push(...collectInvalidEnums(val, `${path}.properties.${key}`));
        }
      }
      if (node.items) {
        issues.push(...collectInvalidEnums(node.items, `${path}.items`));
      }
      return issues;
    }

    let capturedSchema = null;
    const nonFibonacciPayload = buildValidBacklogAiResponse();
    nonFibonacciPayload.items[0].estimatedStoryPoints = 4;

    setGeminiAdapterForTests(async ({ responseSchema }) => {
      capturedSchema = responseSchema;
      return { text: JSON.stringify(nonFibonacciPayload) };
    });

    const invalidPtsRes = await request(app)
      .post(`/api/v1/projects/${project._id}/backlog/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});

    assert.ok(capturedSchema, 'responseSchema should be forwarded to Gemini client');
    assert.deepEqual(collectInvalidEnums(capturedSchema), []);
    assert.equal(invalidPtsRes.status, 502);
    assert.equal(invalidPtsRes.body.error.code, 'AI_INVALID_RESPONSE');
    assert.equal(await BacklogItem.countDocuments({ projectId: project._id }), 0);
  });
});
