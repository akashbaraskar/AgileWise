const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const projectPlanService = require('../services/projectPlanService');
const {
  generateFullProjectPlan,
  regeneratePlanSection,
} = require('../services/ai/projectPlanGenerationService');

const createProjectWithAiPlan = asyncHandler(async (req, res) => {
  const result = await projectPlanService.createProjectAndGeneratePlan(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project created and AI project plan generated successfully',
    data: result,
  });
});

const getProjectPlan = asyncHandler(async (req, res) => {
  const bundle = await projectPlanService.getProjectPlanBundle(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project plan fetched successfully',
    data: bundle,
  });
});

const generateProjectPlan = asyncHandler(async (req, res) => {
  const result = await generateFullProjectPlan(req.project, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project plan generated successfully',
    data: result,
  });
});

const regenerateProjectPlanSection = asyncHandler(async (req, res) => {
  const result = await regeneratePlanSection(req.project, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project plan section regenerated successfully',
    data: result,
  });
});

const updateProjectPlanSection = asyncHandler(async (req, res) => {
  const bundle = await projectPlanService.updateProjectPlanSection(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project plan section updated successfully',
    data: bundle,
  });
});

const approveProjectPlan = asyncHandler(async (req, res) => {
  const bundle = await projectPlanService.approveOrRejectProjectPlan(
    req.project,
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Project plan ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: bundle,
  });
});

module.exports = {
  createProjectWithAiPlan,
  getProjectPlan,
  generateProjectPlan,
  regenerateProjectPlanSection,
  updateProjectPlanSection,
  approveProjectPlan,
};
