const express = require('express');
const developmentController = require('../controllers/developmentController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  storyParamsSchema,
  workspaceQuerySchema,
  startDevelopmentSchema,
  completeProjectSchema,
  initializeWorkspaceSchema,
  updateWorkspaceSchema,
  updateModuleSchema,
  startStoryDevelopmentSchema,
  updateStoryDevelopmentStatusSchema,
  assignStoryDeveloperSchema,
  updateStoryChecklistSchema,
  addStoryNoteSchema,
  updateStoryProgressSchema,
  verifyStoryQaSchema,
} = require('../validators/developmentValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('development:read'),
  validateRequest(workspaceQuerySchema),
  developmentController.getWorkspace
);

router.get(
  '/active-sprint',
  authorize('development:read'),
  validateRequest(projectParamsSchema),
  developmentController.getActiveSprint
);

router.get(
  '/progress',
  authorize('development:read'),
  validateRequest(workspaceQuerySchema),
  developmentController.getDevelopmentProgress
);

router.post(
  '/start',
  authorize('sprint:start'),
  validateRequest(startDevelopmentSchema),
  developmentController.startDevelopment
);

router.post(
  '/resume',
  authorize('development:read'),
  validateRequest(projectParamsSchema),
  developmentController.resumeDevelopment
);

router.post(
  '/initialize',
  authorize('development:manage'),
  validateRequest(initializeWorkspaceSchema),
  developmentController.initializeWorkspace
);

router.patch(
  '/workspace',
  authorize('development:manage'),
  validateRequest(updateWorkspaceSchema),
  developmentController.updateWorkspace
);

router.patch(
  '/modules/:moduleId',
  authorize('development:manage'),
  validateRequest(updateModuleSchema),
  developmentController.updateModule
);

router.post(
  '/validate-build',
  authorize('development:manage'),
  validateRequest(projectParamsSchema),
  developmentController.validateBuild
);

router.post(
  '/complete',
  authorize('development:complete'),
  validateRequest(projectParamsSchema),
  developmentController.completeDevelopment
);

router.post(
  '/complete-project',
  authorize('development:complete'),
  validateRequest(completeProjectSchema),
  developmentController.completeProject
);

// Story-centric Priority Development Endpoints
router.get(
  '/stories',
  authorize('development:read'),
  validateRequest(workspaceQuerySchema),
  developmentController.getDevelopmentStories
);

router.get(
  '/stories/:storyId',
  authorize('development:read'),
  validateRequest(storyParamsSchema),
  developmentController.getStoryDevelopmentDetails
);

router.post(
  '/stories/:storyId/start',
  authorize('development:manage'),
  validateRequest(startStoryDevelopmentSchema),
  developmentController.startStoryDevelopment
);

router.patch(
  '/stories/:storyId/status',
  authorize('development:manage'),
  validateRequest(updateStoryDevelopmentStatusSchema),
  developmentController.updateStoryDevelopmentStatus
);

router.patch(
  '/stories/:storyId/assign',
  authorize('development:manage'),
  validateRequest(assignStoryDeveloperSchema),
  developmentController.assignStoryDeveloper
);

router.patch(
  '/stories/:storyId/checklist',
  authorize('development:manage'),
  validateRequest(updateStoryChecklistSchema),
  developmentController.updateStoryChecklist
);

router.post(
  '/stories/:storyId/notes',
  authorize('development:manage'),
  validateRequest(addStoryNoteSchema),
  developmentController.addStoryNote
);

router.patch(
  '/stories/:storyId/progress',
  authorize('development:manage'),
  validateRequest(updateStoryProgressSchema),
  developmentController.updateStoryProgress
);

router.post(
  '/stories/:storyId/qa',
  authorize('test:execute'),
  validateRequest(verifyStoryQaSchema),
  developmentController.verifyStoryQa
);

module.exports = router;
