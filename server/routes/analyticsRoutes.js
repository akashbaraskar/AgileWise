const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  analyticsFilterQuerySchema,
  decideRecommendationSchema,
  riskParamsSchema,
  createRiskSchema,
  updateRiskSchema,
  feedbackParamsSchema,
  createFeedbackSchema,
  triageFeedbackSchema,
  generateReportSchema,
  exportAnalyticsSchema,
} = require('../validators/analyticsValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/overview',
  authorize('analytics:read'),
  validateRequest(analyticsFilterQuerySchema),
  analyticsController.getDashboardOverview
);

router.post(
  '/snapshots',
  authorize('analytics:read'),
  analyticsController.captureSnapshot
);

router.post(
  '/analyze',
  aiRateLimiter,
  authorize('project:analyze'),
  analyticsController.analyzeProject
);

router.get(
  '/analyses',
  authorize('analytics:read'),
  analyticsController.getAnalysisHistory
);

router.post(
  '/analyses/:analysisId/recommendations/:recId/decide',
  authorize('recommendation:approve'),
  validateRequest(decideRecommendationSchema),
  analyticsController.decideRecommendation
);

router.get(
  '/risks',
  authorize('risk:read'),
  analyticsController.listRisks
);

router.post(
  '/risks',
  authorize('risk:manage'),
  validateRequest(createRiskSchema),
  analyticsController.createRisk
);

router.post(
  '/risks/generate',
  aiRateLimiter,
  authorize('risk:generate'),
  analyticsController.generateAiRisks
);

router.patch(
  '/risks/:riskId',
  authorize('risk:manage'),
  validateRequest(updateRiskSchema),
  analyticsController.updateRisk
);

router.delete(
  '/risks/:riskId',
  authorize('risk:manage'),
  validateRequest(riskParamsSchema),
  analyticsController.deleteRisk
);

router.get(
  '/feedback',
  authorize('feedback:read'),
  analyticsController.listFeedback
);

router.post(
  '/feedback',
  authorize('feedback:create'),
  validateRequest(createFeedbackSchema),
  analyticsController.createFeedback
);

router.patch(
  '/feedback/:feedbackId',
  authorize('feedback:manage'),
  validateRequest(triageFeedbackSchema),
  analyticsController.triageFeedback
);

router.post(
  '/feedback/:feedbackId/analyze',
  aiRateLimiter,
  authorize('feedback:analyze'),
  validateRequest(feedbackParamsSchema),
  analyticsController.analyzeFeedback
);

router.post(
  '/feedback/:feedbackId/convert-to-change',
  authorize('change:create'),
  validateRequest(feedbackParamsSchema),
  analyticsController.convertFeedbackToChange
);

router.get(
  '/reports',
  authorize('report:read'),
  analyticsController.listReports
);

router.post(
  '/reports',
  authorize('report:generate'),
  validateRequest(generateReportSchema),
  analyticsController.generateReport
);

router.get(
  '/export',
  authorize('analytics:export'),
  validateRequest(exportAnalyticsSchema),
  analyticsController.exportCsv
);

module.exports = router;
