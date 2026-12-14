process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-sprint3-test-secret';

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
const { AiAnalysis } = require('../models/AiAnalysis');
const { setGeminiAdapterForTests } = require('../services/geminiService');

let mongoServer;

const SAMPLE_STAKEHOLDER_INPUT =
  'The customer should be able to create an account using their email. They should receive an OTP for verification. The system should allow users to reset their password if they forget it. The application should load quickly even when many users are accessing it.';

function buildValidGeminiPayload(overrides = {}) {
  return {
    summary:
      'Captures customer account registration with OTP verification, password reset capability, and fast page load performance under concurrent usage.',
    classification: {
      primaryType: 'mixed',
      nfrCategories: ['security', 'performance'],
    },
    suggestedPriority: {
      moscow: 'must',
      rationale: 'Account creation and secure recovery are foundational onboarding flows.',
    },
    requirements: [
      {
        title: 'Email Account Registration with OTP',
        description:
          'Customers shall register using an email address and verify ownership via a one-time passcode.',
        type: 'functional',
        nfrCategory: '',
        priority: 'must',
        sourceText:
          'The customer should be able to create an account using their email. They should receive an OTP for verification.',
        confidence: 0.94,
      },
      {
        title: 'Self-Service Password Reset',
        description:
          'Registered users shall be able to reset their forgotten password through a verified recovery flow.',
        type: 'functional',
        nfrCategory: '',
        priority: 'must',
        sourceText: 'The system should allow users to reset their password if they forget it.',
        confidence: 0.91,
      },
      {
        title: 'Concurrent Load Response Performance',
        description:
          'The application shall maintain fast page load times under concurrent multi-user traffic.',
        type: 'non_functional',
        nfrCategory: 'performance',
        priority: 'should',
        sourceText:
          'The application should load quickly even when many users are accessing it.',
        confidence: 0.78,
      },
    ],
    ambiguities: [
      {
        statement: 'load quickly even when many users are accessing it',
        reason: 'Lacks measurable response time threshold and peak concurrent user target.',
        severity: 'high',
        clarificationQuestion:
          'What is the maximum acceptable page load time (e.g., < 2s) and expected concurrent users?',
      },
    ],
    missingInformation: [
      {
        area: 'Security / OTP Expiry',
        details: 'OTP expiration duration, retry limits, and brute-force lockout rules are not defined.',
      },
    ],
    clarificationQuestions: [
      'How long should the email verification OTP remain valid?',
      'What maximum response time and concurrent user count are expected?',
    ],
    completeness: {
      score: 68,
      explanation:
        'Functional onboarding flows are clear, while performance thresholds and OTP security rules need clarification.',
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

async function setupProjectWithTeam() {
  const owner = await registerUser('Owner User', 'owner@agilewise.dev');
  const po = await registerUser('PO User', 'po@agilewise.dev');
  const dev = await registerUser('Dev User', 'dev@agilewise.dev');
  const stakeholder = await registerUser('Stakeholder User', 'sh@agilewise.dev');

  const projRes = await request(app)
    .post('/api/v1/projects')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ name: 'AI Test Project', key: 'AIT' });

  const projectId = projRes.body.data.project._id;

  await Promise.all([
    request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'po@agilewise.dev', role: 'product_owner' }),
    request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'dev@agilewise.dev', role: 'developer' }),
    request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'sh@agilewise.dev', role: 'stakeholder' }),
  ]);

  return { projectId, owner, po, dev, stakeholder };
}

