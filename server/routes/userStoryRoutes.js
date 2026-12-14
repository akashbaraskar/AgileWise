const express = require('express');
const userStoryController = require('../controllers/userStoryController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireProjectMember, authorize } = require('../middleware/rbacMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validateRequest');
const {
  storyParamsSchema,
  listStoriesSchema,
  generateStoriesSchema,
  createStorySchema,
  updateStorySchema,
  approveStorySchema,
  bulkApproveStoriesSchema,
} = require('../validators/userStoryValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get(
  '/',
  authorize('story:read'),
  validateRequest(listStoriesSchema),
  userStoryController.listStories
);

router.post(
  '/',
  authorize('story:create'),
  validateRequest(createStorySchema),
  userStoryController.createStory
);

router.post(
  '/generate',
  aiRateLimiter,
  authorize('story:generate'),
  validateRequest(generateStoriesSchema),
  userStoryController.generateStories
);

router.post(
  '/regenerate',
  aiRateLimiter,
  authorize('story:generate'),
  validateRequest(generateStoriesSchema),
  userStoryController.regenerateStories
);

router.post(
  '/approve-bulk',
  authorize('story:approve'),
  validateRequest(bulkApproveStoriesSchema),
  userStoryController.bulkApproveStories
);

router.patch(
  '/:storyId',
  authorize('story:update'),
  validateRequest(updateStorySchema),
  userStoryController.updateStory
);

router.post(
  '/:storyId/approve',
  authorize('story:approve'),
  validateRequest(approveStorySchema),
  userStoryController.approveStory
);

router.delete(
  '/:storyId',
  authorize('story:delete'),
  validateRequest(storyParamsSchema),
  userStoryController.deleteStory
);

module.exports = router;
