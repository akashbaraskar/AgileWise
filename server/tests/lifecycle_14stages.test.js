process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-14stage-lifecycle-secret';

const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const User = require('../models/User');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { Requirement } = require('../models/Requirement');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { ProductBacklog } = require('../models/ProductBacklog');
const { SprintPlan } = require('../models/SprintPlan');
const { TeamCapacity } = require('../models/TeamCapacity');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { ChangeRequest } = require('../models/ChangeRequest');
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

describe('14-Stage Agile Lifecycle Upgrades (Stages 1, 6, 8, 10, 11, 12, 13, 14)', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  after(async () => {
    setGeminiAdapterForTests(null);
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  afterEach(async () => {
    setGeminiAdapterForTests(null);
    await Promise.all(
      Object.values(mongoose.connection.collections).map((c) => c.deleteMany({}))
    );
  });

  test('Stage 1 Vision AI, Stage 6 AC Add Input, Stage 8 Manual Sprint, Stage 10 QA Gate, Stage 11 Review, Stage 12->13 Change & Version History, Stage 14 Next Sprint', async () => {
    const owner = await registerUser('Owner', 'owner@14stage.dev');
    const dev = await registerUser('Dev', 'dev@14stage.dev');
    const stakeholder = await registerUser('Stakeholder', 'sh@14stage.dev');

    // Create project via API
    const createProjRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'MediFlow Clinic OS',
        key: 'MF',
        description: 'Clinic appointment scheduling, patient portal, and telehealth records.',
      });
    assert.equal(createProjRes.status, 201);
    const projectId = createProjRes.body.data.project._id;

    await ProjectMember.insertMany([
      {
        projectId,
        userId: dev.user._id,
        role: 'developer',
        invitedBy: owner.user._id,
        joinedAt: new Date(),
      },
      {
        projectId,
        userId: stakeholder.user._id,
        role: 'stakeholder',
        invitedBy: owner.user._id,
        joinedAt: new Date(),
      },
    ]);

    // Stage 1: Generate Product Vision with AI + Approve
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        productVision: 'Empower independent clinics with unified patient scheduling and care records.',
        problemStatement: 'Manual phone bookings cause double-bookings and missed outpatient visits.',
        targetUsers: 'Independent medical clinics and outpatient patients',
        businessGoals: 'Cut booking drop-offs by 40% and digitize patient intake forms.',
        projectScope: 'MVP covers online slot scheduling, patient profiles, and visit notes.',
        expectedOutcomes: 'Faster clinic check-in and fewer missed appointments.',
        constraints: 'HIPAA privacy compliance and low front-desk training overhead.',
        additionalContext: 'Outpatient clinics focus.',
      }),
    }));

    const visGenRes = await request(app)
      .post(`/api/v1/projects/${projectId}/vision/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ additionalInput: 'Focus on outpatient clinics.' });
    assert.equal(visGenRes.status, 200);
    assert.match(visGenRes.body.data.vision.productVision, /Empower independent clinics/);

    const visApproveRes = await request(app)
      .post(`/api/v1/projects/${projectId}/vision/approve`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ action: 'approve' });
    assert.equal(visApproveRes.status, 200);
    assert.equal(visApproveRes.body.data.project.workflowMeta.visionApprovalStatus, 'approved');

    // Seed approved Req -> Epic -> Story -> AC -> Backlog -> Sprint 1 + Task
    const req1 = await Requirement.create({
      projectId,
      code: 'MF-REQ-1',
      title: 'Online Patient Appointment Booking',
      rawText: 'Patients must be able to book clinic slots online safely.',
      requirementType: 'functional',
      suggestedPriority: 'must',
      status: 'approved',
      approvalStatus: 'approved',
      submittedBy: owner.user._id,
    });
    const epic1 = await Epic.create({
      projectId,
      code: 'MF-EP-1',
      title: 'Patient Scheduling',
      description: 'Appointment lifecycle management',
      businessValue: 'Reduces phone load and double-bookings.',
      relatedRequirementIds: [req1._id],
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });
    const story1 = await UserStory.create({
      projectId,
      code: 'US-001',
      title: 'Book appointment slot',
      userRole: 'Patient',
      goal: 'reserve an available clinic time slot online',
      businessBenefit: 'I avoid calling reception',
      description: 'As a Patient, I want to reserve an available clinic time slot online, so that I avoid calling reception.',
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });
    const story2 = await UserStory.create({
      projectId,
      code: 'US-002',
      title: 'Cancel appointment slot',
      userRole: 'Patient',
      goal: 'cancel my appointment online',
      businessBenefit: 'other patients can take the slot',
      description: 'As a Patient, I want to cancel my appointment online, so that other patients can take the slot.',
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });

    const ac1 = await AcceptanceCriteria.create({
      projectId,
      code: 'AC-001',
      userStoryId: story1._id,
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      title: 'Slot reservation confirmation',
      given: 'an available slot exists',
      when: 'the patient confirms booking',
      then: 'a confirmation code is shown',
      statement: 'GIVEN an available slot exists WHEN the patient confirms booking THEN a confirmation code is shown',
      order: 1,
      approvalStatus: 'approved',
      verificationStatus: 'passed',
      createdBy: owner.user._id,
    });

    // Stage 6: Add Input refinement for Acceptance Criteria preserves approved AC-001 & creates AC-002
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        criteriaByStory: [
          {
            userStoryCode: 'US-001',
            criteria: [
              {
                action: 'update',
                targetCriteriaCode: 'AC-001',
                title: 'Slot reservation confirmation',
                given: 'an available slot exists',
                when: 'the patient confirms booking',
                then: 'a confirmation code is shown',
              },
              {
                action: 'create',
                title: 'Reject double-booked slot',
                given: 'the slot was just booked by another patient',
                when: 'the patient submits booking',
                then: 'an error prompts choosing another slot',
              },
            ],
          },
        ],
      }),
    }));

    const acAddRes = await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        storyIds: [String(story1._id)],
        additionalInput: 'Include double-booking prevention criteria',
      });
    assert.equal(acAddRes.status, 200);
    assert.equal(acAddRes.body.data.createdCriteria.length, 1);
    const ac1After = await AcceptanceCriteria.findById(ac1._id).lean();
    assert.equal(ac1After.approvalStatus, 'approved');

    await BacklogItem.insertMany([
      {
        projectId,
        code: 'BL-001',
        userStoryId: story1._id,
        epicId: epic1._id,
        relatedRequirementIds: [req1._id],
        title: story1.title,
        description: story1.description,
        priority: 'must',
        estimatedStoryPoints: 5,
        mvpClassification: 'mvp',
        implementationOrder: 1,
        approvalStatus: 'approved',
        createdBy: owner.user._id,
      },
      {
        projectId,
        code: 'BL-002',
        userStoryId: story2._id,
        epicId: epic1._id,
        relatedRequirementIds: [req1._id],
        title: story2.title,
        description: story2.description,
        priority: 'should',
        estimatedStoryPoints: 3,
        mvpClassification: 'mvp',
        implementationOrder: 2,
        approvalStatus: 'approved',
        createdBy: owner.user._id,
      },
    ]);
    await ProductBacklog.create({
      projectId,
      sprintPlanningReady: true,
      lastGeneratedAt: new Date(),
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
    await TeamCapacity.create({
      projectId,
      sprintDurationWeeks: 2,
      totalAvailableDevHoursPerSprint: 80,
      recommendedMaxPointsPerSprint: 10,
    });

    // Stage 8: Manual Sprint Creation
    const manualSprintRes = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Sprint 1',
        goal: 'Launch online slot booking',
        durationWeeks: 2,
        estimatedCapacityPoints: 10,
        userStoryIds: [String(story1._id)],
      });
    assert.equal(manualSprintRes.status, 201);
    const sprint1 = manualSprintRes.body.data.sprint;
    await Sprint.updateOne({ _id: sprint1._id }, { $set: { approvalStatus: 'approved' } });
    await UserStory.updateOne({ _id: story1._id }, { $set: { sprintId: sprint1._id } });

    await Task.create({
      projectId,
      sprintId: sprint1._id,
      userStoryId: story1._id,
      epicId: epic1._id,
      relatedRequirementIds: [req1._id],
      code: 'TSK-001',
      title: 'Build booking API',
      description: 'Implement POST /bookings endpoint with uniqueness lock.',
      category: 'backend',
      recommendedTeamRole: 'Backend Engineer',
      estimatedHours: 6,
      priority: 'high',
      approvalStatus: 'approved',
      executionStatus: 'done',
      assigneeId: dev.user._id,
      createdBy: owner.user._id,
    });

    const startSp1 = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprint1._id}/start`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(startSp1.status, 200);

    // Stage 10: AI Test Case Generation + Execution + Bug + Quality Gate
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        testCases: [
          {
            userStoryCode: 'US-001',
            acceptanceCriteriaCode: 'AC-001',
            title: 'Verify booking confirmation API',
            description: 'Ensure confirming a valid clinic slot creates a reservation and returns a confirmation code.',
            testType: 'integration',
            preconditions: 'At least one open slot exists for Dr. Smith.',
            steps: ['Select open slot', 'POST /bookings', 'Assert 201 and confirmation code'],
            expectedResult: 'Booking saved and confirmation code returned',
          },
        ],
      }),
    }));

    const tcGenRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/test-cases/generate`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ sprintId: sprint1._id, storyIds: [String(story1._id)] });
    assert.equal(tcGenRes.status, 200);
    assert.equal(tcGenRes.body.data.testCases.length, 1);
    const tcId = tcGenRes.body.data.testCases[0]._id;

    // Log a critical bug on story1
    const bugRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/bugs`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        title: 'Double booking throws 500 error',
        description: 'Submitting two simultaneous POST /bookings requests for the same slot throws HTTP 500.',
        severity: 'critical',
        priority: 'p0',
        userStoryId: story1._id,
        sprintId: sprint1._id,
        testCaseId: tcId,
      });
    assert.equal(bugRes.status, 201);
    const bugId = bugRes.body.data.bug._id;

    // Execute TC as failed -> story1 executionStatus should NOT be completed
    await request(app)
      .post(`/api/v1/projects/${projectId}/testing/test-cases/${tcId}/execute`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ executionStatus: 'failed', actualResult: 'Returned HTTP 500' });
    let story1Doc = await UserStory.findById(story1._id).lean();
    assert.notEqual(story1Doc.executionStatus, 'completed');

    // Resolve bug and pass test case -> story1 transitions to completed via quality gate
    await request(app)
      .patch(`/api/v1/projects/${projectId}/testing/bugs/${bugId}`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ status: 'resolved', resolutionNotes: 'Added unique index guard' });

    await AcceptanceCriteria.updateMany(
      { userStoryId: story1._id },
      { $set: { verificationStatus: 'passed' } }
    );
    await request(app)
      .post(`/api/v1/projects/${projectId}/testing/test-cases/${tcId}/execute`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ executionStatus: 'passed', actualResult: 'Returned HTTP 409 safely' });

    story1Doc = await UserStory.findById(story1._id).lean();
    assert.equal(story1Doc.executionStatus, 'completed');

    // Complete Sprint 1
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        goalAssessment: 'achieved',
        summary: 'Sprint 1 delivered core slot booking and resolved double-booking bug.',
        deliveredHighlights: ['US-001 delivered and tested'],
        carryoverRecommendations: [],
        processImprovements: ['Automate race-condition regression tests'],
      }),
    }));
    const completeSp1 = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprint1._id}/complete`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(completeSp1.status, 200);

    // Stage 11: Update & Approve Sprint Review Report
    const reviewGet = await request(app)
      .get(`/api/v1/projects/${projectId}/sprints/${sprint1._id}/review`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(reviewGet.status, 200);
    assert.equal(reviewGet.body.data.stories.length, 1);

    const reviewPatch = await request(app)
      .patch(`/api/v1/projects/${projectId}/sprints/${sprint1._id}/review`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        demonstrationNotes: 'Demoed slot booking flow to clinic director.',
        approvalStatus: 'approved',
        storyDecisions: [
          {
            userStoryId: String(story1._id),
            decision: 'accepted',
            comment: 'Works cleanly.',
          },
        ],
      });
    assert.equal(reviewPatch.status, 200);
    assert.equal(reviewPatch.body.data.review.approvalStatus, 'approved');

    // Stage 12: Stakeholder Feedback -> Convert to Change Request (Stage 13)
    const fbRes = await request(app)
      .post(`/api/v1/projects/${projectId}/analytics/feedback`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({
        targetType: 'sprint',
        targetId: sprint1._id,
        category: 'feature_request',
        priority: 'must',
        title: 'Add SMS confirmation for bookings',
        description: 'Patients also want SMS alerts right after booking.',
      });
    assert.equal(fbRes.status, 201);
    const feedbackId = fbRes.body.data.feedback._id;

    const convertRes = await request(app)
      .post(`/api/v1/projects/${projectId}/analytics/feedback/${feedbackId}/convert-to-change`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(convertRes.status, 201, JSON.stringify(convertRes.body));
    const changeId = convertRes.body.data.changeRequest._id;

    // Stage 13: AI Impact Analysis + Approve Change Request
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        summary: 'Extends MF-REQ-1 booking flow to trigger an SMS notification upon confirmation.',
        implementationImpact: 'medium',
        affectedEpicCodes: ['MF-EP-1'],
        affectedStoryCodes: ['US-001'],
        affectedCriteriaCodes: ['AC-001'],
        affectedBacklogCodes: ['BL-001'],
        conflictingRequirementCodes: [],
        suggestedArtifactUpdates: ['Add SMS confirmation step to US-001'],
        recommendedBacklogAction: 'Create a 3-point SMS confirmation story for Sprint 2.',
      }),
    }));

    const analyzeChangeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/changes/${changeId}/analyze`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(analyzeChangeRes.status, 200, JSON.stringify(analyzeChangeRes.body));
    assert.ok(analyzeChangeRes.body.data.changeRequest.impactAnalysis?.analyzedAt);

    // Link change request to req1 before approving so version history increments
    await ChangeRequest.updateOne(
      { _id: changeId },
      { $set: { targetRequirementId: req1._id, changeType: 'modify_requirement' } }
    );

    const decideChangeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/changes/${changeId}/decide`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ action: 'approve', decisionNote: 'Approved for Sprint 2' });
    assert.equal(decideChangeRes.status, 200, JSON.stringify(decideChangeRes.body));
    assert.equal(decideChangeRes.body.data.changeRequest.status, 'approved');

    const req1Updated = await Requirement.findById(req1._id).lean();
    assert.equal(req1Updated.version, 2);
    assert.equal(req1Updated.versionHistory.length, 1);
    // Downstream story1 is selectively flagged for review rather than overwritten
    const flaggedStory1 = await UserStory.findById(story1._id).lean();
    assert.equal(flaggedStory1.needsReview, true);
    assert.equal(flaggedStory1.approvalStatus, 'approved');

    // Stage 14: Next Sprint Summary + AI Recommendation + Start Next Sprint -> Sprint 2
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        previousSprintSummary: 'Sprint 1 completed US-001 (5 pts) cleanly with zero open defects.',
        recommendedSprintName: 'Sprint 2',
        recommendedSprintGoal: 'Deliver appointment cancellation and SMS confirmations',
        recommendedDurationWeeks: 2,
        carryoverStoryCodes: [],
        recommendedNewStoryCodes: ['US-002'],
        priorityAdjustments: [
          {
            userStoryCode: 'US-002',
            recommendedPriority: 'must',
            reason: 'Essential complement to online slot booking.',
          },
        ],
        risksAndDependencies: ['Verify SMS gateway credentials before kickoff.'],
      }),
    }));

    const nextSummaryRes = await request(app)
      .get(`/api/v1/projects/${projectId}/iterations/next-sprint-summary`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(nextSummaryRes.status, 200);
    assert.equal(nextSummaryRes.body.data.nextSprintNumber, 2);
    assert.equal(nextSummaryRes.body.data.historicalSprints.length, 1);

    const recRes = await request(app)
      .post(`/api/v1/projects/${projectId}/iterations/recommend`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(recRes.status, 200);
    assert.equal(recRes.body.data.recommendation.recommendedSprintName, 'Sprint 2');

    const startNextRes = await request(app)
      .post(`/api/v1/projects/${projectId}/iterations/start-next-sprint`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        sprintName: 'Sprint 2',
        sprintGoal: 'Cancel appointments & SMS alerts',
        durationWeeks: 2,
        estimatedCapacityPoints: 10,
        additionalStoryIds: [String(story2._id)],
      });
    assert.equal(startNextRes.status, 201, JSON.stringify(startNextRes.body));
    assert.equal(startNextRes.body.data.redirectStage, 'sprint-planning');
    assert.equal(startNextRes.body.data.nextSprint.sprintNumber, 2);
    assert.equal(startNextRes.body.data.nextSprint.assignedStories.length, 1);

    // Sprint 1 completed history remains preserved
    const allSprints = await Sprint.find({ projectId }).sort({ sprintNumber: 1 }).lean();
    assert.equal(allSprints.length, 2);
    assert.equal(allSprints[0].executionStatus, 'completed');
    assert.equal(allSprints[1].executionStatus, 'planned');

    // Workflow progress reports all 14 stages cleanly
    const progressRes = await request(app)
      .get(`/api/v1/projects/${projectId}/workflow/progress`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(progressRes.status, 200);
    assert.equal(progressRes.body.data.progress.stages.length, 14);
    assert.equal(progressRes.body.data.progress.stages[0].key, 'vision');
    assert.equal(progressRes.body.data.progress.stages[13].key, 'next-sprint');
  });

  test('Stage 9 Stack-Matched Development Workspace, 7-column Kanban, Kanban Project Report & Stage 10 Automated QA Return Flow', async () => {
    const owner = await registerUser('ArchOwner', 'arch@14stage.dev');
    const dev = await registerUser('ArchDev', 'archdev@14stage.dev');

    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'FinLedger Core',
        key: 'FL',
        description: 'Python FastAPI & PostgreSQL enterprise ledger and reporting service.',
      });
    const projectId = projRes.body.data.project._id;

    await ProjectMember.create({
      projectId,
      userId: dev.user._id,
      role: 'developer',
      invitedBy: owner.user._id,
      joinedAt: new Date(),
    });

    // Stage 2 stack uses PostgreSQL + FastAPI + Next.js (NOT MERN)
    await TechnologyRecommendation.create({
      projectId,
      stackRationale: 'Strong typed SQL ledger + Python async API',
      technologies: [
        { category: 'frontend', technologyName: 'Next.js', purpose: 'Web UI', suitabilityReason: 'SSR' },
        { category: 'backend', technologyName: 'FastAPI (Python)', purpose: 'REST API', suitabilityReason: 'Async speed' },
        { category: 'database', technologyName: 'PostgreSQL', purpose: 'ACID Ledger DB', suitabilityReason: 'Strong transactions' },
      ],
    });

    const req = await Requirement.create({
      projectId,
      code: 'FL-REQ-1',
      title: 'Ledger Entry API',
      rawText: 'Support double-entry ledger transaction creation and audit trail.',
      requirementType: 'functional',
      suggestedPriority: 'must',
      status: 'approved',
      approvalStatus: 'approved',
      submittedBy: owner.user._id,
    });
    const epic = await Epic.create({
      projectId,
      code: 'FL-EP-1',
      title: 'Ledger Core',
      description: 'Ledger transactions',
      businessValue: 'Audit compliance',
      relatedRequirementIds: [req._id],
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });
    const story = await UserStory.create({
      projectId,
      code: 'FL-US-1',
      title: 'Create journal entry',
      userRole: 'Accountant',
      goal: 'record balanced debit/credit transactions',
      businessBenefit: 'books remain reconciled',
      description: 'As an Accountant, I want balanced entries.',
      epicId: epic._id,
      relatedRequirementIds: [req._id],
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });
    const sprint = await Sprint.create({
      projectId,
      sprintNumber: 1,
      code: 'FL-SPR-1',
      name: 'Sprint 1',
      goal: 'Ledger core setup',
      durationWeeks: 2,
      assignedStories: [{ userStoryId: story._id, storyPoints: 5 }],
      totalStoryPoints: 5,
      approvalStatus: 'approved',
      executionStatus: 'active',
      createdBy: owner.user._id,
    });

    // 1. Development workspace dynamically adapts to Next.js + FastAPI + PostgreSQL (does NOT force MongoDB)
    const wsRes = await request(app)
      .get(`/api/v1/projects/${projectId}/development`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(wsRes.status, 200);
    const ws = wsRes.body.data.workspace;
    assert.match(ws.stackSummary.database, /PostgreSQL/);
    assert.match(ws.stackSummary.backend, /FastAPI/);
    assert.ok(ws.scaffoldFiles.some((f) => f.path.endsWith('schema.sql')));
    assert.ok(ws.scaffoldFiles.some((f) => f.path.endsWith('main.py')));
    assert.ok(ws.scaffoldFiles.some((f) => f.path.endsWith('page.tsx')));

    await request(app)
      .post(`/api/v1/projects/${projectId}/development/initialize`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({});
    await request(app)
      .patch(`/api/v1/projects/${projectId}/development/workspace`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ gitInitialized: true, envConfigured: true, codeReviewCompleted: true });
    const dbMod = ws.modules.find((m) => m.area === 'database');
    await request(app)
      .patch(`/api/v1/projects/${projectId}/development/modules/${dbMod._id}`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ status: 'completed', gitBranch: 'feat/database-models', commitRef: 'abc1234' });
    const buildRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/validate-build`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({});
    assert.equal(buildRes.status, 200);
    assert.equal(buildRes.body.data.workspace.buildStatus, 'passed');

    // 2. Create 7-column Kanban task (with approveImmediately + gitBranch + backlog column support)
    const createTaskRes = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        sprintId: sprint._id,
        userStoryId: story._id,
        title: 'Create journal SQL model',
        description: 'Add balanced ledger table and repository service.',
        category: 'database',
        recommendedTeamRole: 'Backend Developer',
        estimatedHours: 4,
        priority: 'high',
        executionStatus: 'backlog',
        gitBranch: 'feat/ledger-sql',
        approveImmediately: true,
      });
    assert.equal(createTaskRes.status, 201);
    const createdTask = createTaskRes.body.data.task;

    // Board returns all 7 columns (backlog, todo, in_progress, in_review, testing, done, blocked)
    const boardRes = await request(app)
      .get(`/api/v1/projects/${projectId}/sprints/${sprint._id}/board`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(boardRes.status, 200);
    assert.deepEqual(
      Object.keys(boardRes.body.data.columns),
      ['backlog', 'todo', 'in_progress', 'in_review', 'testing', 'done', 'blocked']
    );
    assert.equal(boardRes.body.data.columns.backlog.length, 1);

    // Move task through workflow -> blocked -> done
    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ targetStatus: 'todo' });
    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ targetStatus: 'in_progress' });
    const blockedRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ targetStatus: 'blocked' });
    assert.equal(blockedRes.status, 200);
    assert.equal(blockedRes.body.data.columns.blocked.length, 1);

    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ targetStatus: 'in_progress' });
    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ targetStatus: 'in_review' });
    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ targetStatus: 'testing' });
    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${createdTask._id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ targetStatus: 'done' });

    // Complete Development Stage
    const devCompleteRes = await request(app)
      .post(`/api/v1/projects/${projectId}/development/complete`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    assert.equal(devCompleteRes.status, 200);
    assert.equal(devCompleteRes.body.data.workspace.developmentCompleted, true);

    // 3. Kanban Project Report API (returns A..H sections & saves historical snapshot)
    const rptSaveRes = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprint._id}/report`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({});
    assert.equal(rptSaveRes.status, 201);
    const report = rptSaveRes.body.data.report;
    assert.equal(report.projectSummary.projectName, 'FinLedger Core');
    assert.equal(report.projectSummary.completedTasks, 1);
    assert.equal(report.developmentSummary.databaseStatus, 'completed');
    assert.equal(report.visualAnalytics.taskStatusDistribution.length, 7);
    assert.equal(rptSaveRes.body.data.historicalReports.length, 1);

    // 4. QA Testing: Run Automated Checks, Create TC, Return Failed Task to Dev, Retest -> QA Complete
    const tcRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/test-cases`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        userStoryId: story._id,
        taskId: createdTask._id,
        sprintId: sprint._id,
        title: 'Verify ledger SQL constraint',
        description: 'Confirm debit equals credit validation.',
        testType: 'database',
        steps: ['Insert balanced journal entry', 'Assert 201'],
        expectedResult: 'Transaction persists cleanly',
      });
    assert.equal(tcRes.status, 201);
    const tcId = tcRes.body.data.testCase._id;

    // Return task back to Development after simulated QA failure
    const returnRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/return-to-development`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        taskId: createdTask._id,
        testCaseId: tcId,
        reason: 'SQL constraint missing zero-amount check',
      });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.body.data.task.executionStatus, 'in_progress');
    const tcRetest = await TestCase.findById(tcId).lean();
    assert.equal(tcRetest.executionStatus, 'retest_required');

    // Pass automated verification & pass retested test case -> complete QA Stage
    const autoRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/run-automated`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ suite: 'workspace_checks' });
    assert.equal(autoRes.status, 200);
    assert.equal(autoRes.body.data.run.passed, true);

    await request(app)
      .post(`/api/v1/projects/${projectId}/testing/test-cases/${tcId}/execute`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ executionStatus: 'passed', actualResult: 'Zero-amount check passed' });

    const qaCompleteRes = await request(app)
      .post(`/api/v1/projects/${projectId}/testing/complete`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({});
    assert.equal(qaCompleteRes.status, 200);
    assert.ok(qaCompleteRes.body.data.qaCompletedAt);
  });
});
