const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const developmentService = require('../services/developmentService');
const storyWorkflowService = require('../services/storyWorkflowService');

const getWorkspace = asyncHandler(async (req, res) => {
  const data = await developmentService.getDevelopmentWorkspace(req.project._id, {
    sprintId: req.query?.sprintId || null,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Development workspace loaded',
    data,
  });
});

const startDevelopment = asyncHandler(async (req, res) => {
  const data = await developmentService.startDevelopment(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: data.resumed
      ? 'Resumed active sprint development'
      : 'Development started and active sprint activated',
    data,
  });
});

const resumeDevelopment = asyncHandler(async (req, res) => {
  const data = await developmentService.resumeDevelopment(req.project._id, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Resumed active sprint development',
    data,
  });
});

const getActiveSprint = asyncHandler(async (req, res) => {
  const data = await developmentService.getActiveSprint(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Active sprint details fetched',
    data,
  });
});

const getDevelopmentProgress = asyncHandler(async (req, res) => {
  const data = await developmentService.getDevelopmentProgress(req.project._id, {
    sprintId: req.query?.sprintId || null,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Development progress calculated',
    data,
  });
});

const completeProject = asyncHandler(async (req, res) => {
  const data = await developmentService.completeProject(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project marked as completed',
    data,
  });
});

const initializeWorkspace = asyncHandler(async (req, res) => {
  const data = await developmentService.initializeDevelopmentWorkspace(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project structure initialized from planned technology stack',
    data,
  });
});

const updateWorkspace = asyncHandler(async (req, res) => {
  const data = await developmentService.updateDevelopmentWorkspace(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Development workspace updated',
    data,
  });
});

const updateModule = asyncHandler(async (req, res) => {
  const data = await developmentService.updateDevelopmentModule(
    req.project._id,
    req.params.moduleId,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Development module updated',
    data,
  });
});

const validateBuild = asyncHandler(async (req, res) => {
  const data = await developmentService.validateDevelopmentBuild(
    req.project._id,
    req.user._id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Build validation completed',
    data,
  });
});

const completeDevelopment = asyncHandler(async (req, res) => {
  const data = await developmentService.completeDevelopmentStage(
    req.project._id,
    req.user._id,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Development stage marked complete and ready for QA',
    data,
  });
});

const getDevelopmentStories = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.getSprintDevelopmentStories(req.project._id, {
    sprintId: req.query?.sprintId || null,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint development stories loaded',
    data,
  });
});

const getStoryDevelopmentDetails = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.getStoryDevelopmentDetails(
    req.project._id,
    req.params.storyId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User story development details loaded',
    data,
  });
});

const startStoryDevelopment = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.startStoryDevelopment(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Development started on ${data.story.code}`,
    data,
  });
});

const updateStoryDevelopmentStatus = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.updateStoryDevelopmentStatus(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Development status updated for ${data.story.code}`,
    data,
  });
});

const assignStoryDeveloper = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.assignStoryDeveloper(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Developer assignment updated for ${data.story.code}`,
    data,
  });
});

const updateStoryChecklist = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.updateStoryChecklist(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Development checklist updated for ${data.story.code}`,
    data,
  });
});

const addStoryNote = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.addStoryImplementationNote(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: `Implementation note added to ${data.story.code}`,
    data,
  });
});

const updateStoryProgress = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.updateStoryProgressMeta(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Development progress updated for ${data.story.code}`,
    data,
  });
});

const verifyStoryQa = asyncHandler(async (req, res) => {
  const data = await storyWorkflowService.verifyStoryQa(
    req.project._id,
    req.params.storyId,
    req.projectMember,
    req.body || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `QA status updated for ${data.story.code}`,
    data,
  });
});

module.exports = {
  getWorkspace,
  startDevelopment,
  resumeDevelopment,
  getActiveSprint,
  getDevelopmentProgress,
  completeProject,
  initializeWorkspace,
  updateWorkspace,
  updateModule,
  validateBuild,
  completeDevelopment,
  getDevelopmentStories,
  getStoryDevelopmentDetails,
  startStoryDevelopment,
  updateStoryDevelopmentStatus,
  assignStoryDeveloper,
  updateStoryChecklist,
  addStoryNote,
  updateStoryProgress,
  verifyStoryQa,
};
