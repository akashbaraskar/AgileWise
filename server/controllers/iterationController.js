const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const iterationService = require('../services/iterationService');
const nextSprintAiService = require('../services/ai/nextSprintAiService');

const getNextSprintSummary = asyncHandler(async (req, res) => {
  const data = await iterationService.getNextSprintSummary(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Next sprint summary fetched successfully',
    data,
  });
});

const recommendNextSprint = asyncHandler(async (req, res) => {
  const data = await nextSprintAiService.generateNextSprintRecommendations(
    req.project,
    req.user._id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI next sprint recommendations generated',
    data,
  });
});

const startNextSprint = asyncHandler(async (req, res) => {
  const data = await iterationService.startNextSprintIteration(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Next sprint iteration prepared. Returning to Stage 8: Sprint Planning.',
    data,
  });
});

module.exports = {
  getNextSprintSummary,
  recommendNextSprint,
  startNextSprint,
};
