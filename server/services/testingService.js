const { execFile } = require('node:child_process');
const path = require('node:path');
const Project = require('../models/Project');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskActivity } = require('../models/TaskActivity');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { DevelopmentWorkspace } = require('../models/DevelopmentWorkspace');
const { syncUserStoryExecutionStatus } = require('./kanbanService');
const { recalculateSprintMetrics } = require('./sprintService');
const AppError = require('../utils/AppError');

function populateTestCaseQuery(q) {
  return q
    .populate('userStoryId', 'code title executionStatus approvalStatus')
    .populate('acceptanceCriteriaId', 'code title verificationStatus given when then')
    .populate('taskId', 'code title executionStatus assigneeId')
    .populate('sprintId', 'code name sprintNumber')
    .populate('executedBy', 'name email')
    .populate('createdBy', 'name email');
}

function populateBugQuery(q) {
  return q
    .populate('userStoryId', 'code title')
    .populate('testCaseId', 'code title executionStatus')
    .populate('sprintId', 'code name sprintNumber')
    .populate('taskId', 'code title')
    .populate('assigneeId', 'name email')
    .populate('reportedBy', 'name email')
    .populate('resolvedBy', 'name email');
}

async function getTestingOverview(projectId, { sprintId, userStoryId, executionStatus } = {}) {
  const tcFilter = { projectId };
  if (sprintId) tcFilter.sprintId = sprintId;
  if (userStoryId) tcFilter.userStoryId = userStoryId;
  if (executionStatus) tcFilter.executionStatus = executionStatus;

  const bugFilter = { projectId };
  if (sprintId) bugFilter.sprintId = sprintId;
  if (userStoryId) bugFilter.userStoryId = userStoryId;

  const [testCases, bugs, stories, criteria, sprints, tasks, workspace, projectDoc] = await Promise.all([
    populateTestCaseQuery(TestCase.find(tcFilter).sort({ createdAt: -1 })).lean(),
    populateBugQuery(Bug.find(bugFilter).sort({ createdAt: -1 })).lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' }).sort({ createdAt: 1 }).lean(),
    AcceptanceCriteria.find({ projectId, approvalStatus: 'approved' })
      .populate('userStoryId', 'code title')
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId, approvalStatus: 'approved' })
      .populate('assigneeId', 'name email')
      .select('code title userStoryId executionStatus assigneeId')
      .lean(),
    DevelopmentWorkspace.findOne({ projectId }).select('stackSummary buildStatus buildSummary codeReviewCompleted').lean(),
    Project.findById(projectId).select('workflowMeta').lean(),
  ]);

  const totalTests = testCases.length;
  const passedTests = testCases.filter((t) => t.executionStatus === 'passed').length;
  const failedTests = testCases.filter((t) => t.executionStatus === 'failed').length;
  const blockedTests = testCases.filter((t) => t.executionStatus === 'blocked').length;
  const retestTests = testCases.filter((t) => t.executionStatus === 'retest_required').length;
  const pendingTests = testCases.filter((t) => ['pending', 'not_run'].includes(t.executionStatus)).length;

  const openBugs = bugs.filter((b) => !['resolved', 'closed', 'verified'].includes(b.status)).length;
  const resolvedBugs = bugs.filter((b) => ['resolved', 'closed', 'verified'].includes(b.status)).length;
  const openCriticalOrHighBugs = bugs.filter(
    (b) => !['resolved', 'closed', 'verified'].includes(b.status) && ['critical', 'high'].includes(b.severity)
  ).length;

  const coveredStoryIds = new Set(testCases.map((t) => String(t.userStoryId?._id || t.userStoryId)));
  const coveredCriteriaIds = new Set(
    testCases.filter((t) => t.acceptanceCriteriaId).map((t) => String(t.acceptanceCriteriaId?._id || t.acceptanceCriteriaId))
  );

  const storyCoveragePercent =
    stories.length > 0 ? Math.round((coveredStoryIds.size / stories.length) * 100) : 0;
  const criteriaCoveragePercent =
    criteria.length > 0 ? Math.round((coveredCriteriaIds.size / criteria.length) * 100) : 0;

  const severityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const bug of bugs) {
    if (severityCounts[bug.severity] !== undefined) severityCounts[bug.severity] += 1;
  }

  return {
    testCases,
    bugs,
    stories,
    criteria,
    sprints,
    tasks,
    stackSummary: workspace?.stackSummary || null,
    buildStatus: workspace?.buildStatus || 'not_run',
    lastQaRun: projectDoc?.workflowMeta?.lastQaRun || null,
    qaCompletedAt: projectDoc?.workflowMeta?.qaCompletedAt || null,
    summary: {
      totalTests,
      passedTests,
      failedTests,
      blockedTests,
      retestTests,
      pendingTests,
      executedTests: totalTests - pendingTests,
      passRatePercent: totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0,
      storyCoveragePercent,
      criteriaCoveragePercent,
      totalBugs: bugs.length,
      openBugs,
      openCriticalOrHighBugs,
      resolvedBugs,
      severityCounts,
      qaExitReady:
        totalTests > 0 &&
        pendingTests === 0 &&
        failedTests === 0 &&
        retestTests === 0 &&
        openCriticalOrHighBugs === 0 &&
        workspace?.buildStatus !== 'failed',
    },
  };
}

