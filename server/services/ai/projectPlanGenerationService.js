const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TeamRecommendation, TEAM_ROLE_CATEGORIES } = require('../../models/TeamRecommendation');
const {
  TechnologyRecommendation,
  TECH_CATEGORIES,
} = require('../../models/TechnologyRecommendation');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const { Sprint } = require('../../models/Sprint');
const { Task } = require('../../models/Task');
const AppError = require('../../utils/AppError');
const {
  fullProjectPlanResponseSchema,
  projectPlanVisionSchema,
  teamRecommendationSchema,
  technologyRecommendationSchema,
  architectureRecommendationSchema,
  timelineRecommendationSchema,
} = require('../../validators/workflowAiSchemas');
const {
  PROJECT_PLAN_SYSTEM_INSTRUCTION,
  buildFullProjectPlanPrompt,
  buildSectionRegenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const VISION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'productVisionStatement',
    'problemStatement',
    'proposedSolution',
    'productObjectives',
    'targetUsers',
    'userPersonas',
    'businessGoals',
    'expectedOutcomes',
    'projectScope',
    'outOfScopeItems',
    'keyAssumptions',
    'constraints',
  ],
  properties: {
    productVisionStatement: { type: Type.STRING },
    problemStatement: { type: Type.STRING },
    proposedSolution: { type: Type.STRING },
    productObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
    targetUsers: { type: Type.STRING },
    userPersonas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'role', 'goals', 'painPoints'],
        properties: {
          name: { type: Type.STRING },
          role: { type: Type.STRING },
          goals: { type: Type.STRING },
          painPoints: { type: Type.STRING },
        },
      },
    },
    businessGoals: { type: Type.ARRAY, items: { type: Type.STRING } },
    expectedOutcomes: { type: Type.STRING },
    projectScope: { type: Type.STRING },
    outOfScopeItems: { type: Type.ARRAY, items: { type: Type.STRING } },
    keyAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

const TEAM_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['recommendedTeamSize', 'teamSizeRationale', 'roles'],
  properties: {
    recommendedTeamSize: { type: Type.INTEGER },
    teamSizeRationale: { type: Type.STRING },
    roles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['roleName', 'category', 'count', 'responsibilities', 'requiredSkills'],
        properties: {
          roleName: { type: Type.STRING },
          category: { type: Type.STRING, enum: TEAM_ROLE_CATEGORIES },
          count: { type: Type.INTEGER },
          responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
          requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  },
};

const TECH_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['stackRationale', 'technologies'],
  properties: {
    stackRationale: { type: Type.STRING },
    technologies: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['category', 'technologyName', 'purpose', 'suitabilityReason', 'alternatives'],
        properties: {
          category: { type: Type.STRING, enum: TECH_CATEGORIES },
          technologyName: { type: Type.STRING },
          purpose: { type: Type.STRING },
          suitabilityReason: { type: Type.STRING },
          alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  },
};

const ARCH_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'architectureStyle',
    'majorModules',
    'systemComponents',
    'dataFlowOverview',
    'externalIntegrations',
    'securityConsiderations',
    'scalabilityConsiderations',
  ],
  properties: {
    architectureStyle: { type: Type.STRING },
    majorModules: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'responsibility'],
        properties: {
          name: { type: Type.STRING },
          responsibility: { type: Type.STRING },
        },
      },
    },
    systemComponents: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'description'],
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
        },
      },
    },
    dataFlowOverview: { type: Type.STRING },
    externalIntegrations: { type: Type.ARRAY, items: { type: Type.STRING } },
    securityConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
    scalabilityConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

const TIMELINE_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'estimatedDuration',
    'assumptions',
    'milestones',
    'phases',
    'technicalRisks',
    'dependencies',
  ],
  properties: {
    estimatedDuration: { type: Type.STRING },
    assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    milestones: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'targetWeek', 'deliverables'],
        properties: {
          name: { type: Type.STRING },
          targetWeek: { type: Type.STRING },
          deliverables: { type: Type.STRING },
        },
      },
    },
    phases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['phaseName', 'duration', 'focus'],
        properties: {
          phaseName: { type: Type.STRING },
          duration: { type: Type.STRING },
          focus: { type: Type.STRING },
        },
      },
    },
    technicalRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['risk', 'severity', 'mitigation'],
        properties: {
          risk: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          mitigation: { type: Type.STRING },
        },
      },
    },
    dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

const FULL_PLAN_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['vision', 'team', 'technology', 'architecture', 'timeline'],
  properties: {
    vision: VISION_GEMINI_SCHEMA,
    team: TEAM_GEMINI_SCHEMA,
    technology: TECH_GEMINI_SCHEMA,
    architecture: ARCH_GEMINI_SCHEMA,
    timeline: TIMELINE_GEMINI_SCHEMA,
  },
};

