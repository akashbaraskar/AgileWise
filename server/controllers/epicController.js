const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const epicService = require('../services/epicService');
const epicGenerationService = require('../services/ai/epicGenerationService');

const listEpics = asyncHandler(async (req, res) => {
  const result = await epicService.listProjectEpics(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Epics fetched successfully',
    data: result,
    meta: { total: result.epics.length },
  });
});

const generateEpics = asyncHandler(async (req, res) => {
  const result = await epicGenerationService.generateEpics(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Epics generated successfully',
    data: result,
  });
});

const regenerateEpics = asyncHandler(async (req, res) => {
  const result = await epicGenerationService.generateEpics(req.project, req.user._id, {
    mode: req.body?.mode || 'replace_unapproved',
    confirmReplace: Boolean(req.body?.confirmReplace),
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Epics regenerated successfully',
    data: result,
  });
});

const createEpic = asyncHandler(async (req, res) => {
  const epic = await epicService.createManualEpic(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Epic created successfully',
    data: { epic },
  });
});

const updateEpic = asyncHandler(async (req, res) => {
  const epic = await epicService.updateEpic(
    req.project._id,
    req.params.epicId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Epic updated successfully',
    data: { epic },
  });
});

const approveEpic = asyncHandler(async (req, res) => {
  const [epic] = await epicService.approveOrRejectEpics(
    req.project._id,
    [req.params.epicId],
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Epic ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { epic },
  });
});

const bulkApproveEpics = asyncHandler(async (req, res) => {
  const epics = await epicService.approveOrRejectEpics(
    req.project._id,
    req.body.epicIds,
    req.user._id,
    req.body.action
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Epics ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { epics },
  });
});

const deleteEpic = asyncHandler(async (req, res) => {
  const result = await epicService.deleteEpic(req.project._id, req.params.epicId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Epic deleted successfully',
    data: result,
  });
});

module.exports = {
  listEpics,
  generateEpics,
  regenerateEpics,
  createEpic,
  updateEpic,
  approveEpic,
  bulkApproveEpics,
  deleteEpic,
};