async function createTestCase(projectId, userId, payload) {
  const story = await UserStory.findOne({ _id: payload.userStoryId, projectId }).lean();
  if (!story) throw new AppError('User story not found in project.', 404, 'STORY_NOT_FOUND');

  if (payload.acceptanceCriteriaId) {
    const ac = await AcceptanceCriteria.findOne({ _id: payload.acceptanceCriteriaId, projectId }).lean();
    if (!ac) throw new AppError('Acceptance criterion not found in project.', 404, 'CRITERIA_NOT_FOUND');
  }

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.testCase': 1 },
      $set: { 'workflowMeta.testingUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const doc = await TestCase.create({
    projectId,
    sprintId: payload.sprintId || null,
    userStoryId: payload.userStoryId,
    acceptanceCriteriaId: payload.acceptanceCriteriaId || null,
    taskId: payload.taskId || null,
    code: `${updatedProject.key}-TC-${updatedProject.counters.testCase}`,
    title: payload.title,
    description: payload.description,
    testType: payload.testType || 'functional',
    preconditions: payload.preconditions || '',
    steps: payload.steps || [],
    expectedResult: payload.expectedResult,
    generationStatus: 'manual',
    approvalStatus: 'approved',
    createdBy: userId,
    updatedBy: userId,
  });

  return populateTestCaseQuery(TestCase.findById(doc._id)).lean();
}

async function updateTestCase(projectId, testCaseId, userId, updates) {
  const tc = await TestCase.findOne({ _id: testCaseId, projectId });
  if (!tc) throw new AppError('Test case not found in project.', 404, 'TEST_CASE_NOT_FOUND');

  for (const field of ['title', 'description', 'testType', 'preconditions', 'steps', 'expectedResult', 'approvalStatus']) {
    if (updates[field] !== undefined) tc[field] = updates[field];
  }
  if (tc.generationStatus === 'generated') tc.generationStatus = 'edited';
  tc.updatedBy = userId;
  await tc.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.testingUpdatedAt': new Date() },
  });

  if (tc.userStoryId) {
    await syncUserStoryExecutionStatus(projectId, tc.userStoryId, userId);
  }

  return populateTestCaseQuery(TestCase.findById(tc._id)).lean();
}

async function executeTestCase(projectId, testCaseId, userId, { executionStatus, actualResult = '' }) {
  const tc = await TestCase.findOne({ _id: testCaseId, projectId });
  if (!tc) throw new AppError('Test case not found in project.', 404, 'TEST_CASE_NOT_FOUND');

  if (tc.executedAt) {
    tc.retestCount = (tc.retestCount || 0) + 1;
  }
  tc.executionStatus = executionStatus;
  tc.actualResult = actualResult;
  tc.executedBy = userId;
  tc.executedAt = new Date();
  tc.updatedBy = userId;
  await tc.save();

  // Sync linked Acceptance Criteria verification status cleanly
  if (tc.acceptanceCriteriaId && ['passed', 'failed'].includes(executionStatus)) {
    const siblingTests = await TestCase.find({
      projectId,
      acceptanceCriteriaId: tc.acceptanceCriteriaId,
    }).lean();
    const anyFailed = siblingTests.some((t) => t.executionStatus === 'failed');
    const allPassed = siblingTests.length > 0 && siblingTests.every((t) => t.executionStatus === 'passed');
    const nextVer = anyFailed ? 'failed' : allPassed ? 'passed' : 'pending';
    await AcceptanceCriteria.findByIdAndUpdate(tc.acceptanceCriteriaId, {
      $set: {
        verificationStatus: nextVer,
        verifiedBy: userId,
        verifiedAt: new Date(),
      },
    });
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.testingUpdatedAt': new Date() },
  });

  if (tc.userStoryId) {
    await syncUserStoryExecutionStatus(projectId, tc.userStoryId, userId);
  }

  return populateTestCaseQuery(TestCase.findById(tc._id)).lean();
}

