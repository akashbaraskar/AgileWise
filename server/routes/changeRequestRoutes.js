const express = require('express');
const changeRequestController = require('../controllers/changeRequestController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  changeParamsSchema,
  createChangeRequestSchema,
  decideChangeRequestSchema,
} = require('../validators/changeRequestValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get('/', authorize('change:read'), validateRequest(projectParamsSchema), changeRequestController.listChangeRequests);
router.post('/', authorize('change:create'), validateRequest(createChangeRequestSchema), changeRequestController.createChangeRequest);
router.post(
  '/:changeId/analyze',
  aiRateLimiter,
  authorize('change:analyze'),
  validateRequest(changeParamsSchema),
  changeRequestController.analyzeChangeRequest
);
router.post(
  '/:changeId/decide',
  authorize('change:approve'),
  validateRequest(decideChangeRequestSchema),
  changeRequestController.decideChangeRequest
);

module.exports = router;
