process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-sprint2-test-secret';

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

let mongoServer;

async function registerUser(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return res.body.data;
}

async function setupProjectWithRoles() {
  const owner = await registerUser('Owner User', 'owner@agilewise.dev');
  const po = await registerUser('PO User', 'po@agilewise.dev');
  const dev = await registerUser('Dev User', 'dev@agilewise.dev');
  const stakeholder1 = await registerUser('Stakeholder One', 'sh1@agilewise.dev');
  const stakeholder2 = await registerUser('Stakeholder Two', 'sh2@agilewise.dev');

  const projRes = await request(app)
    .post('/api/v1/projects')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ name: 'AgileWise Core', key: 'AGW' });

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
      .send({ email: 'sh1@agilewise.dev', role: 'stakeholder' }),
    request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'sh2@agilewise.dev', role: 'stakeholder' }),
  ]);

  return { projectId, owner, po, dev, stakeholder1, stakeholder2 };
}

describe('Sprint 2 — Requirement Management & RBAC', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Promise.all([
      Requirement.deleteMany({}),
      ProjectMember.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('US-007 / US-012: Create requirements with sequential codes and sourceType', async () => {
    const { projectId, stakeholder1, po } = await setupProjectWithRoles();

    const res1 = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'User password reset flow',
        rawText: 'Users should be able to reset forgotten passwords using a secure email link.',
        sourceType: 'meeting_notes',
      });

    assert.equal(res1.status, 201);
    assert.equal(res1.body.data.requirement.code, 'AGW-REQ-1');
    assert.equal(res1.body.data.requirement.status, 'submitted');
    assert.equal(res1.body.data.requirement.sourceType, 'meeting_notes');
    assert.equal(res1.body.data.requirement.submittedBy.email, 'sh1@agilewise.dev');

    const res2 = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Audit log export',
        rawText: 'Administrators need audit logs captured for every security event.',
        sourceType: 'email',
      });

    assert.equal(res2.status, 201);
    assert.equal(res2.body.data.requirement.code, 'AGW-REQ-2');
  });

  test('Zod validation failures on requirement creation and invalid IDs', async () => {
    const { projectId, stakeholder1 } = await setupProjectWithRoles();

    const invalidBody = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'Hi',
        rawText: 'Short',
        sourceType: 'invalid_source',
      });

    assert.equal(invalidBody.status, 400);
    assert.equal(invalidBody.body.error.code, 'VALIDATION_ERROR');
    assert.ok(invalidBody.body.error.details.length >= 3);

    const invalidReqId = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements/not-a-valid-id`)
      .set('Authorization', `Bearer ${stakeholder1.token}`);
    assert.equal(invalidReqId.status, 400);

    const missingReqId = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', `Bearer ${stakeholder1.token}`);
    assert.equal(missingReqId.status, 404);
  });

  test('US-008: Search, multi-filter, and pagination on project requirements', async () => {
    const { projectId, po, stakeholder1 } = await setupProjectWithRoles();

    const r1 = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'SSO Authentication Support',
        rawText: 'Enterprise teams want SAML authentication for single sign-on.',
        sourceType: 'email',
      });

    const r2 = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'API Latency Target',
        rawText: 'Core dashboard API endpoints must respond within 300ms under normal load.',
        sourceType: 'interview',
      });

    await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Kanban Board Filtering',
        rawText: 'Developers want to filter tasks on the Kanban board by assignee.',
        sourceType: 'stakeholder_form',
      });

    // Classify r1 and r2 as PO
    await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${r1.body.data.requirement._id}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ requirementType: 'functional', suggestedPriority: 'must', status: 'approved' });

    await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${r2.body.data.requirement._id}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ requirementType: 'non_functional', suggestedPriority: 'should', status: 'analyzed' });

    // Search by keyword
    const searchRes = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements?search=authentication`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.requirements.length, 1);
    assert.equal(searchRes.body.data.requirements[0].code, 'AGW-REQ-1');

    // Filter by status, type, priority, sourceType
    const filterRes = await request(app)
      .get(
        `/api/v1/projects/${projectId}/requirements?status=analyzed&requirementType=non_functional&suggestedPriority=should&sourceType=interview`
      )
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(filterRes.status, 200);
    assert.equal(filterRes.body.data.requirements.length, 1);
    assert.equal(filterRes.body.data.requirements[0].code, 'AGW-REQ-2');

    // Pagination check
    const page1 = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements?page=1&limit=2`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.requirements.length, 2);
    assert.equal(page1.body.meta.total, 3);
    assert.equal(page1.body.meta.totalPages, 2);

    const page2 = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements?page=2&limit=2`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.requirements.length, 1);
  });

  test('US-009 & US-010: Get single requirement, RBAC edits, and lifecycle status transitions', async () => {
    const { projectId, po, dev, stakeholder1, stakeholder2 } = await setupProjectWithRoles();

    const created = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'Export Backlog CSV',
        rawText: 'Product Owners want to export backlog items into a CSV spreadsheet.',
      });
    const reqId = created.body.data.requirement._id;

    // Fetch single requirement
    const getRes = await request(app)
      .get(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.requirement.title, 'Export Backlog CSV');

    // Author stakeholder can edit title/rawText while status is submitted
    const sh1Edit = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({ title: 'Export Backlog CSV & JSON' });
    assert.equal(sh1Edit.status, 200);
    assert.equal(sh1Edit.body.data.requirement.title, 'Export Backlog CSV & JSON');

    // Non-author stakeholder cannot edit
    const sh2Edit = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${stakeholder2.token}`)
      .send({ title: 'Hijacked Title' });
    assert.equal(sh2Edit.status, 403);

    // Developer cannot edit
    const devEdit = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ title: 'Dev Override' });
    assert.equal(devEdit.status, 403);

    // Stakeholder cannot change lifecycle status
    const sh1Approve = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({ status: 'approved' });
    assert.equal(sh1Approve.status, 403);

    // Invalid status rejected by Zod
    const badStatus = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ status: 'archived_unknown' });
    assert.equal(badStatus.status, 400);

    // Manual transition to 'analyzing' is blocked
    const manualAnalyzing = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ status: 'analyzing' });
    assert.equal(manualAnalyzing.status, 400);

    // PO approves requirement -> reviewedBy set
    const poApprove = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ status: 'approved', requirementType: 'functional', suggestedPriority: 'should' });
    assert.equal(poApprove.status, 200);
    assert.equal(poApprove.body.data.requirement.status, 'approved');
    assert.equal(poApprove.body.data.requirement.reviewedBy.email, 'po@agilewise.dev');

    // Original stakeholder can no longer edit once approved
    const sh1LateEdit = await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${reqId}`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({ title: 'Late Change' });
    assert.equal(sh1LateEdit.status, 403);
  });

  test('US-011: Delete unapproved requirements & conflict/RBAC guards', async () => {
    const { projectId, po, dev, stakeholder1 } = await setupProjectWithRoles();

    const draftRes = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${stakeholder1.token}`)
      .send({
        title: 'Duplicate Draft Requirement',
        rawText: 'This requirement is a duplicate entry that should be removed cleanly.',
      });
    const draftId = draftRes.body.data.requirement._id;

    // Developer & Stakeholder cannot delete
    const devDel = await request(app)
      .delete(`/api/v1/projects/${projectId}/requirements/${draftId}`)
      .set('Authorization', `Bearer ${dev.token}`);
    assert.equal(devDel.status, 403);

    const shDel = await request(app)
      .delete(`/api/v1/projects/${projectId}/requirements/${draftId}`)
      .set('Authorization', `Bearer ${stakeholder1.token}`);
    assert.equal(shDel.status, 403);

    // PO deletes submitted requirement cleanly
    const poDel = await request(app)
      .delete(`/api/v1/projects/${projectId}/requirements/${draftId}`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(poDel.status, 200);

    // Approved requirement cannot be deleted (409 Conflict)
    const approvedReq = await request(app)
      .post(`/api/v1/projects/${projectId}/requirements`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({
        title: 'Approved Core Requirement',
        rawText: 'Core security requirement already approved for backlog breakdown.',
      });
    const approvedId = approvedReq.body.data.requirement._id;

    await request(app)
      .patch(`/api/v1/projects/${projectId}/requirements/${approvedId}`)
      .set('Authorization', `Bearer ${po.token}`)
      .send({ status: 'approved' });

    const conflictDel = await request(app)
      .delete(`/api/v1/projects/${projectId}/requirements/${approvedId}`)
      .set('Authorization', `Bearer ${po.token}`);
    assert.equal(conflictDel.status, 409);
    assert.equal(conflictDel.body.error.code, 'REQUIREMENT_DELETE_CONFLICT');
  });

  test('Unauthorized and cross-project requirement access prevention + cascade delete', async () => {
    const { projectId: projectAId, owner: ownerA, po: poA } = await setupProjectWithRoles();
    const outsider = await registerUser('Outsider User', 'outsider@agilewise.dev');

    const projBRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ name: 'Project B', key: 'PRJB' });
    const projectBId = projBRes.body.data.project._id;

    const reqARes = await request(app)
      .post(`/api/v1/projects/${projectAId}/requirements`)
      .set('Authorization', `Bearer ${poA.token}`)
      .send({
        title: 'Project A Confidential Req',
        rawText: 'Confidential requirement scoped strictly to Project A.',
      });
    const reqAId = reqARes.body.data.requirement._id;

    // Unauthenticated request blocked with 401
    const unauth = await request(app).get(`/api/v1/projects/${projectAId}/requirements`);
    assert.equal(unauth.status, 401);

    // Outsider accessing Project A requirements blocked with 403
    const crossList = await request(app)
      .get(`/api/v1/projects/${projectAId}/requirements`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(crossList.status, 403);

    // Outsider querying Project A's reqId via Project B's URL returns 404 (not found in Project B)
    const crossIdSpoof = await request(app)
      .get(`/api/v1/projects/${projectBId}/requirements/${reqAId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(crossIdSpoof.status, 404);

    // Deleting Project A also removes its requirements
    const delProjA = await request(app)
      .delete(`/api/v1/projects/${projectAId}`)
      .set('Authorization', `Bearer ${ownerA.token}`);
    assert.equal(delProjA.status, 200);
    const leftReqs = await Requirement.countDocuments({ projectId: projectAId });
    assert.equal(leftReqs, 0);
  });
});
