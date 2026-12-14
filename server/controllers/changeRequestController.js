const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const changeRequestService = require('../services/changeRequestService');
const changeImpactAiService = require('../services/ai/changeImpactAiService');

const listChangeRequests = asyncHandler(async (req, res) => {
  const data = await changeRequestService.listChangeRequests(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Change requests fetched successfully',
    data,
  });
});

const createChangeRequest = asyncHandler(async (req, res) => {
  const changeRequest = await changeRequestService.createChangeRequest(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Change request created successfully',
    data: { changeRequest },
  });
});

const analyzeChangeRequest = asyncHandler(async (req, res) => {
  const data = await changeImpactAiService.analyzeChangeRequestImpact(
    req.project,
    req.params.changeId,
    req.user._id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI change impact analysis completed',
    data,
  });
});

const decideChangeRequest = asyncHandler(async (req, res) => {
  const changeRequest = await changeRequestService.decideChangeRequest(
    req.project._id,
    req.params.changeId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Change request ${req.body.action === 'approve' ? 'approved' : 'rejected'} successfully`,
    data: { changeRequest },
  });
});

module.exports = {
  listChangeRequests,
  createChangeRequest,
  analyzeChangeRequest,
  decideChangeRequest,
};
