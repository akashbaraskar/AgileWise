const express = require('express');
const projectController = require('../controllers/projectController');
const projectPlanController = require('../controllers/projectPlanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  projectParamsSchema,
  createProjectSchema,
  createProjectWithVisionSchema,
  updateProjectVisionSchema,
  updateProjectSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
  generateVisionSchema,
  approveVisionSchema,
} = require('../validators/projectValidator');
const { createProjectWithAiPlanSchema } = require('../validators/projectPlanValidator');

const router = express.Router();

// All project routes require JWT authentication
router.use(authenticate);

router.get('/', projectController.listProjects);
router.post('/', validateRequest(createProjectSchema), projectController.createProject);
router.post(
  '/generate-plan',
  aiRateLimiter,
  validateRequest(createProjectWithAiPlanSchema),
  projectPlanController.createProjectWithAiPlan
);
router.post(
  '/with-vision',
  validateRequest(createProjectWithVisionSchema),
  projectController.createProject
);

router.get(
  '/:projectId',
  validateRequest(projectParamsSchema),
  requireProjectMember,
  authorize('project:read'),
  projectController.getProjectDetails
);

router.patch(
  '/:projectId',
  validateRequest(updateProjectSchema),
  requireProjectMember,
  authorize('project:update'),
  projectController.updateProject
);

router.patch(
  '/:projectId/vision',
  validateRequest(updateProjectVisionSchema),
  requireProjectMember,
  authorize('project:update'),
  projectController.updateProject
);

router.post(
  '/:projectId/vision/generate',
  aiRateLimiter,
  validateRequest(generateVisionSchema),
  requireProjectMember,
  authorize('vision:generate'),
  projectController.generateVision
);

router.post(
  '/:projectId/vision/approve',
  validateRequest(approveVisionSchema),
  requireProjectMember,
  authorize('vision:approve'),
  projectController.approveVision
);

router.delete(
  '/:projectId',
  validateRequest(projectParamsSchema),
  requireProjectMember,
  authorize('project:delete'),
  projectController.deleteProject
);

router.get(
  '/:projectId/members',
  validateRequest(projectParamsSchema),
  requireProjectMember,
  authorize('member:read'),
  projectController.listMembers
);

router.post(
  '/:projectId/members',
  validateRequest(addMemberSchema),
  requireProjectMember,
  authorize('member:manage'),
  projectController.addMember
);

router.patch(
  '/:projectId/members/:memberId',
  validateRequest(updateMemberSchema),
  requireProjectMember,
  authorize('member:manage'),
  projectController.updateMemberRole
);

router.delete(
  '/:projectId/members/:memberId',
  validateRequest(removeMemberSchema),
  requireProjectMember,
  authorize('member:manage'),
  projectController.removeMember
);

module.exports = router;
