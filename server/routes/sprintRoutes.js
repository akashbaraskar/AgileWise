const express = require('express');
const sprintController = require('../controllers/sprintController');
const taskController = require('../controllers/taskController');
const kanbanController = require('../controllers/kanbanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  sprintBoardParamsSchema,
  decisionReallocationSchema,
  completeSprintSchema,
  sprintFeedbackSchema,
  updateSprintReviewSchema,
} = require('../validators/kanbanValidator');
const {
  projectParamsSchema,
  sprintParamsSchema,
  analysisIssueParamsSchema,
  generateSprintPlanSchema,
  updateSprintPlanConfigSchema,
  createSprintSchema,
  updateSprintSchema,
  moveStoryBetweenSprintsSchema,
  generateTasksSchema,
  generateAllocationsSchema,
  approveActionSchema,
  updateTeamCapacitySchema,
  startSprintSchema,
} = require('../validators/sprintValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('sprint:read'),
  validateRequest(projectParamsSchema),
  sprintController.getProjectSprints
);

router.post(
  '/',
  authorize('sprint:manage'),
  validateRequest(createSprintSchema),
  sprintController.createSprint
);

router.post(
  '/generate-plan',
  aiRateLimiter,
  authorize('sprint:generate'),
  validateRequest(generateSprintPlanSchema),
  sprintController.generateSprintPlan
);

router.post(
  '/regenerate-plan',
  aiRateLimiter,
  authorize('sprint:generate'),
  validateRequest(generateSprintPlanSchema),
  sprintController.regenerateSprintPlan
);

router.patch(
  '/plan-config',
  authorize('sprint:manage'),
  validateRequest(updateSprintPlanConfigSchema),
  sprintController.updateSprintPlanConfig
);

router.post(
  '/approve-plan',
  authorize('sprint:approve'),
  validateRequest(projectParamsSchema),
  sprintController.approveCompleteSprintPlan
);

router.post(
  '/analyze',
  aiRateLimiter,
  authorize('sprint:analyze'),
  validateRequest(projectParamsSchema),
  sprintController.analyzeSprintPlan
);

router.patch(
  '/analysis/issues/:issueId',
  authorize('sprint:manage'),
  validateRequest(analysisIssueParamsSchema),
  sprintController.updateAnalysisIssueStatus
);

router.get(
  '/capacity',
  authorize('sprint:read'),
  validateRequest(projectParamsSchema),
  sprintController.getTeamCapacity
);

router.patch(
  '/capacity',
  authorize('capacity:update'),
  validateRequest(updateTeamCapacitySchema),
  sprintController.updateTeamCapacity
);

router.get(
  '/workload',
  authorize('sprint:read'),
  validateRequest(projectParamsSchema),
  sprintController.getWorkload
);

router.post(
  '/move-story',
  authorize('sprint:manage'),
  validateRequest(moveStoryBetweenSprintsSchema),
  sprintController.moveStory
);

router.post(
  '/generate-tasks',
  aiRateLimiter,
  authorize('task:generate'),
  validateRequest(generateTasksSchema),
  sprintController.generateTasks
);

router.post(
  '/generate-allocations',
  aiRateLimiter,
  authorize('task:assign'),
  validateRequest(generateAllocationsSchema),
  sprintController.generateAllocations
);

router.get(
  '/:sprintId',
  authorize('sprint:read'),
  validateRequest(sprintParamsSchema),
  sprintController.getSprint
);

router.get(
  '/:sprintId/tasks',
  authorize('task:read'),
  validateRequest(sprintParamsSchema),
  (req, res, next) => {
    req.query.sprintId = req.params.sprintId;
    return taskController.listTasks(req, res, next);
  }
);

router.patch(
  '/:sprintId',
  authorize('sprint:manage'),
  validateRequest(updateSprintSchema),
  sprintController.updateSprint
);

router.post(
  '/:sprintId/approve',
  authorize('sprint:approve'),
  validateRequest(approveActionSchema),
  sprintController.approveSprint
);

router.post(
  '/:sprintId/generate-tasks',
  aiRateLimiter,
  authorize('task:generate'),
  validateRequest(sprintParamsSchema),
  sprintController.generateTasks
);

router.post(
  '/:sprintId/start',
  authorize('sprint:start'),
  validateRequest(startSprintSchema),
  sprintController.startSprint
);

router.get(
  '/:sprintId/board',
  authorize('task:read'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.getKanbanBoard
);

router.post(
  '/:sprintId/analyze-progress',
  aiRateLimiter,
  authorize('sprint:analyze'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.analyzeProgress
);

router.post(
  '/:sprintId/reallocate',
  aiRateLimiter,
  authorize('task:reallocate'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.generateReallocation
);

router.post(
  '/:sprintId/reallocate/:recommendationId/items/:itemId/decide',
  authorize('task:reallocate'),
  validateRequest(decisionReallocationSchema),
  kanbanController.decideReallocation
);

router.post(
  '/:sprintId/complete',
  authorize('sprint:complete'),
  validateRequest(completeSprintSchema),
  kanbanController.completeSprint
);

router.get(
  '/:sprintId/review',
  authorize('sprint:read'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.getSprintReview
);

router.post(
  '/:sprintId/review',
  aiRateLimiter,
  authorize('sprint:review'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.generateSprintReview
);

router.patch(
  '/:sprintId/review',
  authorize('sprint:review'),
  validateRequest(updateSprintReviewSchema),
  kanbanController.updateSprintReview
);

router.post(
  '/:sprintId/review/feedback',
  authorize('feedback:create'),
  validateRequest(sprintFeedbackSchema),
  kanbanController.submitReviewFeedback
);

router.get(
  '/:sprintId/report',
  authorize('report:read'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.getKanbanProjectReport
);

router.post(
  '/:sprintId/report',
  authorize('report:generate'),
  validateRequest(sprintBoardParamsSchema),
  kanbanController.generateKanbanProjectReport
);

module.exports = router;
