const mongoose = require('mongoose');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { resolveEffectivePermissions } = require('../utils/permissions');

/**
 * Verifies the project exists and the authenticated user belongs to it.
 * Attaches req.project, req.projectMember, and req.permissions.
 */
const requireProjectMember = asyncHandler(async (req, _res, next) => {
  const { projectId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return next(new AppError('Invalid project identifier', 400, 'INVALID_IDENTIFIER'));
  }

  const project = await Project.findById(projectId);
  if (!project) {
    return next(new AppError('Project not found', 404, 'PROJECT_NOT_FOUND'));
  }

  const membership = await ProjectMember.findOne({
    projectId,
    userId: req.user._id,
  });

  if (!membership) {
    return next(new AppError('You do not have access to this project', 403, 'FORBIDDEN'));
  }

  req.project = project;
  req.projectMember = membership;
  req.permissions = resolveEffectivePermissions(membership.role, membership.customPermissions);
  return next();
});

/**
 * Enforces capability-based permissions resolved by requireProjectMember.
 * @param {...string} requiredPermissions
 */
function authorize(...requiredPermissions) {
  return function checkPermissions(req, _res, next) {
    const permissions = req.permissions || [];
    const hasAll = requiredPermissions.every((perm) => permissions.includes(perm));

    if (!hasAll) {
      return next(
        new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN')
      );
    }

    return next();
  };
}

module.exports = { requireProjectMember, authorize };
