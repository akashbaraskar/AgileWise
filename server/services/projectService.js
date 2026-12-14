const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { ProjectPlan } = require('../models/ProjectPlan');
const { TeamRecommendation } = require('../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { Requirement } = require('../models/Requirement');
const { AiAnalysis } = require('../models/AiAnalysis');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { ProductBacklog } = require('../models/ProductBacklog');
const { SprintPlan } = require('../models/SprintPlan');
const { TeamCapacity } = require('../models/TeamCapacity');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskAllocation } = require('../models/TaskAllocation');
const { TaskComment } = require('../models/TaskComment');
const { TaskActivity } = require('../models/TaskActivity');
const { TaskBlocker } = require('../models/TaskBlocker');
const { SprintAnalysis } = require('../models/SprintAnalysis');
const { TaskReallocationRecommendation } = require('../models/TaskReallocationRecommendation');
const { SprintReview } = require('../models/SprintReview');
const { TestCase } = require('../models/TestCase');
const { Bug } = require('../models/Bug');
const { ChangeRequest } = require('../models/ChangeRequest');
const { AnalyticsSnapshot } = require('../models/AnalyticsSnapshot');
const { ProjectAnalysis } = require('../models/ProjectAnalysis');
const { ProjectRisk } = require('../models/ProjectRisk');
const { StakeholderFeedback } = require('../models/StakeholderFeedback');
const { ProjectReport } = require('../models/ProjectReport');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const { DevelopmentWorkspace } = require('../models/DevelopmentWorkspace');
const { DevelopmentGuide } = require('../models/DevelopmentGuide');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { ROLES, resolveEffectivePermissions } = require('../utils/permissions');

function buildVisionObject(payload, userId) {
  const source = payload.vision ? { ...payload, ...payload.vision } : payload;
  const hasVision = Boolean(
    source.productVision ||
      source.problemStatement ||
      source.targetUsers ||
      source.businessGoals
  );
  return {
    productVision: source.productVision || '',
    problemStatement: source.problemStatement || '',
    targetUsers: source.targetUsers || '',
    businessGoals: source.businessGoals || '',
    projectScope: source.projectScope || '',
    expectedOutcomes: source.expectedOutcomes || '',
    constraints: source.constraints || '',
    additionalContext: source.additionalContext || '',
    updatedAt: hasVision ? new Date() : null,
    updatedBy: hasVision ? userId : null,
  };
}

async function generateUniqueProjectKey(name) {
  const initials = String(name || 'PRJ')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 5);
  const base = initials.length >= 2 ? initials : 'PRJ';
  for (let i = 0; i < 20; i += 1) {
    const candidate = i === 0 ? base : `${base.slice(0, 7)}${i}`;
    const exists = await Project.exists({ key: candidate });
    if (!exists) return candidate;
  }
  return `P${Date.now().toString(36).toUpperCase().slice(-7)}`;
}

/**
 * Creates a project (with optional or full product vision) and assigns creator as project_owner.
 */
async function createProject(userId, payload) {
  const normalizedKey = payload.key
    ? payload.key.toUpperCase()
    : await generateUniqueProjectKey(payload.name);

  const existing = await Project.findOne({ key: normalizedKey });
  if (existing) {
    throw new AppError(`Project key "${normalizedKey}" is already in use`, 409, 'DUPLICATE_PROJECT_KEY');
  }

  const vision = buildVisionObject(payload, userId);
  const now = vision.updatedAt ? new Date() : null;

  const project = await Project.create({
    name: payload.name,
    key: normalizedKey,
    description: payload.description || '',
    vision,
    workflowMeta: {
      visionUpdatedAt: now,
    },
    ownerId: userId,
  });

  try {
    const membership = await ProjectMember.create({
      projectId: project._id,
      userId,
      role: ROLES.PROJECT_OWNER,
      invitedBy: userId,
    });

    return {
      ...project.toJSON(),
      myRole: membership.role,
      permissions: resolveEffectivePermissions(membership.role, membership.customPermissions),
    };
  } catch (err) {
    await Project.findByIdAndDelete(project._id);
    throw err;
  }
}

