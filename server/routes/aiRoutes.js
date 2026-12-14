const express = require('express');
const aiController = require('../controllers/aiController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  analyzeTextSchema,
  analyzeRequirementParamSchema,
  listRunsSchema,
  runParamsSchema,
  reviewExtractedSchema,
  resolveAmbiguitySchema,
} = require('../validators/aiValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.post(
  '/analyze',
  aiRateLimiter,
  authorize('requirement:analyze'),
  validateRequest(analyzeTextSchema),
  aiController.analyzeInput
);

router.post(
  '/requirements/:reqId/analyze',
  aiRateLimiter,
  authorize('requirement:analyze'),
  validateRequest(analyzeRequirementParamSchema),
  aiController.analyzeRequirementById
);

router.get(
  '/runs',
  authorize('requirement:read'),
  validateRequest(listRunsSchema),
  aiController.listProjectRuns
);

router.get(
  '/runs/:runId',
  authorize('requirement:read'),
  validateRequest(runParamsSchema),
  aiController.getRunById
);

router.get(
  '/requirements/:reqId/runs',
  authorize('requirement:read'),
  validateRequest(analyzeRequirementParamSchema),
  aiController.listRequirementRuns
);

router.post(
  '/runs/:runId/review',
  authorize('requirement:update'),
  validateRequest(reviewExtractedSchema),
  aiController.reviewExtractedRequirements
);

router.patch(
  '/requirements/:reqId/ambiguities/:flagId/resolve',
  authorize('requirement:update'),
  validateRequest(resolveAmbiguitySchema),
  aiController.resolveAmbiguityFlag
);

module.exports = router;
