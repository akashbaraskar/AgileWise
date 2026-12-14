process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'agilewise-sprint1-test-secret';

const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const User = require('../models/User');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');

let mongoServer;

async function registerUser(overrides = {}) {
  const payload = {
    name: overrides.name || 'Alice Owner',
    email: overrides.email || 'alice@agilewise.dev',
    password: overrides.password || 'Password123!',
  };
  return request(app).post('/api/v1/auth/register').send(payload);
}

describe('Sprint 1 — Health, Authentication, Projects & RBAC', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      ProjectMember.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('GET /api/v1/health returns healthy status', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database, 'connected');
  });

  test('1. Successful user registration hashes password and returns JWT', async () => {
    const res = await registerUser();
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'alice@agilewise.dev');
    assert.equal(res.body.data.user.passwordHash, undefined);

    const dbUser = await User.findOne({ email: 'alice@agilewise.dev' }).select('+passwordHash');
    assert.notEqual(dbUser.passwordHash, 'Password123!');
    assert.equal(dbUser.passwordHash.startsWith('$2'), true);
  });

  test('2. Duplicate email registration returns 409 Conflict', async () => {
    await registerUser();
    const dup = await registerUser();
    assert.equal(dup.status, 409);
    assert.equal(dup.body.success, false);
    assert.equal(dup.body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  test('3. Invalid registration data returns 400 Validation Error', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.length >= 3);
  });

  test('4. Successful login returns JWT and updates lastLoginAt', async () => {
    await registerUser();
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@agilewise.dev',
      password: 'Password123!',
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.token);
    assert.ok(res.body.data.user.lastLoginAt);
  });

  test('5. Incorrect password returns 401 Unauthorized', async () => {
    await registerUser();
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@agilewise.dev',
      password: 'WrongPassword!',
    });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
  });

  test('6. Unauthorized API access returns 401 without or with invalid JWT', async () => {
    const noAuth = await request(app).get('/api/v1/projects');
    assert.equal(noAuth.status, 401);

    const badAuth = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(badAuth.status, 401);
  });

  test('Profile view, profile update, password change, and logout', async () => {
    const reg = await registerUser();
    const token = reg.body.data.token;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.passwordHash, undefined);

    const updRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Alice Updated' });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.data.user.name, 'Alice Updated');

    const badPwd = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Wrong', newPassword: 'NewPassword123!' });
    assert.equal(badPwd.status, 401);

    const okPwd = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword123!' });
    assert.equal(okPwd.status, 200);

    const relogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@agilewise.dev',
      password: 'NewPassword123!',
    });
    assert.equal(relogin.status, 200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${relogin.body.data.token}`);
    assert.equal(logoutRes.status, 200);
  });

  test('7 & 8. Project creation, duplicate key guard, and project listing isolation', async () => {
    const alice = await registerUser({ email: 'alice@agilewise.dev' });
    const bob = await registerUser({ name: 'Bob User', email: 'bob@agilewise.dev' });

    const createRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${alice.body.data.token}`)
      .send({ name: 'Core Platform', key: 'agw', description: 'Main AgileWise workspace' });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.project.key, 'AGW');
    assert.equal(createRes.body.data.project.myRole, 'project_owner');

    const dupKey = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ name: 'Duplicate Key', key: 'AGW' });
    assert.equal(dupKey.status, 409);

    const aliceList = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${alice.body.data.token}`);
    assert.equal(aliceList.status, 200);
    assert.equal(aliceList.body.data.projects.length, 1);

    const bobList = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${bob.body.data.token}`);
    assert.equal(bobList.status, 200);
    assert.equal(bobList.body.data.projects.length, 0);
  });

  test('9 & 10. Project update and deletion enforce project_owner permissions', async () => {
    const owner = await registerUser({ email: 'owner@agilewise.dev' });
    const dev = await registerUser({ name: 'Dev User', email: 'dev@agilewise.dev' });

    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ name: 'Mobile App', key: 'MOB' });
    const projectId = projRes.body.data.project._id;

    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ email: 'dev@agilewise.dev', role: 'developer' });

    const devUpdate = await request(app)
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${dev.body.data.token}`)
      .send({ name: 'Hacked Name' });
    assert.equal(devUpdate.status, 403);

    const devDelete = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${dev.body.data.token}`);
    assert.equal(devDelete.status, 403);

    const ownerUpdate = await request(app)
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ name: 'Mobile App v2', status: 'on_hold' });
    assert.equal(ownerUpdate.status, 200);
    assert.equal(ownerUpdate.body.data.project.name, 'Mobile App v2');
    assert.equal(ownerUpdate.body.data.project.status, 'on_hold');

    const ownerDelete = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`);
    assert.equal(ownerDelete.status, 200);

    const remainingMembers = await ProjectMember.countDocuments({ projectId });
    assert.equal(remainingMembers, 0);
  });

  test('11. Project membership management, role permissions, and last-owner guard', async () => {
    const owner = await registerUser({ email: 'owner@agilewise.dev' });
    const po = await registerUser({ name: 'Pat PO', email: 'po@agilewise.dev' });

    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ name: 'AI Core', key: 'AIC' });
    const projectId = projRes.body.data.project._id;

    const missingUser = await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ email: 'nobody@agilewise.dev', role: 'stakeholder' });
    assert.equal(missingUser.status, 404);

    const addPo = await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ email: 'po@agilewise.dev', role: 'product_owner' });
    assert.equal(addPo.status, 201);
    const poMemberId = addPo.body.data.member._id;

    const dupMember = await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ email: 'po@agilewise.dev', role: 'developer' });
    assert.equal(dupMember.status, 409);

    const poInvite = await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${po.body.data.token}`)
      .send({ email: 'another@agilewise.dev', role: 'stakeholder' });
    assert.equal(poInvite.status, 403);

    const membersRes = await request(app)
      .get(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.body.data.token}`);
    const ownerMember = membersRes.body.data.members.find((m) => m.role === 'project_owner');

    const demoteLastOwner = await request(app)
      .patch(`/api/v1/projects/${projectId}/members/${ownerMember._id}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ role: 'product_owner' });
    assert.equal(demoteLastOwner.status, 400);
    assert.equal(demoteLastOwner.body.error.code, 'LAST_OWNER_REQUIRED');

    const removeLastOwner = await request(app)
      .delete(`/api/v1/projects/${projectId}/members/${ownerMember._id}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`);
    assert.equal(removeLastOwner.status, 400);

    const updRole = await request(app)
      .patch(`/api/v1/projects/${projectId}/members/${poMemberId}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`)
      .send({ role: 'stakeholder' });
    assert.equal(updRole.status, 200);
    assert.equal(updRole.body.data.member.role, 'stakeholder');

    const delMember = await request(app)
      .delete(`/api/v1/projects/${projectId}/members/${poMemberId}`)
      .set('Authorization', `Bearer ${owner.body.data.token}`);
    assert.equal(delMember.status, 200);
  });

  test('12. Cross-project data access is blocked with 403 Forbidden', async () => {
    const userA = await registerUser({ email: 'usera@agilewise.dev' });
    const userB = await registerUser({ name: 'User B', email: 'userb@agilewise.dev' });

    const projBRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${userB.body.data.token}`)
      .send({ name: 'Secret Project B', key: 'PRJB' });
    const projectBId = projBRes.body.data.project._id;

    const getRes = await request(app)
      .get(`/api/v1/projects/${projectBId}`)
      .set('Authorization', `Bearer ${userA.body.data.token}`);
    assert.equal(getRes.status, 403);

    const membersRes = await request(app)
      .get(`/api/v1/projects/${projectBId}/members`)
      .set('Authorization', `Bearer ${userA.body.data.token}`);
    assert.equal(membersRes.status, 403);

    const patchRes = await request(app)
      .patch(`/api/v1/projects/${projectBId}`)
      .set('Authorization', `Bearer ${userA.body.data.token}`)
      .send({ name: 'Cross Tenant Hack' });
    assert.equal(patchRes.status, 403);
  });
});
