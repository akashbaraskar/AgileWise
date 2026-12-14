const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { ProjectPlan } = require('../models/ProjectPlan');
const { TeamRecommendation } = require('../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');
const { ROLES, resolveEffectivePermissions } = require('../utils/permissions');
const { sectionDataValidators } = require('../validators/projectPlanValidator');
const {
  generateFullProjectPlan,
  flagDownstreamArtifactsForPlanChange,
  syncProjectVisionFields,
} = require('./ai/projectPlanGenerationService');
const projectService = require('./projectService');

/**
 * Phase 1: Creates a project from ONLY name and description, then invokes Gemini AI
 * to generate the full Project Plan, Team Recommendation, and Technology Stack.
 * Cleans up the newly created project shell if AI generation fails so retry is seamless.
 */
async function createProjectAndGeneratePlan(userId, { name, description, key }) {
  const createdProject = await projectService.createProject(userId, {
    name,
    description,
    key,
  });

  const projectDoc = await Project.findById(createdProject._id);
  const membership = await ProjectMember.findOne({
    projectId: projectDoc._id,
    userId,
  });

  try {
    const generated = await generateFullProjectPlan(projectDoc, userId, {
      confirmOverwrite: true,
    });

    const refreshedProject = await Project.findById(projectDoc._id);
    return {
      project: {
        ...refreshedProject.toJSON(),
        myRole: membership.role,
        permissions: resolveEffectivePermissions(membership.role, membership.customPermissions),
      },
      plan: generated.plan,
      team: generated.team,
      technology: generated.technology,
      log: generated.log,
    };
  } catch (err) {
    // Remove empty shell so failed AI calls don't leave orphaned empty projects
    await projectService.deleteProject(projectDoc._id);
    throw err;
  }
}

async function getProjectPlanBundle(projectId) {
  const [plan, team, technology, recentLogs] = await Promise.all([
    ProjectPlan.findOne({ projectId })
      .populate('approvedBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean(),
    TeamRecommendation.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    AIGenerationLog.find({
      projectId,
      stage: { $in: ['project_plan_generation', 'project_plan_section_regeneration'] },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    plan,
    team,
    technology,
    recentLogs,
  };
}

async function updateProjectPlanSection(project, userId, { section, data }) {
  const validator = sectionDataValidators[section];
  if (!validator) {
    throw new AppError(`Unsupported plan section "${section}"`, 400, 'INVALID_SECTION');
  }

  const parsed = validator.safeParse(data);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || section,
      message: issue.message,
    }));
    throw new AppError('Invalid project plan section data', 400, 'VALIDATION_ERROR', details);
  }

  let plan = await ProjectPlan.findOne({ projectId: project._id });
  if (!plan) {
    throw new AppError('Project plan has not been generated yet', 404, 'PLAN_NOT_FOUND');
  }

  const cleanData = parsed.data;

  if (
    ['product_vision', 'problem_solution', 'target_users', 'business_goals', 'scope_outcomes'].includes(
      section
    )
  ) {
    for (const [k, v] of Object.entries(cleanData)) {
      plan.vision[k] = v;
    }
    plan.markModified('vision');
    syncProjectVisionFields(project, plan.vision, userId);
    await project.save();
  } else if (section === 'architecture') {
    plan.architecture = cleanData;
    plan.markModified('architecture');
  } else if (section === 'timeline_risks') {
    plan.timeline = cleanData;
    plan.markModified('timeline');
  } else if (section === 'team_recommendation') {
    await TeamRecommendation.findOneAndUpdate(
      { projectId: project._id },
      {
        $set: {
          projectPlanId: plan._id,
          recommendedTeamSize: cleanData.recommendedTeamSize,
          teamSizeRationale: cleanData.teamSizeRationale,
          roles: cleanData.roles,
          isEdited: true,
          updatedBy: userId,
        },
      },
      { upsert: true }
    );
  } else if (section === 'technology_stack') {
    await TechnologyRecommendation.findOneAndUpdate(
      { projectId: project._id },
      {
        $set: {
          projectPlanId: plan._id,
          stackRationale: cleanData.stackRationale,
          technologies: cleanData.technologies,
          isEdited: true,
          updatedBy: userId,
        },
      },
      { upsert: true }
    );
  }

  if (plan.generationStatus === 'generated') {
    plan.generationStatus = 'edited';
  }
  if (!plan.editedSections.includes(section)) {
    plan.editedSections.push(section);
  }
  plan.updatedBy = userId;
  await plan.save();

  await flagDownstreamArtifactsForPlanChange(project._id);

  return getProjectPlanBundle(project._id);
}

async function approveOrRejectProjectPlan(project, userId, action = 'approve') {
  const plan = await ProjectPlan.findOne({ projectId: project._id });
  if (!plan) {
    throw new AppError('Generate the project plan before approving it', 404, 'PLAN_NOT_FOUND');
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  plan.approvalStatus = nextStatus;
  plan.approvedBy = nextStatus === 'approved' ? userId : null;
  plan.approvedAt = nextStatus === 'approved' ? now : null;
  plan.updatedBy = userId;
  await plan.save();

  return getProjectPlanBundle(project._id);
}

module.exports = {
  createProjectAndGeneratePlan,
  getProjectPlanBundle,
  updateProjectPlanSection,
  approveOrRejectProjectPlan,
};
