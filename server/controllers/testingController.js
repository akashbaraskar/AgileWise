const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const testingService = require('../services/testingService');
const testCaseGenerationService = require('../services/ai/testCaseGenerationService');

const getTestingOverview = asyncHandler(async (req, res) => {
  const data = await testingService.getTestingOverview(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Testing overview fetched successfully',
    data,
  });
});

const generateTestCases = asyncHandler(async (req, res) => {
  const data = await testCaseGenerationService.generateTestCasesWithAi(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Test cases generated successfully',
    data,
  });
});

const createTestCase = asyncHandler(async (req, res) => {
  const testCase = await testingService.createTestCase(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Test case created successfully',
    data: { testCase },
  });
});

const updateTestCase = asyncHandler(async (req, res) => {
  const testCase = await testingService.updateTestCase(
    req.project._id,
    req.params.testCaseId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Test case updated successfully',
    data: { testCase },
  });
});

const executeTestCase = asyncHandler(async (req, res) => {
  const testCase = await testingService.executeTestCase(
    req.project._id,
    req.params.testCaseId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Test case execution recorded',
    data: { testCase },
  });
});

const deleteTestCase = asyncHandler(async (req, res) => {
  const data = await testingService.deleteTestCase(req.project._id, req.params.testCaseId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Test case deleted successfully',
    data,
  });
});

const createBug = asyncHandler(async (req, res) => {
  const bug = await testingService.createBug(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Bug reported successfully',
    data: { bug },
  });
});

const updateBug = asyncHandler(async (req, res) => {
  const bug = await testingService.updateBug(
    req.project._id,
    req.params.bugId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Bug updated successfully',
    data: { bug },
  });
});

const deleteBug = asyncHandler(async (req, res) => {
  const data = await testingService.deleteBug(req.project._id, req.params.bugId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Bug deleted successfully',
    data,
  });
});

const returnTaskToDevelopment = asyncHandler(async (req, res) => {
  const data = await testingService.returnTaskToDevelopment(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Failed task returned to Development for fix',
    data,
  });
});

const runAutomatedSuite = asyncHandler(async (req, res) => {
  const data = await testingService.runAutomatedSuite(req.project._id, req.user._id, req.body || {});
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Automated verification run completed',
    data,
  });
});

const completeQaStage = asyncHandler(async (req, res) => {
  const data = await testingService.completeQaStage(req.project._id, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'QA exit criteria verified and Testing stage completed',
    data,
  });
});

module.exports = {
  getTestingOverview,
  generateTestCases,
  createTestCase,
  updateTestCase,
  executeTestCase,
  deleteTestCase,
  createBug,
  updateBug,
  deleteBug,
  returnTaskToDevSchema: returnTaskToDevelopment,
  returnTaskToDevelopment,
  runAutomatedSuite,
  completeQaStage,
};
