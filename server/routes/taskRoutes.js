const express = require('express');
const taskController = require('../controllers/taskController');
const kanbanController = require('../controllers/kanbanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  taskActionParamsSchema,
  moveTaskColumnSchema,
  updateTaskExecutionSchema,
  logTaskEffortSchema,
  addTaskCommentSchema,
  createBlockerSchema,
  resolveBlockerSchema,
} = require('../validators/kanbanValidator');
const {
  taskParamsSchema,
  listTasksSchema,
  createManualTaskSchema,
  updateTaskSchema,
  updateTaskEstimateSchema,
  assignTaskSchema,
  approveTaskSchema,
  bulkApproveTasksSchema,
} = require('../validators/sprintValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('task:read'),
  validateRequest(listTasksSchema),
  taskController.listTasks
);

router.post(
  '/',
  authorize('task:create'),
  validateRequest(createManualTaskSchema),
  taskController.createTask
);

router.post(
  '/approve-bulk',
  authorize('task:approve'),
  validateRequest(bulkApproveTasksSchema),
  taskController.bulkApproveTasks
);

router.patch(
  '/:taskId',
  authorize('task:update'),
  validateRequest(updateTaskSchema),
  taskController.updateTask
);

router.patch(
  '/:taskId/estimate',
  authorize('task:estimate'),
  validateRequest(updateTaskEstimateSchema),
  taskController.updateTaskEstimate
);

router.patch(
  '/:taskId/assign',
  authorize('task:assign'),
  validateRequest(assignTaskSchema),
  taskController.assignTask
);

router.post(
  '/:taskId/approve',
  authorize('task:approve'),
  validateRequest(approveTaskSchema),
  taskController.approveTask
);

router.delete(
  '/:taskId',
  authorize('task:delete'),
  validateRequest(taskParamsSchema),
  taskController.deleteTask
);

router.get(
  '/:taskId/details',
  authorize('task:read'),
  validateRequest(taskActionParamsSchema),
  kanbanController.getTaskDetails
);

router.patch(
  '/:taskId/move',
  authorize('task:move'),
  validateRequest(moveTaskColumnSchema),
  kanbanController.moveTask
);

router.patch(
  '/:taskId/execution',
  authorize('task:update'),
  validateRequest(updateTaskExecutionSchema),
  kanbanController.updateTaskExecution
);

router.post(
  '/:taskId/effort',
  authorize('task:log_effort'),
  validateRequest(logTaskEffortSchema),
  kanbanController.logEffort
);

router.post(
  '/:taskId/comments',
  authorize('task:comment'),
  validateRequest(addTaskCommentSchema),
  kanbanController.addComment
);

router.post(
  '/:taskId/blockers',
  authorize('task:blocker'),
  validateRequest(createBlockerSchema),
  kanbanController.reportBlocker
);

router.post(
  '/:taskId/blockers/:blockerId/resolve',
  authorize('blocker:resolve'),
  validateRequest(resolveBlockerSchema),
  kanbanController.resolveBlocker
);

router.get(
  '/:taskId/development-guide',
  authorize('task:read'),
  validateRequest(taskActionParamsSchema),
  kanbanController.getTaskDevelopmentGuide
);

router.post(
  '/:taskId/development-guide',
  aiRateLimiter,
  authorize('task:read'),
  validateRequest(taskActionParamsSchema),
  kanbanController.generateTaskDevelopmentGuide
);

router.post(
  '/:taskId/implementation-prompt',
  aiRateLimiter,
  authorize('task:read'),
  validateRequest(taskActionParamsSchema),
  kanbanController.generateTaskImplementationPrompt
);

module.exports = router;
