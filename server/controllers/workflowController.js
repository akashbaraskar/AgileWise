const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const workflowService = require('../services/workflowService');

const getProgress = asyncHandler(async (req, res) => {
  const progress = await workflowService.getWorkflowProgress(req.project);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Workflow progress fetched successfully',
    data: { progress },
  });
});

const getTraceability = asyncHandler(async (req, res) => {
  const traceability = await workflowService.getProjectTraceability(req.project);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project traceability fetched successfully',
    data: { traceability },
  });
});

module.exports = {
  getProgress,
  getTraceability,
};
