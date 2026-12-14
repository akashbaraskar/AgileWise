const { z } = require('zod');
const {
  projectPlanVisionSchema,
  teamRecommendationSchema,
  technologyRecommendationSchema,
  architectureRecommendationSchema,
  timelineRecommendationSchema,
} = require('./workflowAiSchemas');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const PLAN_SECTIONS = [
  'product_vision',
  'problem_solution',
  'target_users',
  'business_goals',
  'scope_outcomes',
  'team_recommendation',
  'technology_stack',
  'architecture',
  'timeline_risks',
];

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const createProjectWithAiPlanSchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(3, 'Project name must be at least 3 characters')
      .max(120, 'Project name cannot exceed 120 characters'),
    description: z
      .string()
      .trim()
      .min(10, 'Project description must be at least 10 characters')
      .max(2500, 'Project description cannot exceed 2500 characters'),
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,10}$/, 'Project key must be 2 to 10 uppercase alphanumeric characters')
      .optional(),
  }),
};

const generatePlanSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      confirmOverwrite: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const regenerateSectionSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    section: z.enum(PLAN_SECTIONS),
    confirmOverwrite: z.boolean().optional().default(false),
  }),
};

const updatePlanSectionSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    section: z.enum(PLAN_SECTIONS),
    data: z.record(z.string(), z.any()),
  }),
};

const approvePlanSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const sectionDataValidators = {
  product_vision: z.object({
    productVisionStatement: z.string().trim().min(10).max(3000),
    productObjectives: z.array(z.string().trim().min(2).max(500)).min(1).max(15),
  }),
  problem_solution: z.object({
    problemStatement: z.string().trim().min(10).max(3000),
    proposedSolution: z.string().trim().min(10).max(3000),
  }),
  target_users: z.object({
    targetUsers: z.string().trim().min(3).max(2500),
    userPersonas: projectPlanVisionSchema.shape.userPersonas,
  }),
  business_goals: z.object({
    businessGoals: z.array(z.string().trim().min(3).max(500)).min(1).max(15),
  }),
  scope_outcomes: z.object({
    projectScope: z.string().trim().min(5).max(3000),
    outOfScopeItems: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
    expectedOutcomes: z.string().trim().min(5).max(3000),
    keyAssumptions: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
    constraints: z.array(z.string().trim().min(2).max(500)).max(15).default([]),
  }),
  team_recommendation: teamRecommendationSchema,
  technology_stack: technologyRecommendationSchema,
  architecture: architectureRecommendationSchema,
  timeline_risks: timelineRecommendationSchema,
};

module.exports = {
  PLAN_SECTIONS,
  projectParamsSchema,
  createProjectWithAiPlanSchema,
  generatePlanSchema,
  regenerateSectionSchema,
  updatePlanSectionSchema,
  approvePlanSchema,
  sectionDataValidators,
};
