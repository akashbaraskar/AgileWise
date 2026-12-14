const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const projectService = require('../services/projectService');
const visionGenerationService = require('../services/ai/visionGenerationService');

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project created successfully',
    data: { project },
  });
});

const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listUserProjects(req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Projects fetched successfully',
    data: { projects },
    meta: { total: projects.length },
  });
});

const getProjectDetails = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectDetails(
    req.project,
    req.projectMember,
    req.permissions
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project details fetched successfully',
    data: { project },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.project, req.body, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project updated successfully',
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project deleted successfully',
    data: result,
  });
});

const listMembers = asyncHandler(async (req, res) => {
  const members = await projectService.listProjectMembers(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project members fetched successfully',
    data: { members },
    meta: { total: members.length },
  });
});

const addMember = asyncHandler(async (req, res) => {
  const member = await projectService.addProjectMember(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project member added successfully',
    data: { member },
  });
});

const updateMemberRole = asyncHandler(async (req, res) => {
  const member = await projectService.updateProjectMemberRole(
    req.project._id,
    req.params.memberId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Member role updated successfully',
    data: { member },
  });
});

const removeMember = asyncHandler(async (req, res) => {
  const result = await projectService.removeProjectMember(
    req.project._id,
    req.params.memberId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project member removed successfully',
    data: result,
  });
});

const generateVision = asyncHandler(async (req, res) => {
  const result = await visionGenerationService.generateProductVision(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product vision generated successfully',
    data: result,
  });
});

const approveVision = asyncHandler(async (req, res) => {
  const project = await projectService.approveProjectVision(
    req.project,
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message:
      req.body?.action === 'changes_requested'
        ? 'Product vision marked for revision'
        : 'Product vision approved successfully',
    data: { project },
  });
});

module.exports = {
  createProject,
  listProjects,
  getProjectDetails,
  updateProject,
  generateVision,
  approveVision,
  deleteProject,
  listMembers,
  addMember,
  updateMemberRole,
  removeMember,
};