describe('Sprint 3 — AI Requirement Analysis & Human Review', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    setGeminiAdapterForTests(null);
    delete process.env.AI_RATE_LIMIT_MAX;
    await Promise.all([
      AiAnalysis.deleteMany({}),
      Requirement.deleteMany({}),
      ProjectMember.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  });

  after(async () => {
    setGeminiAdapterForTests(null);
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('Valid unstructured input analysis extracts F/NFR, ambiguities, gaps, questions & stays pending review', async () => {
    const { projectId, po } = await setupProjectWithTeam();
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(buildValidGeminiPayload()),
      modelName: 'gemini-2.5-flash',
      tokenUsage: { promptTokens: 120, outputTokens: 280, totalTokens: 400 },
    }));

    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Customer Onboarding & Performance',
        rawText: SAMPLE_STAKEHOLDER_INPUT,
        sourceType: 'meeting_notes',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const { analysis } = res.body.data;
    assert.equal(analysis.status, 'completed');
    assert.equal(analysis.modelName, 'gemini-2.5-flash');
    assert.equal(analysis.inputText, SAMPLE_STAKEHOLDER_INPUT);
    assert.equal(analysis.parsedOutput.classification.primaryType, 'mixed');
    assert.equal(analysis.parsedOutput.requirements.length, 3);
    assert.equal(
      analysis.parsedOutput.requirements.filter((r) => r.type === 'functional').length,
      2
    );
    assert.equal(
      analysis.parsedOutput.requirements.filter((r) => r.type === 'non_functional').length,
      1
    );
    assert.equal(analysis.parsedOutput.ambiguities.length, 1);
    assert.equal(analysis.parsedOutput.missingInformation.length, 1);
    assert.equal(analysis.parsedOutput.clarificationQuestions.length, 2);
    assert.equal(analysis.parsedOutput.completeness.score, 68);
    assert.ok(analysis.parsedOutput.requirements.every((r) => r.reviewStatus === 'pending'));

    // Ensure AI analysis did NOT auto-create approved Requirements in backlog
    const liveReqCount = await Requirement.countDocuments({ projectId });
    assert.equal(liveReqCount, 0);
  });

  test('Empty and invalid unstructured input rejected with 400 before calling Gemini', async () => {
    const { projectId, po } = await setupProjectWithTeam();
    let called = false;
    setGeminiAdapterForTests(async () => {
      called = true;
      return { text: '{}' };
    });

    const emptyRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ title: 'Empty' });
    assert.equal(emptyRes.status, 400);
    assert.equal(called, false);

    const shortRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ rawText: 'Too short' });
    assert.equal(shortRes.status, 400);
    assert.equal(called, false);

    const oversizedRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ rawText: 'x'.repeat(10005) });
    assert.equal(oversizedRes.status, 400);
    assert.equal(called, false);
  });

  test('Analyze existing Requirement + resolve ambiguity flags (AC-043, AC-046, AC-047, AC-048)', async () => {
    const { projectId, po, stakeholder } = await setupProjectWithTeam();

    const createdReq = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder.token}`)
      .send({
        title: 'Fast Account Signup',
        rawText: SAMPLE_STAKEHOLDER_INPUT,
        sourceType: 'stakeholder_form',
      });
    const reqId = createdReq.body.data.requirement._id;

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(buildValidGeminiPayload()),
      modelName: 'gemini-2.5-flash',
    }));

    const analyzeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);

    assert.equal(analyzeRes.status, 200);
    const updatedReq = analyzeRes.body.data.requirement;
    assert.equal(updatedReq.status, 'clarification_needed');
    assert.equal(updatedReq.requirementType, 'mixed');
    assert.equal(updatedReq.suggestedPriority, 'must');
    assert.equal(updatedReq.completenessScore, 68);
    assert.equal(updatedReq.ambiguityFlags.length, 1);

    const flagId = updatedReq.ambiguityFlags[0]._id;

    // Empty resolutionNote rejected (400)
    const emptyNoteRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/ambiguities/${flagId}/resolve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ resolutionNote: '' });
    assert.equal(emptyNoteRes.status, 400);

    // Valid resolutionNote resolves flag & transitions clarification_needed -> analyzed
    const resolveRes = await request(app)
      .patch(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/ambiguities/${flagId}/resolve`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ resolutionNote: 'Confirmed SLA: < 1.5s at 500 concurrent users.' });

    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.unresolvedHighSeverityCount, 0);
    assert.equal(resolveRes.body.data.requirement.status, 'analyzed');
    assert.equal(resolveRes.body.data.requirement.ambiguityFlags[0].resolved, true);
  });

  test('Malformed JSON, invalid schema enums, out-of-range score, timeout & provider errors recover cleanly', async () => {
    const { projectId, po } = await setupProjectWithTeam();

    const createdReq = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Payment Checkout',
        rawText: 'Users should be able to pay by card quickly and securely.',
      });
    const reqId = createdReq.body.data.requirement._id;

    // 1. Malformed JSON
    setGeminiAdapterForTests(async () => ({ text: 'not valid json {{{' }));
    const malformedRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(malformedRes.status, 502);
    assert.equal(malformedRes.body.error.code, 'AI_INVALID_RESPONSE');

    // Verify requirement reverted from 'analyzing' back to 'submitted'
    const reqAfterFail = await Requirement.findById(reqId);
    assert.equal(reqAfterFail.status, 'submitted');

    // 2. Out-of-range completeness score & invalid classification enum
    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(
        buildValidGeminiPayload({
          classification: { primaryType: 'invalid_enum', nfrCategories: [] },
          completeness: { score: 150, explanation: 'Out of bounds' },
        })
      ),
    }));
    const invalidSchemaRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(invalidSchemaRes.status, 502);

    // 3. Timeout error
    setGeminiAdapterForTests(async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    });
    const timeoutRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(timeoutRes.status, 504);
    assert.equal(timeoutRes.body.error.code, 'AI_TIMEOUT');

    // 4. Provider 429 error
    setGeminiAdapterForTests(async () => {
      const err = new Error('Quota exceeded');
      err.status = 429;
      throw err;
    });
    const quotaRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(quotaRes.status, 429);

    // 5. Provider 404 model not found returns specific AI_MODEL_NOT_FOUND diagnostic
    setGeminiAdapterForTests(async () => {
      const err = new Error(
        JSON.stringify({
          error: {
            code: 404,
            message: 'Model is no longer available to new users.',
            status: 'NOT_FOUND',
          },
        })
      );
      err.status = 404;
      throw err;
    });
    const model404Res = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/analyze`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(model404Res.status, 502);
    assert.equal(model404Res.body.error.code, 'AI_MODEL_NOT_FOUND');
    assert.match(model404Res.body.error.message, /unavailable or not found/i);

    // All 5 failed attempts recorded safely in AiAnalysis audit log
    const runsRes = await request(app)
      .get(`/api/v1/projects/${projectId}/ai/requirements/${reqId}/runs`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(runsRes.status, 200);
    assert.equal(runsRes.body.data.runs.length, 5);
    assert.ok(runsRes.body.data.runs.every((r) => r.status === 'failed'));
  });

  test('Human review and approval workflow: edit, approve, reject, and prevent duplicate approval', async () => {
    const { projectId, po, dev } = await setupProjectWithTeam();

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(buildValidGeminiPayload()),
      modelName: 'gemini-2.5-flash',
    }));

    const analyzeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/analyze`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Customer Signup',
        rawText: SAMPLE_STAKEHOLDER_INPUT,
        sourceType: 'interview',
      });
    const runId = analyzeRes.body.data.analysis._id;

    // Developer cannot approve/reject extracted items (403)
    const devReview = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/runs/${runId}/review`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ items: [{ index: 0, action: 'approve' }] });
    assert.equal(devReview.status, 403);

    // PO edits and approves item 0, rejects item 2, leaves item 1 pending
    const reviewRes1 = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/runs/${runId}/review`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        items: [
          {
            index: 0,
            action: 'approve',
            title: 'Email Signup with 6-Digit OTP',
            priority: 'must',
          },
          {
            index: 2,
            action: 'reject',
          },
        ],
      });

    assert.equal(reviewRes1.status, 200);
    assert.equal(reviewRes1.body.data.createdRequirements.length, 1);
    assert.equal(reviewRes1.body.data.createdRequirements[0].code, 'AIT-REQ-1');
    assert.equal(
      reviewRes1.body.data.createdRequirements[0].title,
      'Email Signup with 6-Digit OTP'
    );
    assert.equal(reviewRes1.body.data.createdRequirements[0].status, 'approved');
    assert.equal(reviewRes1.body.data.analysis.status, 'partially_approved');

    // Re-approving item 0 returns 409 Conflict
    const dupApprove = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/runs/${runId}/review`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ items: [{ index: 0, action: 'approve' }] });
    assert.equal(dupApprove.status, 409);

    // Approving remaining item 1 transitions run to 'approved'
    const reviewRes2 = await request(app)
      .post(`/api/v1/projects/${projectId}/ai/runs/${runId}/review`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ items: [{ index: 1, action: 'approve' }] });
    assert.equal(reviewRes2.status, 200);
    assert.equal(reviewRes2.body.data.analysis.status, 'approved');

    // History list and single run retrieval
    const historyRes = await request(app)
      .get(`/api/v1/projects/${projectId}/ai/runs`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.data.runs.length, 1);

    const singleRunRes = await request(app)
      .get(`/api/v1/projects/${projectId}/ai/runs/${runId}`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(singleRunRes.status, 200);
    assert.equal(singleRunRes.body.data.analysis._id, runId);
  });

  test('Unauthorized access, RBAC boundaries, and cross-project isolation on AI routes', async () => {
    const { projectId: projAId, po: poA, dev: devA, stakeholder: shA } =
      await setupProjectWithTeam();
    const outsider = await registerUser('Outsider', 'outsider@agilewise.dev');

    const projBRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ name: 'Project B', key: 'PRJB' });
    const projBId = projBRes.body.data.project._id;

    setGeminiAdapterForTests(async () => ({
      text: JSON.stringify(buildValidGeminiPayload()),
      modelName: 'gemini-2.5-flash',
    }));

    const runA = await request(app)
      .post(`/api/v1/projects/${projAId}/ai/analyze`)
      .set('Authorization', `Bearer ${poA.token}`)
      .send({ rawText: SAMPLE_STAKEHOLDER_INPUT });
    const runAId = runA.body.data.analysis._id;

    // Unauthenticated blocked (401)
    const unauth = await request(app)
      .post(`/api/v1/projects/${projAId}/ai/analyze`)
      .send({ rawText: SAMPLE_STAKEHOLDER_INPUT });
    assert.equal(unauth.status, 401);

    // Developer & Stakeholder cannot trigger AI analysis (403)
    const devAnalyze = await request(app)
      .post(`/api/v1/projects/${projAId}/ai/analyze`)
      .set('Authorization', `Bearer ${devA.token}`)
      .send({ rawText: SAMPLE_STAKEHOLDER_INPUT });
    assert.equal(devAnalyze.status, 403);

    const shAnalyze = await request(app)
      .post(`/api/v1/projects/${projAId}/ai/analyze`)
      .set('Authorization', `Bearer ${shA.token}`)
      .send({ rawText: SAMPLE_STAKEHOLDER_INPUT });
    assert.equal(shAnalyze.status, 403);

    // Outsider cannot read Project A analysis runs (403)
    const crossRuns = await request(app)
      .get(`/api/v1/projects/${projAId}/ai/runs`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(crossRuns.status, 403);

    // Outsider querying Project A's runId under Project B gets 404
    const crossSpoof = await request(app)
      .get(`/api/v1/projects/${projBId}/ai/runs/${runAId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(crossSpoof.status, 404);
  });
});
