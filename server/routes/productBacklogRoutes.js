const express = require('express');
const productBacklogController = require('../controllers/productBacklogController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  backlogItemParamsSchema,
  analysisRecParamsSchema,
  listBacklogSchema,
  generateBacklogSchema,
  regenerateItemSchema,
  updateBacklogItemSchema,
  updatePrioritySchema,
  updateEstimateSchema,
  updateDependenciesSchema,
  reorderBacklogSchema,
  approveBacklogItemSchema,
  bulkApproveBacklogSchema,
  mvpReviewSchema,
} = require('../validators/productBacklogValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('backlog:read'),
  validateRequest(listBacklogSchema),
  productBacklogController.listBacklog
);

router.get(
  '/summary',
  authorize('backlog:read'),
  validateRequest(projectParamsSchema),
  productBacklogController.getBacklogSummary
);

router.get(
  '/workflow-status',
  authorize('backlog:read'),
  validateRequest(projectParamsSchema),
  productBacklogController.getWorkflowStatus
);

router.post(
  '/generate',
  aiRateLimiter,
  authorize('backlog:generate'),
  validateRequest(generateBacklogSchema),
  productBacklogController.generateBacklog
);

router.post(
  '/regenerate',
  aiRateLimiter,
  authorize('backlog:generate'),
  validateRequest(generateBacklogSchema),
  productBacklogController.regenerateBacklog
);

router.post(
  '/analyze',
  aiRateLimiter,
  authorize('backlog:analyze'),
  validateRequest(projectParamsSchema),
  productBacklogController.analyzeBacklog
);

router.patch(
  '/analysis/recommendations/:recId',
  authorize('backlog:update'),
  validateRequest(analysisRecParamsSchema),
  productBacklogController.updateRecommendationStatus
);

router.patch(
  '/reorder',
  authorize('backlog:update'),
  validateRequest(reorderBacklogSchema),
  productBacklogController.reorderBacklog
);

router.post(
  '/approve-bulk',
  authorize('backlog:approve'),
  validateRequest(bulkApproveBacklogSchema),
  productBacklogController.bulkApproveBacklog
);

router.post(
  '/mvp-review',
  authorize('backlog:approve'),
  validateRequest(mvpReviewSchema),
  productBacklogController.reviewMvpScope
);

router.post(
  '/complete',
  authorize('backlog:approve'),
  validateRequest(projectParamsSchema),
  productBacklogController.completeBacklogPhase
);

router.get(
  '/:itemId',
  authorize('backlog:read'),
  validateRequest(backlogItemParamsSchema),
  productBacklogController.getBacklogItem
);

router.patch(
  '/:itemId',
  authorize('backlog:update'),
  validateRequest(updateBacklogItemSchema),
  productBacklogController.updateBacklogItem
);

router.patch(
  '/:itemId/priority',
  authorize('backlog:update'),
  validateRequest(updatePrioritySchema),
  productBacklogController.updateBacklogPriority
);

router.patch(
  '/:itemId/estimate',
  authorize('backlog:estimate'),
  validateRequest(updateEstimateSchema),
  productBacklogController.updateBacklogEstimate
);

router.patch(
  '/:itemId/dependencies',
  authorize('backlog:update'),
  validateRequest(updateDependenciesSchema),
  productBacklogController.updateBacklogDependencies
);

router.post(
  '/:itemId/approve',
  authorize('backlog:approve'),
  validateRequest(approveBacklogItemSchema),
  productBacklogController.approveBacklogItem
);

router.post(
  '/:itemId/reject',
  authorize('backlog:approve'),
  validateRequest(backlogItemParamsSchema),
  productBacklogController.rejectBacklogItem
);

router.post(
  '/:itemId/regenerate',
  aiRateLimiter,
  authorize('backlog:generate'),
  validateRequest(regenerateItemSchema),
  productBacklogController.regenerateBacklogItem
);

module.exports = router;
