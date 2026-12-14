const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const acceptanceCriteriaService = require('../services/acceptanceCriteriaService');
const acceptanceCriteriaGenerationService = require('../services/ai/acceptanceCriteriaGenerationService');

const listCriteria = asyncHandler(async (req, res) => {
  const result = await acceptanceCriteriaService.listProjectCriteria(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Acceptance criteria fetched successfully',
    data: result,
    meta: { total: result.criteria.length },
  });
});

const listCriteriaByStory = asyncHandler(async (req, res) => {
  const result = await acceptanceCriteriaService.listCriteriaByStory(
    req.project._id,
    req.params.storyId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Story acceptance criteria fetched successfully',
    data: result,
  });
});

const generateCriteria = asyncHandler(async (req, res) => {
  const result = await acceptanceCriteriaGenerationService.generateAcceptanceCriteria(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Acceptance criteria generated successfully',
    data: result,
  });
});

const regenerateCriteria = asyncHandler(async (req, res) => {
  const result = await acceptanceCriteriaGenerationService.generateAcceptanceCriteria(
    req.project,
    req.user._id,
    {
      storyIds: req.body?.storyIds || [],
      mode: req.body?.mode || 'replace_unapproved',
      confirmReplace: Boolean(req.body?.confirmReplace),
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Acceptance criteria regenerated successfully',
    data: result,
  });
});

const createCriterion = asyncHandler(async (req, res) => {
  const criterion = await acceptanceCriteriaService.createManualCriteria(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Acceptance criterion created successfully',
    data: { criterion },
  });
});

const updateCriterion = asyncHandler(async (req, res) => {
  const criterion = await acceptanceCriteriaService.updateCriterion(
    req.project._id,
    req.params.criteriaId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Acceptance criterion updated successfully',
    data: { criterion },
  });
});

const approveCriterion = asyncHandler(async (req, res) => {
  const [criterion] = await acceptanceCriteriaService.approveOrRejectCriteria(
    req.project._id,
    [req.params.criteriaId],
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Acceptance criterion ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { criterion },
  });
});

const bulkApproveCriteria = asyncHandler(async (req, res) => {
  const criteria = await acceptanceCriteriaService.approveOrRejectCriteria(
    req.project._id,
    req.body.criteriaIds,
    req.user._id,
    req.body.action
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Acceptance criteria ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { criteria },
  });
});

const deleteCriterion = asyncHandler(async (req, res) => {
  const result = await acceptanceCriteriaService.deleteCriterion(
    req.project._id,
    req.params.criteriaId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Acceptance criterion deleted successfully',
    data: result,
  });
});

module.exports = {
  listCriteria,
  listCriteriaByStory,
  generateCriteria,
  regenerateCriteria,
  createCriterion,
  updateCriterion,
  approveCriterion,
  bulkApproveCriteria,
  deleteCriterion,
};
