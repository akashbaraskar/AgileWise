const express = require('express');
const projectPlanController = require('../controllers/projectPlanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  generatePlanSchema,
  regenerateSectionSchema,
  updatePlanSectionSchema,
  approvePlanSchema,
} = require('../validators/projectPlanValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('plan:read'),
  validateRequest(projectParamsSchema),
  projectPlanController.getProjectPlan
);

router.post(
  '/generate',
  aiRateLimiter,
  authorize('plan:generate'),
  validateRequest(generatePlanSchema),
  projectPlanController.generateProjectPlan
);

router.post(
  '/regenerate-section',
  aiRateLimiter,
  authorize('plan:generate'),
  validateRequest(regenerateSectionSchema),
  projectPlanController.regenerateProjectPlanSection
);

router.patch(
  '/section',
  authorize('plan:update'),
  validateRequest(updatePlanSectionSchema),
  projectPlanController.updateProjectPlanSection
);

router.post(
  '/approve',
  authorize('plan:approve'),
  validateRequest(approvePlanSchema),
  projectPlanController.approveProjectPlan
);

module.exports = router;
