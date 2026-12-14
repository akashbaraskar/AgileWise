const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const requirementService = require('../services/requirementService');
const requirementSuggestionService = require('../services/ai/requirementSuggestionService');

const suggestRequirements = asyncHandler(async (req, res) => {
  const result = await requirementSuggestionService.generateRequirementSuggestions(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement suggestions generated successfully',
    data: result,
  });
});

const regenerateRequirements = asyncHandler(async (req, res) => {
  const result = await requirementSuggestionService.generateRequirementSuggestions(
    req.project,
    req.user._id,
    {
      mode: req.body?.mode || 'replace_unapproved',
      confirmReplace: Boolean(req.body?.confirmReplace),
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement suggestions regenerated successfully',
    data: result,
  });
});

const approveRequirement = asyncHandler(async (req, res) => {
  const [requirement] = await requirementService.approveOrRejectRequirements(
    req.project._id,
    [req.params.reqId],
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Requirement ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { requirement },
  });
});

const bulkApproveRequirements = asyncHandler(async (req, res) => {
  const requirements = await requirementService.approveOrRejectRequirements(
    req.project._id,
    req.body.requirementIds,
    req.user._id,
    req.body.action
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Requirements ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { requirements },
  });
});

const createRequirement = asyncHandler(async (req, res) => {
  const requirement = await requirementService.createRequirement(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Requirement submitted successfully',
    data: { requirement },
  });
});

const listRequirements = asyncHandler(async (req, res) => {
  const result = await requirementService.listRequirements(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirements fetched successfully',
    data: { requirements: result.requirements },
    meta: result.meta,
  });
});

const getRequirementById = asyncHandler(async (req, res) => {
  const requirement = await requirementService.getRequirementById(
    req.project._id,
    req.params.reqId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement fetched successfully',
    data: { requirement },
  });
});

const updateRequirement = asyncHandler(async (req, res) => {
  const requirement = await requirementService.updateRequirement(
    req.project._id,
    req.params.reqId,
    req.user,
    req.projectMember,
    req.permissions,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement updated successfully',
    data: { requirement },
  });
});

const deleteRequirement = asyncHandler(async (req, res) => {
  const result = await requirementService.deleteRequirement(
    req.project._id,
    req.params.reqId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Requirement deleted successfully',
    data: result,
  });
});

module.exports = {
  createRequirement,
  suggestRequirements,
  regenerateRequirements,
  approveRequirement,
  bulkApproveRequirements,
  listRequirements,
  getRequirementById,
  updateRequirement,
  deleteRequirement,
};
