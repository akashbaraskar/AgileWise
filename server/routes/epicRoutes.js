const express = require('express');
const epicController = require('../controllers/epicController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  epicParamsSchema,
  listEpicsSchema,
  generateEpicsSchema,
  createEpicSchema,
  updateEpicSchema,
  approveEpicSchema,
  bulkApproveEpicsSchema,
} = require('../validators/epicValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('epic:read'),
  validateRequest(listEpicsSchema),
  epicController.listEpics
);

router.post(
  '/',
  authorize('epic:create'),
  validateRequest(createEpicSchema),
  epicController.createEpic
);

router.post(
  '/generate',
  aiRateLimiter,
  authorize('epic:generate'),
  validateRequest(generateEpicsSchema),
  epicController.generateEpics
);

router.post(
  '/regenerate',
  aiRateLimiter,
  authorize('epic:generate'),
  validateRequest(generateEpicsSchema),
  epicController.regenerateEpics
);

router.post(
  '/approve-bulk',
  authorize('epic:approve'),
  validateRequest(bulkApproveEpicsSchema),
  epicController.bulkApproveEpics
);

router.patch(
  '/:epicId',
  authorize('epic:update'),
  validateRequest(updateEpicSchema),
  epicController.updateEpic
);

router.post(
  '/:epicId/approve',
  authorize('epic:approve'),
  validateRequest(approveEpicSchema),
  epicController.approveEpic
);

router.delete(
  '/:epicId',
  authorize('epic:delete'),
  validateRequest(epicParamsSchema),
  epicController.deleteEpic
);

module.exports = router;