function syncProjectVisionFields(project, visionPayload, userId) {
  project.vision = {
    productVision: visionPayload.productVisionStatement || '',
    problemStatement: visionPayload.problemStatement || '',
    targetUsers: visionPayload.targetUsers || '',
    businessGoals: Array.isArray(visionPayload.businessGoals)
      ? visionPayload.businessGoals.join('; ')
      : visionPayload.businessGoals || '',
    projectScope: visionPayload.projectScope || '',
    expectedOutcomes: visionPayload.expectedOutcomes || '',
    constraints: Array.isArray(visionPayload.constraints)
      ? visionPayload.constraints.join('; ')
      : visionPayload.constraints || '',
    additionalContext: Array.isArray(visionPayload.keyAssumptions)
      ? `Assumptions: ${visionPayload.keyAssumptions.join('; ')}`
      : '',
    updatedAt: new Date(),
    updatedBy: userId,
  };
  if (!project.workflowMeta) project.workflowMeta = {};
  project.workflowMeta.visionUpdatedAt = new Date();
}

async function flagDownstreamArtifactsForPlanChange(projectId) {
  const reason =
    'Project plan was updated or regenerated — review affected downstream artifacts.';
  await Promise.all([
    Requirement.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
    Epic.updateMany({ projectId }, { $set: { needsReview: true, needsReviewReason: reason } }),
    UserStory.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
    AcceptanceCriteria.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
    BacklogItem.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
    Sprint.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
    Task.updateMany(
      { projectId },
      { $set: { needsReview: true, needsReviewReason: reason } }
    ),
  ]);
}

/**
 * Generates or regenerates the complete Project Plan (Vision, Team, Tech Stack, Architecture, Timeline).
 * Requires explicit confirmation if overwriting developer-edited or approved plan data.
 */