/**
 * Lists all projects where the given user is a member, along with their role and permissions.
 */
async function listUserProjects(userId) {
  const memberships = await ProjectMember.find({ userId })
    .populate('projectId')
    .sort({ updatedAt: -1 });

  return memberships
    .filter((m) => m.projectId)
    .map((m) => ({
      ...m.projectId.toJSON(),
      myRole: m.role,
      permissions: resolveEffectivePermissions(m.role, m.customPermissions),
    }))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

/**
 * Builds the detailed project payload including member count and caller's resolved role/permissions.
 */
async function getProjectDetails(project, membership, permissions) {
  const memberCount = await ProjectMember.countDocuments({ projectId: project._id });
  return {
    ...project.toJSON(),
    memberCount,
    myRole: membership.role,
    permissions,
  };
}

/**
 * Updates mutable project metadata, vision, and settings.
 * Flags downstream AI artifacts for review when vision fields change after epic generation.
 */
async function updateProject(project, updates, userId = null) {
  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  if (updates.status !== undefined) project.status = updates.status;
  if (updates.settings?.defaultSprintLengthDays !== undefined) {
    project.settings.defaultSprintLengthDays = updates.settings.defaultSprintLengthDays;
  }

  const visionFields = [
    'productVision',
    'problemStatement',
    'targetUsers',
    'businessGoals',
    'projectScope',
    'expectedOutcomes',
    'constraints',
    'additionalContext',
  ];
  let visionChanged = false;
  if (!project.vision) project.vision = {};
  for (const field of visionFields) {
    if (updates[field] !== undefined && updates[field] !== project.vision[field]) {
      project.vision[field] = updates[field];
      visionChanged = true;
    }
  }

  if (visionChanged) {
    const now = new Date();
    project.vision.updatedAt = now;
    if (userId) project.vision.updatedBy = userId;
    if (!project.workflowMeta) project.workflowMeta = {};
    project.workflowMeta.visionUpdatedAt = now;
    if (project.workflowMeta.visionApprovalStatus === 'approved') {
      project.workflowMeta.visionApprovalStatus = 'pending_review';
    }

    const reason = 'Product vision updated — review or regenerate downstream artifacts.';
    await Promise.all([
      Epic.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
      UserStory.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
      AcceptanceCriteria.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
      BacklogItem.updateMany({ projectId: project._id }, { $set: { needsReview: true, needsReviewReason: reason } }),
    ]);
  }

  await project.save();
  return project.toJSON();
}

/**
 * Deletes a project and all its scoped records.
 */
async function deleteProject(projectId) {
  await Promise.all([
    ProjectMember.deleteMany({ projectId }),
    ProjectPlan.deleteMany({ projectId }),
    TeamRecommendation.deleteMany({ projectId }),
    TechnologyRecommendation.deleteMany({ projectId }),
    Requirement.deleteMany({ projectId }),
    AiAnalysis.deleteMany({ projectId }),
    Epic.deleteMany({ projectId }),
    UserStory.deleteMany({ projectId }),
    AcceptanceCriteria.deleteMany({ projectId }),
    BacklogItem.deleteMany({ projectId }),
    ProductBacklog.deleteMany({ projectId }),
    SprintPlan.deleteMany({ projectId }),
    TeamCapacity.deleteMany({ projectId }),
    Sprint.deleteMany({ projectId }),
    Task.deleteMany({ projectId }),
    TaskAllocation.deleteMany({ projectId }),
    TaskComment.deleteMany({ projectId }),
    TaskActivity.deleteMany({ projectId }),
    TaskBlocker.deleteMany({ projectId }),
    SprintAnalysis.deleteMany({ projectId }),
    TaskReallocationRecommendation.deleteMany({ projectId }),
    SprintReview.deleteMany({ projectId }),
    TestCase.deleteMany({ projectId }),
    Bug.deleteMany({ projectId }),
    ChangeRequest.deleteMany({ projectId }),
    AnalyticsSnapshot.deleteMany({ projectId }),
    ProjectAnalysis.deleteMany({ projectId }),
    ProjectRisk.deleteMany({ projectId }),
    StakeholderFeedback.deleteMany({ projectId }),
    ProjectReport.deleteMany({ projectId }),
    DevelopmentWorkspace.deleteMany({ projectId }),
    DevelopmentGuide.deleteMany({ projectId }),
    AIGenerationLog.deleteMany({ projectId }),
  ]);
  await Project.findByIdAndDelete(projectId);
  return { deletedProjectId: projectId };
}

/**
 * Lists all members of a project with populated user info.
 */
async function listProjectMembers(projectId) {
  const members = await ProjectMember.find({ projectId })
    .populate('userId', 'name email avatarUrl isActive')
    .populate('invitedBy', 'name email')
    .sort({ joinedAt: 1 });

  return members.map((member) => ({
    ...member.toJSON(),
    permissions: resolveEffectivePermissions(member.role, member.customPermissions),
  }));
}

/**
 * Invites an existing registered user to a project with the specified role.
 */
async function addProjectMember(projectId, invitedById, { email, role }) {
  const targetUser = await User.findOne({ email });
  if (!targetUser || !targetUser.isActive) {
    throw new AppError('No active registered user found with that email', 404, 'USER_NOT_FOUND');
  }

  const existing = await ProjectMember.findOne({ projectId, userId: targetUser._id });
  if (existing) {
    throw new AppError('User is already a member of this project', 409, 'ALREADY_MEMBER');
  }

  const member = await ProjectMember.create({
    projectId,
    userId: targetUser._id,
    role,
    invitedBy: invitedById,
  });

  await member.populate('userId', 'name email avatarUrl isActive');
  await member.populate('invitedBy', 'name email');

  return {
    ...member.toJSON(),
    permissions: resolveEffectivePermissions(member.role, member.customPermissions),
  };
}

/**
 * Ensures a project retains at least one project_owner before demotion or removal.
 */
async function ensureNotLastProjectOwner(projectId, member) {
  if (member.role !== ROLES.PROJECT_OWNER) {
    return;
  }
  const ownerCount = await ProjectMember.countDocuments({
    projectId,
    role: ROLES.PROJECT_OWNER,
  });
  if (ownerCount <= 1) {
    throw new AppError(
      'Project must retain at least one Project Owner',
      400,
      'LAST_OWNER_REQUIRED'
    );
  }
}

/**
 * Updates a member's project role.
 */
async function updateProjectMemberRole(projectId, memberId, { role }) {
  const member = await ProjectMember.findOne({ _id: memberId, projectId });
  if (!member) {
    throw new AppError('Project member not found', 404, 'MEMBER_NOT_FOUND');
  }

  if (role !== ROLES.PROJECT_OWNER) {
    await ensureNotLastProjectOwner(projectId, member);
  }

  member.role = role;
  await member.save();
  await member.populate('userId', 'name email avatarUrl isActive');
  await member.populate('invitedBy', 'name email');

  return {
    ...member.toJSON(),
    permissions: resolveEffectivePermissions(member.role, member.customPermissions),
  };
}

/**
 * Removes a member from a project.
 */
async function removeProjectMember(projectId, memberId) {
  const member = await ProjectMember.findOne({ _id: memberId, projectId });
  if (!member) {
    throw new AppError('Project member not found', 404, 'MEMBER_NOT_FOUND');
  }

  await ensureNotLastProjectOwner(projectId, member);
  await ProjectMember.findByIdAndDelete(member._id);
  return { removedMemberId: memberId };
}

async function approveProjectVision(project, userId, action = 'approve') {
  if (!project.workflowMeta) project.workflowMeta = {};
  const nextStatus = action === 'changes_requested' ? 'changes_requested' : 'approved';
  project.workflowMeta.visionApprovalStatus = nextStatus;
  project.workflowMeta.visionApprovedAt = nextStatus === 'approved' ? new Date() : null;
  project.workflowMeta.visionApprovedBy = nextStatus === 'approved' ? userId : null;
  await project.save();
  return project.toJSON();
}

module.exports = {
  createProject,
  listUserProjects,
  getProjectDetails,
  updateProject,
  approveProjectVision,
  deleteProject,
  listProjectMembers,
  addProjectMember,
  updateProjectMemberRole,
  removeProjectMember,
};
