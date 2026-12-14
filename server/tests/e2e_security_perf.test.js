process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-e2e-security-secret';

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
const { TaskActivity } = require('../models/TaskActivity');
const { SprintReview } = require('../models/SprintReview');
const { ProjectAnalysis } = require('../models/ProjectAnalysis');
const { ProjectReport } = require('../models/ProjectReport');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const { setGeminiAdapterForTests } = require('../config/gemini');

let mongoServer;

describe('Phase 11: End-to-End 10-Stage Workflow, Security Hardening & Performance', () => {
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
      TechnologyRecommendation.deleteMany({}),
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
      TaskAllocation.deleteMany({}),
      TaskActivity.deleteMany({}),
      SprintReview.deleteMany({}),
      ProjectAnalysis.deleteMany({}),
      ProjectReport.deleteMany({}),
      AIGenerationLog.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  test('Complete 10-Stage E2E Lifecycle from Name+Description only through Kanban, Sprint Completion, Analytics & Traceability', async () => {
    // 1. Register + Login
    await request(app).post('/api/v1/auth/register').send({
      name: 'Founder Alex',
      email: 'alex@e2e.dev',
      password: 'Password123!',
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@e2e.dev',
      password: 'Password123!',
    });
    assert.equal(loginRes.status, 200);
    const token = loginRes.body.data.token;

    // 2. Create project using ONLY name & description -> AI generates full Project Plan
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        vision: {
          productVisionStatement: 'Automate SaaS onboarding compliance workflows.',
          problemStatement: 'Compliance checklists are manual and error-prone.',
          proposedSolution: 'Guided compliance automation portal with audit trails.',
          productObjectives: ['Automate 90% of vendor onboarding checks'],
          targetUsers: 'Security & Operations Teams',
          userPersonas: [
            { name: 'Ops Lead', role: 'Compliance Admin', goals: 'Verify vendor checklists', painPoints: 'Manual spreadsheets' },
          ],
          businessGoals: ['Zero missed audit trails'],
          expectedOutcomes: 'Faster customer onboarding',
          projectScope: 'Auth, Checklist Engine, Audit Logs',
          outOfScopeItems: ['Native iOS app'],
          keyAssumptions: ['Single-tenant workspace first'],
          constraints: ['Node + React + MongoDB stack'],
        },
        team: {
          recommendedTeamSize: 3,
          teamSizeRationale: 'Compact cross-functional full-stack pod.',
          roles: [
            { roleName: 'Backend Engineer', category: 'backend', count: 1, responsibilities: ['API & security'], requiredSkills: ['Node.js', 'MongoDB'] },
            { roleName: 'Frontend Engineer', category: 'frontend', count: 1, responsibilities: ['Dashboard UI'], requiredSkills: ['React', 'Tailwind'] },
            { roleName: 'QA Engineer', category: 'qa', count: 1, responsibilities: ['Verification'], requiredSkills: ['Vitest', 'API Testing'] },
          ],
        },
        technology: {
          stackRationale: 'Unified JavaScript MERN architecture.',
          technologies: [
            { category: 'frontend', technologyName: 'React + Vite', purpose: 'SPA UI', suitabilityReason: 'Fast dev' },
            { category: 'backend', technologyName: 'Express.js', purpose: 'REST API', suitabilityReason: 'Middleware ecosystem' },
            { category: 'database', technologyName: 'MongoDB Atlas', purpose: 'Document Store', suitabilityReason: 'Flexible schemas' },
          ],
        },
        architecture: {
          architectureStyle: 'Modular Layered REST + React SPA',
          majorModules: [{ name: 'Compliance API', responsibility: 'RBAC, checklists, and audit logs' }],
          systemComponents: [{ name: 'SPA Console', description: 'React SPA dashboard' }],
          dataFlowOverview: 'Client SPA sends authenticated JSON requests to Express REST API backed by MongoDB.',
          externalIntegrations: ['Google Gemini API'],
          securityConsiderations: ['JWT auth with project RBAC', 'Zod validation and Helmet headers'],
          scalabilityConsiderations: ['Compound MongoDB indexes', 'Stateless REST handlers'],
        },
        timeline: {
          estimatedDuration: '4 weeks',
          assumptions: ['Assumes 3-person full-stack pod'],
          milestones: [{ name: 'M1 MVP', targetWeek: 'Week 4', deliverables: 'Core compliance checklist workflow' }],
          phases: [{ phaseName: 'MVP Sprint', duration: 'Weeks 1-4', focus: 'Auth, checklist engine & QA' }],
          technicalRisks: [{ risk: 'Validation edge cases', severity: 'medium', mitigation: 'Strict Zod validation' }],
          dependencies: ['MongoDB Atlas connectivity'],
        },
      }),
    }));

    const createRes = await request(app)
      .post('/api/v1/projects/generate-plan')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'AuditFlow AI',
        description: 'Automated vendor onboarding compliance checklist and audit portal.',
      });
    assert.equal(createRes.status, 201);
    const projectId = createRes.body.data.project._id;

    // 3. Approve Project Plan
    const approvePlan = await request(app)
      .post(`/api/v1/projects/${projectId}/plan/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    assert.equal(approvePlan.status, 200);

    // 4. Suggest + Approve Requirements
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        requirements: [
          {
            title: 'Vendor Checklist Submission',
            description: 'Users must submit and track compliance checklist items with timestamps.',
            requirementType: 'functional',
            priority: 'must',
            businessValue: 'Enables traceable compliance submissions',
            rationale: 'Core compliance requirement',
            relatedObjective: 'Automate 90% of vendor onboarding checks',
          },
          {
            title: 'Audit Trail Verification',
            description: 'Compliance administrators can verify audit timestamps.',
            requirementType: 'non_functional',
            priority: 'should',
            businessValue: 'Ensures immutability',
            rationale: 'Supports enterprise audits',
            relatedObjective: 'Automate 90% of vendor onboarding checks',
          },
          {
            title: 'Role-Based Access Check',
            description: 'Restrict approval actions to authorized project roles.',
            requirementType: 'technical',
            priority: 'must',
            businessValue: 'Prevents unauthorized modifications',
            rationale: 'Security enforcement',
            relatedObjective: 'Automate 90% of vendor onboarding checks',
          },
        ],
      }),
    }));
    const reqGen = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/suggest`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(reqGen.status, 200);
    const reqIds = reqGen.body.data.requirements.map((r) => r._id);
    const reqId = reqIds[0];

    await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/approve-bulk`)
      .set('Authorization', `Bearer ${token}`)
      .send({ requirementIds: reqIds, action: 'approve' })
      .expect(200);

    // 5. Generate + Approve Epics
    const reqCode = reqGen.body.data.requirements[0].code;
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        epics: [
          {
            title: 'Checklist Compliance Core',
            description: 'Core submission and review workflow.',
            businessValue: 'Enforces auditable vendor checks.',
            suggestedPriority: 'must',
            relatedRequirementCodes: [reqCode],
          },
        ],
      }),
    }));
    const epicGen = await request(app)
      .post(`/api/v1/projects/${projectId}/epics/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(epicGen.status, 200);
    const epicDoc = epicGen.body.data.epics[0];
    const epicCode = epicDoc.code;

    await request(app)
      .post(`/api/v1/projects/${projectId}/epics/${epicDoc._id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' })
      .expect(200);

    // 6. Generate + Approve User Stories
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        stories: [
          {
            epicCode,
            title: 'Submit Onboarding Checklist',
            userRole: 'Ops Lead',
            goal: 'submit vendor onboarding checklists',
            businessBenefit: 'compliance audits have complete proof',
            suggestedPriority: 'must',
            estimatedStoryPoints: 5,
            relatedRequirementCodes: [reqCode],
          },
        ],
      }),
    }));
    const storyGen = await request(app)
      .post(`/api/v1/projects/${projectId}/stories/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(storyGen.status, 200);
    const storyDoc = storyGen.body.data.stories[0];

    await request(app)
      .post(`/api/v1/projects/${projectId}/stories/${storyDoc._id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' })
      .expect(200);

    // 7. Generate + Approve Acceptance Criteria
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        criteriaByStory: [
          {
            userStoryCode: storyDoc.code,
            criteria: [
              {
                title: 'Checklist persisted with audit timestamp',
                given: 'an authenticated ops lead',
                when: 'the checklist form is submitted',
                then: 'all items save with UTC timestamp',
              },
            ],
          },
        ],
      }),
    }));
    const acGen = await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(acGen.status, 200);
    const acId = acGen.body.data.criteria[0]._id;

    await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/${acId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' })
      .expect(200);

    // 8. Generate + Approve Product Backlog
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        mvpScopeSummary: {
          mvpObjectives: ['Launch audit checklist workflow'],
          essentialFeatures: [storyDoc.title],
          optionalFeatures: [],
          deferredFeatures: [],
          majorMvpRisks: ['Strict regulatory validation'],
        },
        items: [
          {
            userStoryCode: storyDoc.code,
            priority: 'must',
            priorityRationale: 'Core MVP requirement.',
            businessValueScore: 95,
            estimatedStoryPoints: 5,
            complexityLevel: 'medium',
            estimationRationale: 'Standard form + persistence.',
            technicalRisks: [],
            estimationAssumptions: ['Existing auth used'],
            needsDecomposition: false,
            implementationOrder: 1,
            mvpClassification: 'mvp',
            mvpRationale: 'Essential for onboarding MVP.',
            recommendedTeamRole: 'Backend Engineer',
            dependencies: [],
          },
        ],
      }),
    }));
    const blGen = await request(app)
      .post(`/api/v1/projects/${projectId}/backlog/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(blGen.status, 200);

    await request(app)
      .post(`/api/v1/projects/${projectId}/backlog/approve-bulk`)
      .set('Authorization', `Bearer ${token}`)
      .send({ scope: 'all_eligible', action: 'approve' })
      .expect(200);
    await request(app)
      .post(`/api/v1/projects/${projectId}/backlog/mvp-review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reviewed: true })
      .expect(200);
    await request(app)
      .post(`/api/v1/projects/${projectId}/backlog/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(200);

    // 9. Generate Sprint Plan + Tasks + Allocations + Approve + Start Sprint
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        configuration: {
          totalSprints: 1,
          sprintDurationWeeks: 2,
          estimatedProjectDuration: '2 weeks',
          suggestedSprintCapacityPoints: 10,
          developmentSequence: ['Submit Onboarding Checklist'],
          testingStrategy: 'Automated unit & QA verification.',
          releaseMilestones: [{ name: 'MVP Release', targetSprintNumber: 1, deliverables: 'Checklist module' }],
          majorRisks: [{ risk: 'Validation edge cases', severity: 'low', mitigation: 'Schema guards' }],
          planningAssumptions: ['2-week default sprint'],
          configurationRationale: 'Single 5-point MVP story fits within Sprint 1.',
        },
        teamCapacity: {
          workingDaysPerSprint: 10,
          workingHoursPerDay: 6,
          ceremonyAndBufferPercent: 20,
          velocityAssumptionBasis: 'Provisional 10-point capacity.',
          assumedStoryPointsPerSprint: 10,
          roleCapacities: [
            { roleName: 'Backend Engineer', category: 'backend', headcount: 1, allocationPercent: 100, assumptions: 'Full sprint' },
          ],
        },
        sprints: [
          {
            sprintNumber: 1,
            name: 'Sprint 1: Compliance MVP',
            goal: 'Deliver vendor checklist workflow',
            durationWeeks: 2,
            relativeWindow: 'Weeks 1-2',
            estimatedCapacityPoints: 10,
            expectedDeliverables: ['Checklist API & UI'],
            milestones: ['QA verified'],
            dependencies: [],
            risks: [],
            planningRationale: 'Core MVP foundation.',
            assignedStories: [{ userStoryCode: storyDoc.code, assignmentRationale: 'Highest MoSCoW priority' }],
          },
        ],
      }),
    }));
    const spGen = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/generate-plan`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(spGen.status, 200);
    const sprintId = spGen.body.data.sprints[0]._id;

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        tasksByStory: [
          {
            userStoryCode: storyDoc.code,
            tasks: [
              {
                title: 'Build checklist submission endpoint',
                description: 'Persist checklist items with audit timestamp.',
                category: 'backend',
                requiredSkills: ['Express', 'Mongoose'],
                recommendedTeamRole: 'Backend Engineer',
                estimatedHours: 6,
                priority: 'high',
                dependsOnTitles: [],
                expectedDeliverables: ['POST endpoint'],
                definitionOfDone: ['Unit tested'],
              },
            ],
          },
        ],
      }),
    }));
    const taskGen = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/generate-tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(taskGen.status, 200);
    const taskId = taskGen.body.data.tasks[0]._id;

    await request(app)
      .post(`/api/v1/projects/${projectId}/tasks/approve-bulk`)
      .set('Authorization', `Bearer ${token}`)
      .send({ taskIds: [taskId], action: 'approve' })
      .expect(200);
    await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/approve-plan`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    const startRes = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({ acknowledgeCapacityWarnings: true });
    assert.equal(startRes.status, 200);

    // 10. Kanban Board execution -> Move task across all stages -> Verify AC -> Complete Sprint -> Sprint Review
    for (const status of ['in_progress', 'in_review', 'testing', 'done']) {
      const mv = await request(app)
        .patch(`/api/v1/projects/${projectId}/tasks/${taskId}/move`)
        .set('Authorization', `Bearer ${token}`)
        .send({ targetStatus: status });
      assert.equal(mv.status, 200);
    }

    const verifyAc = await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/${acId}/verify`)
      .set('Authorization', `Bearer ${token}`)
      .send({ verificationStatus: 'passed', testingNotes: 'E2E verified', taskId });
    assert.equal(verifyAc.status, 200);
    assert.equal(verifyAc.body.data.storyExecutionStatus, 'completed');

    const compSprint = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ incompleteTaskAction: 'keep_in_sprint' });
    assert.equal(compSprint.status, 200);

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify({
        goalAssessment: 'achieved',
        summary: 'All Sprint 1 compliance goals completed cleanly.',
        achievements: ['Checklist endpoint verified'],
        incompleteWorkSummary: [],
        carryoverRecommendations: [],
        retrospectiveInsights: { wentWell: ['Clean E2E execution'], needsImprovement: [], actionItems: [] },
      }),
    }));
    await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    // 11. Dashboard & Analytics + AI Project Analysis + Report + Full Traceability + Benchmark Timing
    const t0 = performance.now();
    const dashRes = await request(app)
      .get(`/api/v1/projects/${projectId}/analytics/overview`)
      .set('Authorization', `Bearer ${token}`);
    const dashLatencyMs = performance.now() - t0;
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.summary.overallExecutionProgress, 100);
    assert.equal(dashRes.body.data.velocity.averageVelocity, 5);
    assert.ok(dashLatencyMs < 1500, `Expected dashboard overview <1500ms, got ${dashLatencyMs}`);

    const repRes = await request(app)
      .post(`/api/v1/projects/${projectId}/analytics/reports`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reportType: 'project_status' });
    assert.equal(repRes.status, 201);

    const traceRes = await request(app)
      .get(`/api/v1/projects/${projectId}/workflow/traceability`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(traceRes.status, 200);
    assert.equal(traceRes.body.data.traceability.summary.workflowCompleted, true);
    assert.equal(traceRes.body.data.traceability.requirementTraceability[0]._id, reqId);
  });

  test('Enforces security headers, strict validation on Kanban/Analytics, and NoSQL operator stripping', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Sec User',
      email: 'sec@e2e.dev',
      password: 'Password123!',
    });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'sec@e2e.dev',
      password: 'Password123!',
    });
    const token = login.body.data.token;

    // Helmet & Rate Limit headers present
    const health = await request(app).get('/api/v1/health');
    assert.equal(health.status, 200);
    assert.ok(health.headers['x-content-type-options']);
    assert.ok(health.headers['ratelimit-limit']);

    const proj = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'SecProj', description: 'Security boundary checks' });
    const pid = proj.body.data.project._id;

    // Invalid MongoDB ObjectId on Phase 10 / 9 routes now properly caught with 400 VALIDATION_ERROR
    const badBoard = await request(app)
      .get(`/api/v1/projects/${pid}/sprints/not-an-id/board`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(badBoard.status, 400);
    assert.equal(badBoard.body.error.code, 'VALIDATION_ERROR');

    // NoSQL $-operator injection attempt on risk creation stripped & safely rejected
    const nosqlRisk = await request(app)
      .post(`/api/v1/projects/${pid}/analytics/risks`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Inject Risk',
        description: 'Testing operator sanitization.',
        category: 'security',
        potentialImpact: 'High impact risk',
        $where: 'sleep(1000)',
        'nested.dot': 'bad',
      });
    assert.equal(nosqlRisk.status, 201);
    assert.equal(nosqlRisk.body.data.risk.$where, undefined);
  });
});
