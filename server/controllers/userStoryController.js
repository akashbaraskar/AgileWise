const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const userStoryService = require('../services/userStoryService');
const userStoryGenerationService = require('../services/ai/userStoryGenerationService');

const listStories = asyncHandler(async (req, res) => {
  const result = await userStoryService.listProjectStories(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User stories fetched successfully',
    data: result,
    meta: { total: result.stories.length },
  });
});

const generateStories = asyncHandler(async (req, res) => {
  const result = await userStoryGenerationService.generateUserStories(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User stories generated successfully',
    data: result,
  });
});

const regenerateStories = asyncHandler(async (req, res) => {
  const result = await userStoryGenerationService.generateUserStories(
    req.project,
    req.user._id,
    {
      epicIds: req.body?.epicIds || [],
      mode: req.body?.mode || 'replace_unapproved',
      confirmReplace: Boolean(req.body?.confirmReplace),
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User stories regenerated successfully',
    data: result,
  });
});

const createStory = asyncHandler(async (req, res) => {
  const story = await userStoryService.createManualStory(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'User story created successfully',
    data: { story },
  });
});

const updateStory = asyncHandler(async (req, res) => {
  const story = await userStoryService.updateStory(
    req.project._id,
    req.params.storyId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User story updated successfully',
    data: { story },
  });
});

const approveStory = asyncHandler(async (req, res) => {
  const [story] = await userStoryService.approveOrRejectStories(
    req.project._id,
    [req.params.storyId],
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `User story ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { story },
  });
});

const bulkApproveStories = asyncHandler(async (req, res) => {
  const stories = await userStoryService.approveOrRejectStories(
    req.project._id,
    req.body.storyIds,
    req.user._id,
    req.body.action
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `User stories ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { stories },
  });
});

const deleteStory = asyncHandler(async (req, res) => {
  const result = await userStoryService.deleteStory(req.project._id, req.params.storyId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User story deleted successfully',
    data: result,
  });
});

module.exports = {
  listStories,
  generateStories,
  regenerateStories,
  createStory,
  updateStory,
  approveStory,
  bulkApproveStories,
  deleteStory,
};
