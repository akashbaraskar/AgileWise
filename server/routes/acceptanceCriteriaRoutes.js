const express = require('express');
const acceptanceCriteriaController = require('../controllers/acceptanceCriteriaController');
const kanbanController = require('../controllers/kanbanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const { criteriaVerifySchema } = require('../validators/kanbanValidator');
const {
  criteriaParamsSchema,
  storyCriteriaParamsSchema,
  listCriteriaSchema,
  generateCriteriaSchema,
  createCriteriaSchema,
  updateCriteriaSchema,
  approveCriteriaSchema,
  bulkApproveCriteriaSchema,
} = require('../validators/acceptanceCriteriaValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('criteria:read'),
  validateRequest(listCriteriaSchema),
  acceptanceCriteriaController.listCriteria
);

router.get(
  '/stories/:storyId',
  authorize('criteria:read'),
  validateRequest(storyCriteriaParamsSchema),
  acceptanceCriteriaController.listCriteriaByStory
);

router.post(
  '/',
  authorize('criteria:create'),
  validateRequest(createCriteriaSchema),
  acceptanceCriteriaController.createCriterion
);

router.post(
  '/generate',
  aiRateLimiter,
  authorize('criteria:generate'),
  validateRequest(generateCriteriaSchema),
  acceptanceCriteriaController.generateCriteria
);

router.post(
  '/regenerate',
  aiRateLimiter,
  authorize('criteria:generate'),
  validateRequest(generateCriteriaSchema),
  acceptanceCriteriaController.regenerateCriteria
);

router.post(
  '/approve-bulk',
  authorize('criteria:approve'),
  validateRequest(bulkApproveCriteriaSchema),
  acceptanceCriteriaController.bulkApproveCriteria
);

router.patch(
  '/:criteriaId',
  authorize('criteria:update'),
  validateRequest(updateCriteriaSchema),
  acceptanceCriteriaController.updateCriterion
);

router.post(
  '/:criteriaId/approve',
  authorize('criteria:approve'),
  validateRequest(approveCriteriaSchema),
  acceptanceCriteriaController.approveCriterion
);

router.delete(
  '/:criteriaId',
  authorize('criteria:delete'),
  validateRequest(criteriaParamsSchema),
  acceptanceCriteriaController.deleteCriterion
);

router.post(
  '/:criteriaId/verify',
  authorize('criteria:verify'),
  validateRequest(criteriaVerifySchema),
  kanbanController.verifyCriteria
);

module.exports = router;
