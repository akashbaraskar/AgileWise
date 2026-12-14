process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-workflow-test-secret';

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

function buildMockPlanPayload(overrides = {}) {
  return {
    vision: {
      productVisionStatement:
        'For regional logistics teams struggling with manual dispatch, SmartFleet optimizes live routing and vehicle maintenance.',
      problemStatement:
        'Dispatchers rely on spreadsheets and phone calls, causing missed deliveries and unplanned vehicle breakdowns.',
      proposedSolution:
        'Provide real-time GPS route optimization, driver mobile updates, and predictive maintenance alerts.',
      productObjectives: [
        'Reduce late deliveries by 30% in 6 months',
        'Digitize 100% of daily route assignments',
      ],
      targetUsers: 'Fleet Dispatchers, Delivery Drivers, Maintenance Supervisors',
      userPersonas: [
        {
          name: 'Maya Lin',
          role: 'Lead Dispatcher',
          goals: 'Assign and monitor routes in real time',
          painPoints: 'Manual spreadsheet routing',
        },
      ],
      businessGoals: [
        'Lower fuel and maintenance costs by 18%',
        'Increase on-time delivery SLA above 96%',
      ],
      expectedOutcomes: 'Centralized dispatch portal and automated maintenance alerts.',
      projectScope: 'Route planning, live fleet tracking, driver mobile check-ins, and maintenance alerts.',
      outOfScopeItems: ['Autonomous vehicle hardware integration'],
      keyAssumptions: ['Vehicles have GPS telemetry or driver smartphones with GPS enabled.'],
      constraints: ['Must handle intermittent cellular connectivity for drivers.'],
    },
    team: {
      recommendedTeamSize: 5,
      teamSizeRationale:
        'A focused 5-person cross-functional team balances mobile/web delivery speed with QA and DevOps reliability without overhead.',
      roles: [
        {
          roleName: 'Product Owner / BA',
          category: 'product_owner',
          count: 1,
          responsibilities: ['Prioritize backlog', 'Validate routing SLA requirements'],
          requiredSkills: ['Logistics domain analysis', 'Agile backlog management'],
        },
        {
          roleName: 'Frontend & Mobile Engineer',
          category: 'frontend',
          count: 1,
          responsibilities: ['Build dispatch map dashboard and driver interface'],
          requiredSkills: ['TypeScript', 'React', 'Mapbox'],
        },
        {
          roleName: 'Backend / Geospatial Engineer',
          category: 'backend',
          count: 2,
          responsibilities: ['Build routing engine APIs and telemetry ingestion'],
          requiredSkills: ['Python', 'FastAPI', 'PostgreSQL/PostGIS'],
        },
        {
          roleName: 'QA & DevOps Engineer',
          category: 'qa',
          count: 1,
          responsibilities: ['Automated E2E testing and cloud deployment'],
          requiredSkills: ['Playwright', 'Docker', 'GitHub Actions'],
        },
      ],
    },
    technology: {
      stackRationale:
        'FastAPI + PostgreSQL/PostGIS is selected over generic stacks for native geospatial routing queries and high-throughput telemetry.',
      technologies: [
        {
          category: 'frontend',
          technologyName: 'React + Mapbox GL',
          purpose: 'Interactive dispatch map and route timeline UI',
          suitabilityReason: 'Handles real-time vehicle markers smoothly at 60fps.',
          alternatives: ['Vue + Leaflet'],
        },
        {
          category: 'backend',
          technologyName: 'Python + FastAPI',
          purpose: 'Geospatial routing API and ML maintenance scoring',
          suitabilityReason: 'Native Python ecosystem for route optimization and predictive models.',
          alternatives: ['Go + Gin'],
        },
        {
          category: 'database',
          technologyName: 'PostgreSQL + PostGIS',
          purpose: 'Relational fleet state and spatial route indexing',
          suitabilityReason: 'First-class geospatial queries and ACID transactions.',
          alternatives: ['CockroachDB'],
        },
        {
          category: 'cloud_hosting',
          technologyName: 'AWS ECS + RDS',
          purpose: 'Managed container orchestration and Postgres hosting',
          suitabilityReason: 'Reliable auto-scaling for peak morning dispatch traffic.',
          alternatives: ['Google Cloud Run'],
        },
      ],
    },
    architecture: {
      architectureStyle: 'Modular Event-Driven Services',
      majorModules: [
        { name: 'Dispatch Service', responsibility: 'Manage routes, stops, and driver assignments' },
        { name: 'Telemetry Service', responsibility: 'Ingest GPS coordinates and vehicle diagnostics' },
      ],
      systemComponents: [
        { name: 'Web Dispatch Console', description: 'SPA used by fleet dispatchers' },
        { name: 'Routing API', description: 'REST + WebSocket backend service' },
      ],
      dataFlowOverview:
        'Driver apps stream GPS pings to Telemetry Service, which updates PostGIS and pushes live updates to Dispatch Console.',
      externalIntegrations: ['Mapbox Routing API', 'Twilio SMS Alerts'],
      securityConsiderations: ['JWT auth with role-based dispatch controls', 'TLS 1.3 telemetry encryption'],
      scalabilityConsiderations: ['Partition telemetry tables by date', 'Redis pub/sub for live map updates'],
    },
    timeline: {
      estimatedDuration: '12 weeks (6 two-week sprints)',
      assumptions: ['Assumes 5 full-time team members and Mapbox API availability.'],
      milestones: [
        { name: 'M1: Core Dispatch & Auth', targetWeek: 'Week 4', deliverables: 'Auth, fleet registry, route CRUD' },
        { name: 'M2: Live GPS & Alerts', targetWeek: 'Week 9', deliverables: 'Telemetry ingestion and maintenance alerts' },
      ],
      phases: [
        { phaseName: 'Phase 1: Foundation', duration: 'Weeks 1–4', focus: 'Database schema, auth, fleet CRUD' },
        { phaseName: 'Phase 2: Routing & Telemetry', duration: 'Weeks 5–9', focus: 'PostGIS routing and live tracking' },
        { phaseName: 'Phase 3: Hardening & Launch', duration: 'Weeks 10–12', focus: 'Load testing and pilot rollout' },
      ],
      technicalRisks: [
        {
          risk: 'Spotty mobile connectivity in rural delivery zones',
          severity: 'high',
          mitigation: 'Queue GPS pings offline on device and batch-sync when reconnected.',
        },
      ],
      dependencies: ['Mapbox commercial API key', 'Vehicle OBD-II GPS hardware'],
    },
    ...overrides,
  };
}