async function deleteTestCase(projectId, testCaseId) {
  const deleted = await TestCase.findOneAndDelete({ _id: testCaseId, projectId });
  if (!deleted) throw new AppError('Test case not found in project.', 404, 'TEST_CASE_NOT_FOUND');
  return { deletedTestCaseId: testCaseId };
}

async function createBug(projectId, userId, payload) {
  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.bug': 1 },
      $set: { 'workflowMeta.testingUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const doc = await Bug.create({
    projectId,
    sprintId: payload.sprintId || null,
    userStoryId: payload.userStoryId || null,
    testCaseId: payload.testCaseId || null,
    taskId: payload.taskId || null,
    code: `${updatedProject.key}-BUG-${updatedProject.counters.bug}`,
    title: payload.title,
    description: payload.description,
    severity: payload.severity || 'medium',
    priority: payload.priority || 'p2',
    status: 'open',
    assigneeId: payload.assigneeId || null,
    reportedBy: userId,
  });

  return populateBugQuery(Bug.findById(doc._id)).lean();
}

async function updateBug(projectId, bugId, userId, updates) {
  const bug = await Bug.findOne({ _id: bugId, projectId });
  if (!bug) throw new AppError('Bug not found in project.', 404, 'BUG_NOT_FOUND');

  for (const field of ['title', 'description', 'severity', 'priority', 'status', 'assigneeId', 'resolutionNotes']) {
    if (updates[field] !== undefined) bug[field] = updates[field];
  }
  if (['resolved', 'closed'].includes(bug.status) && !bug.resolvedAt) {
    bug.resolvedAt = new Date();
    bug.resolvedBy = userId;
  }
  await bug.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.testingUpdatedAt': new Date() },
  });

  if (bug.userStoryId) {
    await syncUserStoryExecutionStatus(projectId, bug.userStoryId, userId);
  }

  return populateBugQuery(Bug.findById(bug._id)).lean();
}

async function deleteBug(projectId, bugId) {
  const deleted = await Bug.findOneAndDelete({ _id: bugId, projectId });
  if (!deleted) throw new AppError('Bug not found in project.', 404, 'BUG_NOT_FOUND');
  return { deletedBugId: bugId };
}

async function returnTaskToDevelopment(projectId, userId, { taskId, testCaseId, bugId, reason }) {
  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) throw new AppError('Development task not found in project.', 404, 'TASK_NOT_FOUND');

  const fromStatus = task.executionStatus;
  task.executionStatus = 'in_progress';
  task.testingStatus = 'failed';
  task.completedAt = null;
  task.lastReturnReason = reason;
  task.updatedBy = userId;
  await task.save();

  if (testCaseId) {
    await TestCase.findOneAndUpdate(
      { _id: testCaseId, projectId },
      { $set: { executionStatus: 'retest_required', updatedBy: userId } }
    );
  }
  if (bugId) {
    await Bug.findOneAndUpdate(
      { _id: bugId, projectId },
      { $set: { status: 'in_progress' } }
    );
  }

  if (task.sprintId) {
    await TaskActivity.create({
      projectId,
      sprintId: task.sprintId,
      taskId: task._id,
      actorId: userId,
      actionType: 'testing_failed',
      summary: `Returned task ${task.code} from QA back to Development: ${reason}`,
      fromStatus,
      toStatus: 'in_progress',
      reason,
    });
    await recalculateSprintMetrics(projectId, task.sprintId);
  }
  if (task.userStoryId) {
    await syncUserStoryExecutionStatus(projectId, task.userStoryId, userId);
  }

  return { task: task.toJSON() };
}

