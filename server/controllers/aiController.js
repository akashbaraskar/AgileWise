const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const aiAnalysisService = require('../services/aiAnalysisService');

const analyzeInput = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.analyzeRequirementOrInput(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI requirement analysis completed successfully',
    data: result,
  });
});

const analyzeRequirementById = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.analyzeRequirementOrInput(
    req.project,
    req.user._id,
    { requirementId: req.params.reqId }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement analyzed successfully',
    data: result,
  });
});

const listProjectRuns = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.listAnalysisRuns(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI analysis history fetched successfully',
    data: { runs: result.runs },
    meta: result.meta,
  });
});

const listRequirementRuns = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.listAnalysisRuns(req.project._id, {
    requirementId: req.params.reqId,
    page: 1,
    limit: 25,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement AI analysis runs fetched successfully',
    data: { runs: result.runs },
    meta: result.meta,
  });
});

const getRunById = asyncHandler(async (req, res) => {
  const run = await aiAnalysisService.getAnalysisRunById(req.project._id, req.params.runId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI analysis run fetched successfully',
    data: { analysis: run },
  });
});

const reviewExtractedRequirements = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.reviewExtractedRequirements(
    req.project._id,
    req.params.runId,
    req.user._id,
    req.body.items
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI requirement review processed successfully',
    data: result,
  });
});

const resolveAmbiguityFlag = asyncHandler(async (req, res) => {
  const result = await aiAnalysisService.resolveAmbiguityFlag(
    req.project._id,
    req.params.reqId,
    req.params.flagId,
    req.user._id,
    req.body.resolutionNote
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Ambiguity flag resolved successfully',
    data: result,
  });
});

module.exports = {
  analyzeInput,
  analyzeRequirementById,
  listProjectRuns,
  listRequirementRuns,
  getRunById,
  reviewExtractedRequirements,
  resolveAmbiguityFlag,
};