async function registerUser(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return res.body.data;
}

describe('AI-Powered Project Planning & 6-Stage Requirement Engineering Workflow', () => {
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

  test('Full E2E Flow: Simple Create -> AI Plan (Vision/Team/Tech) -> Edit & Approve -> AI Reqs -> Approve -> Epics -> Stories -> AC -> Traceability', async () => {
    const owner = await registerUser('Owner', 'owner@aiplan.dev');
    const po = await registerUser('Product Owner', 'po@aiplan.dev');
    const dev = await registerUser('Developer', 'dev@aiplan.dev');
    const outsider = await registerUser('Outsider', 'outsider@aiplan.dev');

    // Step 1 & 2: Create project with ONLY name & description -> AI generates full plan
    setGeminiAdapterForTests(async ({ stage }) => {
      if (stage === 'project_plan_generation') {
        return { modelName: 'gemini-2.5-flash', text: JSON.stringify(buildMockPlanPayload()) };
      }
      if (stage === 'project_plan_section_regeneration') {
        return {
          modelName: 'gemini-2.5-flash',
          text: JSON.stringify({
            businessGoals: ['Updated Goal: Cut idle fleet time by 25%', 'Improve SLA to 98%'],
          }),
        };
      }
      if (stage === 'requirement_suggestion') {
        return {
          modelName: 'gemini-2.5-flash',
          text: JSON.stringify({
            requirements: [
              {
                title: 'Live Fleet Route Map',
                description: 'Dispatchers must view all active vehicles and assigned routes on a live map.',
                requirementType: 'functional',
                priority: 'must',
                businessValue: 'Enables immediate rerouting during delays.',
                rationale: 'Core dispatcher visibility capability.',
                relatedObjective: 'Reduce late deliveries by 30% in 6 months',
                category: 'Functional',
              },
              {
                title: 'Offline Telemetry Buffering',
                description: 'Driver app must buffer GPS coordinates offline when cellular signal drops.',
                requirementType: 'technical',
                priority: 'must',
                businessValue: 'Prevents route history data loss.',
                rationale: 'Addresses rural connectivity constraint.',
                relatedObjective: 'Digitize 100% of daily route assignments',
                category: 'Technical',
              },
              {
                title: 'Irrelevant Legacy Fax Export',
                description: 'Export daily route sheets as fax transmissions.',
                requirementType: 'business',
                priority: 'wont',
                businessValue: 'Low legacy compatibility.',
                rationale: 'Optional legacy workflow.',
                relatedObjective: 'Digitize 100% of daily route assignments',
                category: 'Business Rule',
              },
            ],
          }),
        };
      }
      if (stage === 'epic_generation') {
        return {
          modelName: 'gemini-2.5-flash',
          text: JSON.stringify({
            epics: [
              {
                title: 'Real-Time Dispatch & Telemetry',
                description: 'Provide live route visualization and resilient offline GPS telemetry.',
                businessValue: 'Reduces late deliveries and eliminates telemetry blind spots.',
                relatedRequirementCodes: ['SL-REQ-1', 'SL-REQ-2'],
                suggestedPriority: 'must',
                missingInfoNotes: [],
              },
            ],
            insufficientContextWarnings: [],
          }),
        };
      }
      if (stage === 'user_story_generation') {
        return {
          modelName: 'gemini-2.5-flash',
          text: JSON.stringify({
            stories: [
              {
                epicCode: 'SL-EP-1',
                title: 'View Active Vehicles on Live Map',
                userRole: 'Fleet Dispatcher',
                goal: 'see real-time vehicle positions and route status on a map',
                businessBenefit: 'I can spot delays early and rebalance stops',
                relatedRequirementCodes: ['SL-REQ-1'],
                suggestedPriority: 'must',
                estimatedStoryPoints: 5,
              },
            ],
          }),
        };
      }
      if (stage === 'acceptance_criteria_generation') {
        return {
          modelName: 'gemini-2.5-flash',
          text: JSON.stringify({
            criteriaByStory: [
              {
                userStoryCode: 'SL-US-1',
                criteria: [
                  {
                    title: 'Live marker updates',
                    given: 'an authenticated Fleet Dispatcher on the Dispatch Map view',
                    when: 'an active vehicle sends a GPS telemetry ping',
                    then: 'its map marker updates within 5 seconds with current speed and route status',
                  },
                ],
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected stage: ${stage}`);
    });

    const createPlanRes = await request(app)
      .post('/api/v1/projects/generate-plan')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'SmartFleet Logistics',
        key: 'SL',
        description:
          'A real-time fleet routing and predictive maintenance platform for regional delivery teams.',
      });

    assert.equal(createPlanRes.status, 201);
    const { project, plan, team, technology } = createPlanRes.body.data;
    const projectId = project._id;
    assert.equal(project.name, 'SmartFleet Logistics');
    assert.equal(plan.approvalStatus, 'pending_review');
    assert.equal(team.recommendedTeamSize, 5);
    assert.equal(team.roles.length, 4);
    assert.equal(technology.technologies[1].technologyName, 'Python + FastAPI');

    // Invite PO and Dev
    await Promise.all([
      request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'po@aiplan.dev', role: 'product_owner' }),
      request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'dev@aiplan.dev', role: 'developer' }),
    ]);

    // Gate check: Cannot suggest requirements before Project Plan is approved!
    const blockedSuggest = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/suggest`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedSuggest.status, 400);
    assert.equal(blockedSuggest.body.error.code, 'PLAN_APPROVAL_REQUIRED');

    // Edit Business Goals section -> tracked in editedSections
    const editSecRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/plan/section`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        section: 'business_goals',
        data: {
          businessGoals: ['Cut fuel waste by 20%', 'Achieve 97% on-time SLA'],
        },
      });
    assert.equal(editSecRes.status, 200);
    assert.equal(editSecRes.body.data.plan.generationStatus, 'edited');
    assert.ok(editSecRes.body.data.plan.editedSections.includes('business_goals'));

    // Regenerating edited section without confirmOverwrite -> 400 CONFIRMATION_REQUIRED
    const blockedRegen = await request(app)
      .post(`/api/v1/projects/${projectId}/plan/regenerate-section`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ section: 'business_goals', confirmOverwrite: false });
    assert.equal(blockedRegen.status, 400);
    assert.equal(blockedRegen.body.error.code, 'CONFIRMATION_REQUIRED');

    // Approve Project Plan
    const approvePlanRes = await request(app)
      .post(`/api/v1/projects/${projectId}/plan/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' });
    assert.equal(approvePlanRes.status, 200);
    assert.equal(approvePlanRes.body.data.plan.approvalStatus, 'approved');

    // Phase 4: Generate AI Requirement Suggestions (start pending_review)
    const suggestRes = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/suggest`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(suggestRes.status, 200);
    assert.equal(suggestRes.body.data.requirements.length, 3);
    const [r1, r2, r3] = suggestRes.body.data.requirements;
    assert.equal(r1.approvalStatus, 'pending_review');
    assert.equal(r1.generationStatus, 'generated');

    // Cannot generate Epics while 0 requirements are approved
    const blockedEpics = await request(app)
      .post(`/api/v1/projects/${projectId}/epics/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(blockedEpics.status, 400);
    assert.equal(blockedEpics.body.error.code, 'APPROVED_REQUIREMENTS_REQUIRED');

    // Approve r1 & r2, reject r3 (and delete r3)
    const bulkReqApprove = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/approve-bulk`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ requirementIds: [r1._id, r2._id], action: 'approve' });
    assert.equal(bulkReqApprove.status, 200);

    const rejectR3 = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements/${r3._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'reject' });
    assert.equal(rejectR3.status, 200);
    assert.equal(rejectR3.body.data.requirement.approvalStatus, 'rejected');

    // Phase 5: Generate & Approve Epics
    const genEpics = await request(app)
      .post(`/api/v1/projects/${projectId}/epics/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genEpics.status, 200);
    const epic1 = genEpics.body.data.epics[0];
    assert.equal(epic1.relatedRequirementIds.length, 2);

    await request(app)
      .post(`/api/v1/projects/${projectId}/epics/${epic1._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' })
      .expect(200);

    // Phase 6: Generate & Approve User Stories
    const genStories = await request(app)
      .post(`/api/v1/projects/${projectId}/stories/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genStories.status, 200);
    const story1 = genStories.body.data.stories[0];
    assert.match(story1.description, /^As a Fleet Dispatcher, I want to /);

    await request(app)
      .post(`/api/v1/projects/${projectId}/stories/${story1._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' })
      .expect(200);

    // Phase 7: Generate & Approve Acceptance Criteria
    const genAc = await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/generate`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({});
    assert.equal(genAc.status, 200);
    const ac1 = genAc.body.data.criteria[0];
    assert.match(ac1.statement, /^GIVEN .*WHEN .*THEN /s);

    await request(app)
      .post(`/api/v1/projects/${projectId}/acceptance-criteria/${ac1._id}/approve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ action: 'approve' })
      .expect(200);

    // Phase 8: Verify Overview & Traceability + Authorization
    const traceRes = await request(app)
      .get(`/api/v1/projects/${projectId}/workflow/traceability`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(traceRes.status, 200);
    const { summary, team: traceTeam, technology: traceTech } = traceRes.body.data.traceability;
    assert.equal(summary.planApproved, true);
    assert.equal(summary.teamSize, 5);
    assert.equal(summary.technologyCount, 4);
    assert.equal(summary.approvedRequirements, 2);
    assert.equal(summary.approvedEpics, 1);
    assert.equal(summary.approvedStories, 1);
    assert.equal(summary.approvedAcceptanceCriteria, 1);
    assert.equal(summary.requirementEngineeringCompleted, true);
    assert.equal(summary.backlogCompleted, false);
    assert.equal(summary.workflowCompleted, false);
    assert.equal(traceTeam.roles.length, 4);
    assert.equal(traceTech.technologies.length, 4);

    // Cross-project outsider blocked (403) & developer blocked from approving plan (403)
    await request(app)
      .get(`/api/v1/projects/${projectId}/plan`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .expect(403);

    await request(app)
      .post(`/api/v1/projects/${projectId}/plan/approve`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ action: 'approve' })
      .expect(403);

    // Upstream plan edit flags downstream items needsReview without overwriting approved status
    await request(app)
      .patch(`/api/v1/projects/${projectId}/plan/section`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        section: 'business_goals',
        data: { businessGoals: ['Revised Goal: 99% uptime'] },
      })
      .expect(200);

    const epicsAfter = await request(app)
      .get(`/api/v1/projects/${projectId}/epics`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(epicsAfter.body.data.epics[0].approvalStatus, 'approved');
    assert.equal(epicsAfter.body.data.epics[0].needsReview, true);
  });

  test('Gemini failures and malformed JSON during project plan generation roll back cleanly', async () => {
    const owner = await registerUser('Owner', 'fail@aiplan.dev');

    // Malformed JSON -> 502 AI_INVALID_RESPONSE and no orphan project left in DB
    setGeminiAdapterForTests(async () => ({ text: 'broken json' }));
    const badRes = await request(app)
      .post('/api/v1/projects/generate-plan')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Broken AI Project',
        description: 'Testing malformed JSON recovery during initial AI plan generation.',
      });
    assert.equal(badRes.status, 502);
    assert.equal(badRes.body.error.code, 'AI_INVALID_RESPONSE');
    assert.equal(await Project.countDocuments({}), 0);

    // Provider 429 rate limit -> 429 AI_PROVIDER_RATE_LIMIT
    setGeminiAdapterForTests(async () => {
      const err = new Error('Rate limit hit');
      err.status = 429;
      throw err;
    });
    const rateRes = await request(app)
      .post('/api/v1/projects/generate-plan')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Rate Limited Project',
        description: 'Testing Gemini rate limit error recovery cleanly.',
      });
    assert.equal(rateRes.status, 429);
    assert.equal(rateRes.body.error.code, 'AI_PROVIDER_RATE_LIMIT');
    assert.equal(await Project.countDocuments({}), 0);
  });

  test('Invalid input on /projects/generate-plan rejected with 400 before calling Gemini', async () => {
    const owner = await registerUser('Owner', 'val@aiplan.dev');
    let called = false;
    setGeminiAdapterForTests(async () => {
      called = true;
      return { text: '{}' };
    });

    const res = await request(app)
      .post('/api/v1/projects/generate-plan')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'AB', description: 'short' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.equal(called, false);
  });

  test('Add Input refinement for Epics and User Stories preserves IDs, relationships, approved artifacts, and avoids duplicates', async () => {
    const owner = await registerUser('Owner', 'refine@aiplan.dev');
    const project = await Project.create({
      name: 'RefineFlow',
      key: 'RF',
      description: 'Project for testing iterative Epic and User Story refinement with additional input.',
      ownerId: owner.user._id,
      counters: { requirement: 2, epic: 2, story: 2, acceptanceCriteria: 1 },
    });
    await ProjectMember.create({
      projectId: project._id,
      userId: owner.user._id,
      role: 'project_owner',
      invitedBy: owner.user._id,
    });
    await ProjectPlan.create({
      projectId: project._id,
      approvalStatus: 'approved',
      createdBy: owner.user._id,
      approvedBy: owner.user._id,
    });

    const [req1, req2] = await Requirement.insertMany([
      {
        projectId: project._id,
        code: 'RF-REQ-1',
        title: 'User Authentication',
        rawText: 'Users must sign in securely using email and password.',
        requirementType: 'functional',
        suggestedPriority: 'must',
        approvalStatus: 'approved',
        status: 'approved',
        submittedBy: owner.user._id,
      },
      {
        projectId: project._id,
        code: 'RF-REQ-2',
        title: 'Billing Reports',
        rawText: 'Admins can view monthly billing summaries.',
        requirementType: 'functional',
        suggestedPriority: 'should',
        approvalStatus: 'approved',
        status: 'approved',
        submittedBy: owner.user._id,
      },
    ]);

    const approvedEpic = await Epic.create({
      projectId: project._id,
      code: 'RF-EP-1',
      title: 'Identity & Access',
      description: 'Core user registration and authentication workflows.',
      businessValue: 'Protects customer accounts.',
      relatedRequirementIds: [req1._id],
      suggestedPriority: 'must',
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });

    const pendingEpic = await Epic.create({
      projectId: project._id,
      code: 'RF-EP-2',
      title: 'Billing Analytics',
      description: 'Basic monthly billing summary view for admins.',
      businessValue: 'Tracks monthly revenue.',
      relatedRequirementIds: [req2._id],
      suggestedPriority: 'should',
      approvalStatus: 'pending_review',
      createdBy: owner.user._id,
    });

    // Empty additionalInput rejected with 400 before calling Gemini
    let aiCalled = false;
    setGeminiAdapterForTests(async () => {
      aiCalled = true;
      return { text: '{}' };
    });
    const invalidEpicInput = await request(app)
      .post(`/api/v1/projects/${project._id}/epics/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ additionalInput: '  ' });
    assert.equal(invalidEpicInput.status, 400);
    assert.equal(invalidEpicInput.body.error.code, 'VALIDATION_ERROR');
    assert.equal(aiCalled, false);

    // Valid additionalInput for Epics:
    // - action=update for approved RF-EP-1 -> returned in proposedUpdates (NOT overwritten!)
    // - action=update for pending RF-EP-2 -> refined in place preserving _id & code
    // - action=create duplicate title "Identity & Access" -> skipped
    // - action=create new epic "Compliance Audit Logs" -> created
    let capturedEpicPrompt = '';
    setGeminiAdapterForTests(async ({ stage, prompt }) => {
      assert.equal(stage, 'epic_generation');
      capturedEpicPrompt = prompt;
      return {
        modelName: 'gemini-2.5-flash',
        text: JSON.stringify({
          epics: [
            {
              action: 'update',
              targetEpicCode: 'RF-EP-1',
              title: 'Identity, MFA & Access',
              description: 'Core authentication plus TOTP multi-factor authentication.',
              businessValue: 'Meets enterprise security standards.',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'must',
              missingInfoNotes: [],
            },
            {
              action: 'update',
              targetEpicCode: 'RF-EP-2',
              title: 'Billing Analytics & CSV Export',
              description: 'Monthly billing summaries with downloadable CSV audit exports.',
              businessValue: 'Eliminates manual finance reconciliation.',
              relatedRequirementCodes: ['RF-REQ-2'],
              suggestedPriority: 'must',
              missingInfoNotes: [],
            },
            {
              action: 'create',
              targetEpicCode: null,
              title: 'Identity & Access',
              description: 'Duplicate epic that should be skipped automatically.',
              businessValue: 'Duplicate value.',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'should',
              missingInfoNotes: [],
            },
            {
              action: 'create',
              targetEpicCode: null,
              title: 'Compliance Audit Logs',
              description: 'Immutable audit trail for admin and security events.',
              businessValue: 'Enables SOC2 compliance.',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'should',
              missingInfoNotes: [],
            },
          ],
          insufficientContextWarnings: [],
        }),
      };
    });

    const refineEpicsRes = await request(app)
      .post(`/api/v1/projects/${project._id}/epics/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ additionalInput: 'Add MFA to auth, CSV export to billing, and SOC2 audit logs.' });

    assert.equal(refineEpicsRes.status, 200);
    assert.match(capturedEpicPrompt, /<existing_epics>/);
    assert.match(capturedEpicPrompt, /RF-EP-1/);
    assert.match(capturedEpicPrompt, /<additional_user_input>/);
    assert.equal(refineEpicsRes.body.data.createdEpics.length, 1);
    assert.equal(refineEpicsRes.body.data.createdEpics[0].title, 'Compliance Audit Logs');
    assert.equal(refineEpicsRes.body.data.updatedEpics.length, 1);
    assert.equal(refineEpicsRes.body.data.updatedEpics[0]._id, String(pendingEpic._id));
    assert.equal(refineEpicsRes.body.data.updatedEpics[0].code, 'RF-EP-2');
    assert.equal(refineEpicsRes.body.data.updatedEpics[0].title, 'Billing Analytics & CSV Export');
    assert.equal(refineEpicsRes.body.data.proposedUpdates.length, 1);
    assert.equal(refineEpicsRes.body.data.proposedUpdates[0].code, 'RF-EP-1');
    assert.equal(refineEpicsRes.body.data.skippedDuplicatesCount, 1);

    // Approved RF-EP-1 was NOT overwritten without confirmation
    const approvedEpicAfter = await Epic.findById(approvedEpic._id).lean();
    assert.equal(approvedEpicAfter.title, 'Identity & Access');

    // Seed User Stories + Acceptance Criteria to test Task 3 (User Story Add Input)
    const approvedStory = await UserStory.create({
      projectId: project._id,
      epicId: approvedEpic._id,
      relatedRequirementIds: [req1._id],
      code: 'RF-US-1',
      title: 'Email & Password Login',
      userRole: 'User',
      goal: 'sign in with email and password',
      businessBenefit: 'I can access my workspace',
      description: 'As a User, I want to sign in with email and password, so that I can access my workspace.',
      suggestedPriority: 'must',
      estimatedStoryPoints: 3,
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });

    const pendingStory = await UserStory.create({
      projectId: project._id,
      epicId: approvedEpic._id,
      relatedRequirementIds: [req1._id],
      code: 'RF-US-2',
      title: 'Password Reset Flow',
      userRole: 'User',
      goal: 'reset my forgotten password via email',
      businessBenefit: 'I can recover my account',
      description: 'As a User, I want to reset my forgotten password via email, so that I can recover my account.',
      suggestedPriority: 'should',
      estimatedStoryPoints: 3,
      approvalStatus: 'pending_review',
      createdBy: owner.user._id,
    });

    const ac1 = await AcceptanceCriteria.create({
      projectId: project._id,
      userStoryId: approvedStory._id,
      epicId: approvedEpic._id,
      relatedRequirementIds: [req1._id],
      code: 'RF-AC-1',
      title: 'Valid credentials succeed',
      given: 'a registered user',
      when: 'valid credentials are submitted',
      then: 'a session token is returned',
      statement: 'GIVEN a registered user\nWHEN valid credentials are submitted\nTHEN a session token is returned',
      approvalStatus: 'approved',
      createdBy: owner.user._id,
    });

    // Empty additionalInput on stories rejected with 400
    const invalidStoryInput = await request(app)
      .post(`/api/v1/projects/${project._id}/stories/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ additionalInput: 'x' });
    assert.equal(invalidStoryInput.status, 400);
    assert.equal(invalidStoryInput.body.error.code, 'VALIDATION_ERROR');

    let capturedStoryPrompt = '';
    setGeminiAdapterForTests(async ({ stage, prompt }) => {
      assert.equal(stage, 'user_story_generation');
      capturedStoryPrompt = prompt;
      return {
        modelName: 'gemini-2.5-flash',
        text: JSON.stringify({
          stories: [
            {
              action: 'update',
              targetStoryCode: 'RF-US-1',
              epicCode: 'RF-EP-1',
              title: 'Email, Password & MFA Login',
              userRole: 'User',
              goal: 'sign in with email, password, and MFA code',
              businessBenefit: 'my account is protected against credential theft',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'must',
              estimatedStoryPoints: 5,
            },
            {
              action: 'update',
              targetStoryCode: 'RF-US-2',
              epicCode: 'RF-EP-1',
              title: 'Self-Service Password Reset with Expiry',
              userRole: 'User',
              goal: 'reset my password using a time-limited verification link',
              businessBenefit: 'I can securely recover account access',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'should',
              estimatedStoryPoints: 3,
            },
            {
              action: 'create',
              targetStoryCode: null,
              epicCode: 'RF-EP-1',
              title: 'Email & Password Login',
              userRole: 'User',
              goal: 'sign in with email and password',
              businessBenefit: 'duplicate should be skipped',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'must',
              estimatedStoryPoints: 3,
            },
            {
              action: 'create',
              targetStoryCode: null,
              epicCode: 'RF-EP-1',
              title: 'Active Session Management',
              userRole: 'User',
              goal: 'view and revoke active login sessions across devices',
              businessBenefit: 'I can terminate unauthorized sessions',
              relatedRequirementCodes: ['RF-REQ-1'],
              suggestedPriority: 'should',
              estimatedStoryPoints: 5,
            },
          ],
        }),
      };
    });

    const refineStoriesRes = await request(app)
      .post(`/api/v1/projects/${project._id}/stories/generate`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ additionalInput: 'Require MFA during login and let users revoke active sessions.' });

    assert.equal(refineStoriesRes.status, 200);
    assert.match(capturedStoryPrompt, /<existing_stories>/);
    assert.match(capturedStoryPrompt, /RF-US-1/);
    assert.match(capturedStoryPrompt, /<acceptance_criteria>/);
    assert.match(capturedStoryPrompt, /RF-AC-1/);
    assert.match(capturedStoryPrompt, /<additional_user_input>/);

    assert.equal(refineStoriesRes.body.data.createdStories.length, 1);
    assert.equal(refineStoriesRes.body.data.createdStories[0].title, 'Active Session Management');
    assert.equal(
      String(refineStoriesRes.body.data.createdStories[0].epicId._id),
      String(approvedEpic._id)
    );
    assert.equal(refineStoriesRes.body.data.updatedStories.length, 1);
    assert.equal(refineStoriesRes.body.data.updatedStories[0]._id, String(pendingStory._id));
    assert.equal(refineStoriesRes.body.data.proposedUpdates.length, 1);
    assert.equal(refineStoriesRes.body.data.proposedUpdates[0].code, 'RF-US-1');
    assert.equal(refineStoriesRes.body.data.proposedUpdates[0].hasAcceptanceCriteria, true);
    assert.equal(refineStoriesRes.body.data.skippedDuplicatesCount, 1);

    // Approved story & AC remain untouched until user explicitly saves changes
    const approvedStoryBeforeConfirm = await UserStory.findById(approvedStory._id).lean();
    assert.equal(approvedStoryBeforeConfirm.title, 'Email & Password Login');
    const acBeforeConfirm = await AcceptanceCriteria.findById(ac1._id).lean();
    assert.equal(acBeforeConfirm.approvalStatus, 'approved');
    assert.equal(acBeforeConfirm.needsReview, false);

    // User manually confirms/saves the proposed update via PATCH /stories/:storyId
    const proposal = refineStoriesRes.body.data.proposedUpdates[0];
    const applyRes = await request(app)
      .patch(`/api/v1/projects/${project._id}/stories/${proposal.storyId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: proposal.proposed.title,
        userRole: proposal.proposed.userRole,
        goal: proposal.proposed.goal,
        businessBenefit: proposal.proposed.businessBenefit,
        suggestedPriority: proposal.proposed.suggestedPriority,
        estimatedStoryPoints: proposal.proposed.estimatedStoryPoints,
        relatedRequirementIds: proposal.proposed.relatedRequirementIds,
      });
    assert.equal(applyRes.status, 200);
    assert.equal(applyRes.body.data.story._id, String(approvedStory._id));
    assert.equal(String(applyRes.body.data.story.epicId._id), String(approvedEpic._id));

    // Linked Acceptance Criteria remain linked and approved, and are flagged needsReview!
    const acAfterConfirm = await AcceptanceCriteria.findById(ac1._id).lean();
    assert.equal(String(acAfterConfirm.userStoryId), String(approvedStory._id));
    assert.equal(acAfterConfirm.approvalStatus, 'approved');
    assert.equal(acAfterConfirm.needsReview, true);
  });
});