function runCommandAsync(cmd, args, cwd) {
  return new Promise((resolve) => {
    const start = Date.now();
    execFile(cmd, args, { cwd, timeout: 45000, shell: process.platform === 'win32' }, (error, stdout, stderr) => {
      resolve({
        exitCode: error ? error.code || 1 : 0,
        passed: !error,
        durationMs: Date.now() - start,
        output: [stdout, stderr].filter(Boolean).join('\n').slice(0, 6000),
      });
    });
  });
}

async function runAutomatedSuite(projectId, userId, { suite = 'workspace_checks' } = {}) {
  const workspace = await DevelopmentWorkspace.findOne({ projectId }).lean();
  const checks = [];
  let passed = true;
  let outputLines = [];
  const startMs = Date.now();

  if (suite === 'workspace_checks' || process.env.NODE_ENV === 'test') {
    const files = workspace?.scaffoldFiles || [];
    const pkg = files.find((f) => f.path === 'package.json');
    if (pkg) {
      try {
        JSON.parse(pkg.content || '{}');
        checks.push({ name: 'package.json JSON parse', passed: true });
      } catch (err) {
        passed = false;
        checks.push({ name: 'package.json JSON parse', passed: false, message: err.message });
      }
    }
    const envOk = files.some((f) => f.path === '.env.example' && f.content.trim().length > 0);
    checks.push({ name: '.env.example configuration check', passed: envOk });
    if (!envOk && files.length > 0) passed = false;

    const testCount = await TestCase.countDocuments({ projectId });
    const passedTc = await TestCase.countDocuments({ projectId, executionStatus: 'passed' });
    checks.push({ name: `Project QA test suite (${passedTc}/${testCount} passed)`, passed: passedTc === testCount || testCount === 0 });
    outputLines = checks.map((c) => `${c.passed ? 'PASS' : 'FAIL'}: ${c.name}${c.message ? ` (${c.message})` : ''}`);
  } else {
    const clientDir = path.resolve(__dirname, '../../..', 'client');
    const cmdArgsMap = {
      client_tests: ['npm', ['test', '--', '--run']],
      client_lint: ['npm', ['run', 'lint']],
      client_build: ['npm', ['run', 'build']],
    };
    const spec = cmdArgsMap[suite] || cmdArgsMap.client_tests;
    const res = await runCommandAsync(spec[0], spec[1], clientDir);
    passed = res.passed;
    outputLines = [res.output || `Command exited with code ${res.exitCode}`];
    checks.push({ name: suite, passed: res.passed, durationMs: res.durationMs });
  }

  const runSummary = {
    suite,
    passed,
    executedAt: new Date(),
    executedBy: userId,
    durationMs: Date.now() - startMs,
    checks,
    output: outputLines.join('\n').slice(0, 6000),
  };

  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.testingUpdatedAt': new Date(),
      'workflowMeta.lastQaRun': runSummary,
    },
  });

  return { run: runSummary };
}

async function completeQaStage(projectId, userId) {
  const overview = await getTestingOverview(projectId, {});
  const s = overview.summary;
  const reasons = [];

  if (s.totalTests === 0) reasons.push('Create or generate test cases before completing Testing / QA.');
  if (s.pendingTests > 0) reasons.push(`${s.pendingTests} test case(s) have not been executed yet.`);
  if (s.failedTests > 0 || s.retestTests > 0) {
    reasons.push(`${s.failedTests + s.retestTests} test case(s) failed or require retest.`);
  }
  if (s.openCriticalOrHighBugs > 0) {
    reasons.push(`${s.openCriticalOrHighBugs} critical/high defect(s) remain open.`);
  }
  if (overview.buildStatus === 'failed') {
    reasons.push('Resolve failing build validation before QA completion.');
  }

  if (reasons.length > 0) {
    throw new AppError(
      'QA exit criteria are not met yet.',
      400,
      'QA_EXIT_CRITERIA_UNMET',
      reasons.map((message) => ({ field: 'qa', message }))
    );
  }

  const now = new Date();
  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.qaCompletedAt': now, 'workflowMeta.testingUpdatedAt': now },
  });
  return { qaCompletedAt: now, summary: s };
}

module.exports = {
  getTestingOverview,
  createTestCase,
  updateTestCase,
  executeTestCase,
  deleteTestCase,
  createBug,
  updateBug,
  deleteBug,
  returnTaskToDevelopment,
  runAutomatedSuite,
  completeQaStage,
};
