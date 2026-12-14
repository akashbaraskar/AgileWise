const express = require('express');
const requirementController = require('../controllers/requirementController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  createRequirementSchema,
  suggestRequirementsSchema,
  approveRequirementSchema,
  bulkApproveRequirementsSchema,
  listRequirementsSchema,
  requirementParamsSchema,
  updateRequirementSchema,
} = require('../validators/requirementValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  validateRequest(listRequirementsSchema),
  authorize('requirement:read'),
  requirementController.listRequirements
);

router.post(
  '/',
  validateRequest(createRequirementSchema),
  authorize('requirement:create'),
  requirementController.createRequirement
);

router.post(
  '/suggest',
  aiRateLimiter,
  authorize('requirement:generate'),
  validateRequest(suggestRequirementsSchema),
  requirementController.suggestRequirements
);

router.post(
  '/regenerate',
  aiRateLimiter,
  authorize('requirement:generate'),
  validateRequest(suggestRequirementsSchema),
  requirementController.regenerateRequirements
);

router.post(
  '/approve-bulk',
  authorize('requirement:approve'),
  validateRequest(bulkApproveRequirementsSchema),
  requirementController.bulkApproveRequirements
);

router.post(
  '/:reqId/approve',
  authorize('requirement:approve'),
  validateRequest(approveRequirementSchema),
  requirementController.approveRequirement
);

router.get(
  '/:reqId',
  validateRequest(requirementParamsSchema),
  authorize('requirement:read'),
  requirementController.getRequirementById
);

router.patch(
  '/:reqId',
  validateRequest(updateRequirementSchema),
  requirementController.updateRequirement
);

router.delete(
  '/:reqId',
  validateRequest(requirementParamsSchema),
  authorize('requirement:delete'),
  requirementController.deleteRequirement
);

module.exports = router;
