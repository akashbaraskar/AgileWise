const express = require('express');
const workflowController = require('../controllers/workflowController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const { projectParamsSchema } = require('../validators/projectValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/progress',
  authorize('project:read'),
  validateRequest(projectParamsSchema),
  workflowController.getProgress
);

router.get(
  '/traceability',
  authorize('traceability:read'),
  validateRequest(projectParamsSchema),
  workflowController.getTraceability
);

module.exports = router;