async function generateFullProjectPlan(project, userId, { confirmOverwrite = false } = {}) {
  const [existingPlan, existingTeam, existingTech] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }),
    TeamRecommendation.findOne({ projectId: project._id }),
    TechnologyRecommendation.findOne({ projectId: project._id }),
  ]);

  const hasProtectedEdits =
    existingPlan &&
    (existingPlan.approvalStatus === 'approved' ||
      (existingPlan.editedSections && existingPlan.editedSections.length > 0) ||
      existingTeam?.isEdited ||
      existingTech?.isEdited);

  if (hasProtectedEdits && !confirmOverwrite) {
    throw new AppError(
      'Explicit confirmation is required before regenerating an edited or approved project plan.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const prompt = buildFullProjectPlanPrompt({
    name: project.name,
    description: project.description,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'project_plan_generation',
    scopeKey: 'project',
    systemInstruction: PROJECT_PLAN_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: FULL_PLAN_GEMINI_SCHEMA,
    zodSchema: fullProjectPlanResponseSchema,
    contextLabel: 'Project plan generation',
    inputSummary: { name: project.name, descriptionLength: (project.description || '').length },
    testContext: { projectId: String(project._id), name: project.name, description: project.description },
    persistFn: async (validated, log) => {
      const plan = await ProjectPlan.findOneAndUpdate(
        { projectId: project._id },
        {
          $set: {
            vision: validated.vision,
            architecture: validated.architecture,
            timeline: validated.timeline,
            generationStatus: 'generated',
            approvalStatus: 'pending_review',
            editedSections: [],
            aiGenerationLogId: log._id,
            updatedBy: userId,
            approvedBy: null,
            approvedAt: null,
          },
          $setOnInsert: {
            projectId: project._id,
            createdBy: userId,
          },
        },
        { upsert: true, returnDocument: 'after' }
      );

      const [team, technology] = await Promise.all([
        TeamRecommendation.findOneAndUpdate(
          { projectId: project._id },
          {
            $set: {
              projectPlanId: plan._id,
              recommendedTeamSize: validated.team.recommendedTeamSize,
              teamSizeRationale: validated.team.teamSizeRationale,
              roles: validated.team.roles,
              isEdited: false,
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
            $setOnInsert: { projectId: project._id },
          },
          { upsert: true, returnDocument: 'after' }
        ),
        TechnologyRecommendation.findOneAndUpdate(
          { projectId: project._id },
          {
            $set: {
              projectPlanId: plan._id,
              stackRationale: validated.technology.stackRationale,
              technologies: validated.technology.technologies,
              isEdited: false,
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
            $setOnInsert: { projectId: project._id },
          },
          { upsert: true, returnDocument: 'after' }
        ),
      ]);

      syncProjectVisionFields(project, validated.vision, userId);
      await project.save();

      if (existingPlan) {
        await flagDownstreamArtifactsForPlanChange(project._id);
      }

      return {
        generatedIds: [plan._id, team._id, technology._id],
        payload: {
          plan: plan.toJSON(),
          team: team.toJSON(),
          technology: technology.toJSON(),
        },
      };
    },
  });
}

const SECTION_CONFIG = {
  product_vision: {
    group: 'vision',
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: projectPlanVisionSchema,
    fields: ['productVisionStatement', 'productObjectives'],
  },
  problem_solution: {
    group: 'vision',
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: projectPlanVisionSchema,
    fields: ['problemStatement', 'proposedSolution'],
  },
  target_users: {
    group: 'vision',
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: projectPlanVisionSchema,
    fields: ['targetUsers', 'userPersonas'],
  },
  business_goals: {
    group: 'vision',
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: projectPlanVisionSchema,
    fields: ['businessGoals'],
  },
  scope_outcomes: {
    group: 'vision',
    responseSchema: VISION_GEMINI_SCHEMA,
    zodSchema: projectPlanVisionSchema,
    fields: ['projectScope', 'outOfScopeItems', 'expectedOutcomes', 'keyAssumptions', 'constraints'],
  },
  team_recommendation: {
    group: 'team',
    responseSchema: TEAM_GEMINI_SCHEMA,
    zodSchema: teamRecommendationSchema,
  },
  technology_stack: {
    group: 'technology',
    responseSchema: TECH_GEMINI_SCHEMA,
    zodSchema: technologyRecommendationSchema,
  },
  architecture: {
    group: 'architecture',
    responseSchema: ARCH_GEMINI_SCHEMA,
    zodSchema: architectureRecommendationSchema,
  },
  timeline_risks: {
    group: 'timeline',
    responseSchema: TIMELINE_GEMINI_SCHEMA,
    zodSchema: timelineRecommendationSchema,
  },
};

/**
 * Regenerates a single section of the Project Plan without touching unrelated sections.
 */
async function regeneratePlanSection(
  project,
  userId,
  { section, confirmOverwrite = false }
) {
  const cfg = SECTION_CONFIG[section];
  if (!cfg) {
    throw new AppError(`Invalid project plan section "${section}"`, 400, 'INVALID_SECTION');
  }

  const [plan, team, tech] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }),
    TeamRecommendation.findOne({ projectId: project._id }),
    TechnologyRecommendation.findOne({ projectId: project._id }),
  ]);

  if (!plan) {
    throw new AppError(
      'Generate the initial project plan before regenerating individual sections.',
      400,
      'PLAN_NOT_FOUND'
    );
  }

  const sectionEdited =
    plan.approvalStatus === 'approved' ||
    (plan.editedSections || []).includes(section) ||
    (section === 'team_recommendation' && team?.isEdited) ||
    (section === 'technology_stack' && tech?.isEdited);

  if (sectionEdited && !confirmOverwrite) {
    throw new AppError(
      `Section "${section}" has developer edits or is part of an approved plan. Confirm before overwriting.`,
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  const prompt = buildSectionRegenerationPrompt({
    project,
    currentPlan: plan,
    currentTeam: team,
    currentTech: tech,
    sectionKey: section,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'project_plan_section_regeneration',
    scopeKey: `section:${section}`,
    systemInstruction: PROJECT_PLAN_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: cfg.responseSchema,
    zodSchema: cfg.zodSchema,
    contextLabel: `Project plan section (${section}) regeneration`,
    inputSummary: { section },
    testContext: { projectId: String(project._id), section },
    persistFn: async (validated, log) => {
      if (cfg.group === 'vision') {
        for (const field of cfg.fields) {
          plan.vision[field] = validated[field];
        }
        plan.markModified('vision');
        syncProjectVisionFields(project, plan.vision, userId);
        await project.save();
      } else if (cfg.group === 'architecture') {
        plan.architecture = validated;
        plan.markModified('architecture');
      } else if (cfg.group === 'timeline') {
        plan.timeline = validated;
        plan.markModified('timeline');
      } else if (cfg.group === 'team') {
        await TeamRecommendation.findOneAndUpdate(
          { projectId: project._id },
          {
            $set: {
              projectPlanId: plan._id,
              recommendedTeamSize: validated.recommendedTeamSize,
              teamSizeRationale: validated.teamSizeRationale,
              roles: validated.roles,
              isEdited: false,
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
          },
          { upsert: true }
        );
      } else if (cfg.group === 'technology') {
        await TechnologyRecommendation.findOneAndUpdate(
          { projectId: project._id },
          {
            $set: {
              projectPlanId: plan._id,
              stackRationale: validated.stackRationale,
              technologies: validated.technologies,
              isEdited: false,
              aiGenerationLogId: log._id,
              updatedBy: userId,
            },
          },
          { upsert: true }
        );
      }

      plan.editedSections = (plan.editedSections || []).filter((s) => s !== section);
      plan.updatedBy = userId;
      if (plan.approvalStatus === 'approved') {
        plan.approvalStatus = 'pending_review';
        plan.approvedBy = null;
        plan.approvedAt = null;
      }
      await plan.save();
      await flagDownstreamArtifactsForPlanChange(project._id);

      const [updatedTeam, updatedTech] = await Promise.all([
        TeamRecommendation.findOne({ projectId: project._id }).lean(),
        TechnologyRecommendation.findOne({ projectId: project._id }).lean(),
      ]);

      return {
        generatedIds: [plan._id],
        payload: {
          section,
          plan: plan.toJSON(),
          team: updatedTeam,
          technology: updatedTech,
        },
      };
    },
  });
}

module.exports = {
  generateFullProjectPlan,
  regeneratePlanSection,
  SECTION_CONFIG,
  flagDownstreamArtifactsForPlanChange,
  syncProjectVisionFields,
};
