const express = require('express');
const testingController = require('../controllers/testingController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  testCaseParamsSchema,
  bugParamsSchema,
  generateTestCasesSchema,
  createTestCaseSchema,
  updateTestCaseSchema,
  executeTestCaseSchema,
  createBugSchema,
  updateBugSchema,
  returnTaskToDevSchema,
  runAutomatedSuiteSchema,
} = require('../validators/testingValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get('/', authorize('test:read'), validateRequest(projectParamsSchema), testingController.getTestingOverview);

router.post(
  '/test-cases/generate',
  aiRateLimiter,
  authorize('test:generate'),
  validateRequest(generateTestCasesSchema),
  testingController.generateTestCases
);
router.post(
  '/test-cases',
  authorize('test:manage'),
  validateRequest(createTestCaseSchema),
  testingController.createTestCase
);
router.patch(
  '/test-cases/:testCaseId',
  authorize('test:manage'),
  validateRequest(updateTestCaseSchema),
  testingController.updateTestCase
);
router.post(
  '/test-cases/:testCaseId/execute',
  authorize('test:execute'),
  validateRequest(executeTestCaseSchema),
  testingController.executeTestCase
);
router.delete(
  '/test-cases/:testCaseId',
  authorize('test:manage'),
  validateRequest(testCaseParamsSchema),
  testingController.deleteTestCase
);

router.post('/bugs', authorize('bug:manage'), validateRequest(createBugSchema), testingController.createBug);
router.patch('/bugs/:bugId', authorize('bug:manage'), validateRequest(updateBugSchema), testingController.updateBug);
router.delete('/bugs/:bugId', authorize('bug:manage'), validateRequest(bugParamsSchema), testingController.deleteBug);

router.post(
  '/return-to-development',
  authorize('task:move'),
  validateRequest(returnTaskToDevSchema),
  testingController.returnTaskToDevelopment
);

router.post(
  '/run-automated',
  authorize('test:execute'),
  validateRequest(runAutomatedSuiteSchema),
  testingController.runAutomatedSuite
);

router.post(
  '/complete',
  authorize('test:execute'),
  validateRequest(projectParamsSchema),
  testingController.completeQaStage
);

module.exports = router;
