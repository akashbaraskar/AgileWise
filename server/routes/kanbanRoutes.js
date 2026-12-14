const express = require('express');
const kanbanController = require('../controllers/kanbanController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  storyKanbanBoardQuerySchema,
  storyKanbanParamsSchema,
  moveStoryKanbanSchema,
} = require('../validators/kanbanValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/board',
  authorize('task:read'),
  validateRequest(storyKanbanBoardQuerySchema),
  kanbanController.getStoryKanbanBoard
);

router.get(
  '/stories/:storyId',
  authorize('task:read'),
  validateRequest(storyKanbanParamsSchema),
  kanbanController.getStoryKanbanDetails
);

router.patch(
  '/stories/:storyId/move',
  authorize('task:move'),
  validateRequest(moveStoryKanbanSchema),
  kanbanController.moveStoryOnKanbanBoard
);

module.exports = router;
