const { z } = require('zod');
const { ROLE_VALUES } = require('../utils/permissions');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({
    projectId: objectIdString,
  }),
};

const visionBodyFields = {
  productVision: z
    .string()
    .trim()
    .min(10, 'Product vision must be at least 10 characters')
    .max(3000, 'Product vision cannot exceed 3000 characters'),
  problemStatement: z
    .string()
    .trim()
    .min(10, 'Problem statement must be at least 10 characters')
    .max(3000, 'Problem statement cannot exceed 3000 characters'),
  targetUsers: z
    .string()
    .trim()
    .min(3, 'Target users must be at least 3 characters')
    .max(2000, 'Target users cannot exceed 2000 characters'),
  businessGoals: z
    .string()
    .trim()
    .min(5, 'Business goals must be at least 5 characters')
    .max(3000, 'Business goals cannot exceed 3000 characters'),
  projectScope: z.string().trim().max(3000).optional().default(''),
  expectedOutcomes: z.string().trim().max(3000).optional().default(''),
  constraints: z.string().trim().max(3000).optional().default(''),
  additionalContext: z.string().trim().max(4000).optional().default(''),
};

const optionalVisionFields = {
  productVision: z.string().trim().max(3000).optional(),
  problemStatement: z.string().trim().max(3000).optional(),
  targetUsers: z.string().trim().max(2000).optional(),
  businessGoals: z.string().trim().max(3000).optional(),
  projectScope: z.string().trim().max(3000).optional(),
  expectedOutcomes: z.string().trim().max(3000).optional(),
  constraints: z.string().trim().max(3000).optional(),
  additionalContext: z.string().trim().max(4000).optional(),
};

const createProjectSchema = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(3, 'Project name must be at least 3 characters')
        .max(120, 'Project name cannot exceed 120 characters'),
      key: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{2,10}$/, 'Project key must be 2 to 10 uppercase alphanumeric characters')
        .optional(),
      description: z
        .string()
        .trim()
        .max(2000, 'Description cannot exceed 2000 characters')
        .optional()
        .default(''),
      ...optionalVisionFields,
      vision: z.object(optionalVisionFields).optional(),
    })
    .superRefine((data, ctx) => {
      const mergedVision = { ...data, ...(data.vision || {}) };
      const hasAnyVisionInput = [
        mergedVision.productVision,
        mergedVision.problemStatement,
        mergedVision.targetUsers,
        mergedVision.businessGoals,
      ].some((v) => v !== undefined);

      if (hasAnyVisionInput) {
        if (!data.description || data.description.trim().length < 10) {
          ctx.addIssue({
            code: 'custom',
            path: ['description'],
            message: 'Project description must be at least 10 characters',
          });
        }
        for (const [field, label] of [
          ['productVision', 'Product vision'],
          ['problemStatement', 'Problem statement'],
          ['targetUsers', 'Target users'],
          ['businessGoals', 'Business goals'],
        ]) {
          if (!mergedVision[field] || mergedVision[field].trim().length < 3) {
            ctx.addIssue({
              code: 'custom',
              path: [field],
              message: `${label} is required`,
            });
          }
        }
      }
    }),
};

const createProjectWithVisionSchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(3, 'Project name must be at least 3 characters')
      .max(120, 'Project name cannot exceed 120 characters'),
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,10}$/, 'Project key must be 2 to 10 uppercase alphanumeric characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Project description must be at least 10 characters')
      .max(2000, 'Description cannot exceed 2000 characters'),
    ...visionBodyFields,
  }),
};

const updateProjectVisionSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    name: z
      .string()
      .trim()
      .min(3, 'Project name must be at least 3 characters')
      .max(120, 'Project name cannot exceed 120 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Project description must be at least 10 characters')
      .max(2000, 'Description cannot exceed 2000 characters'),
    ...visionBodyFields,
  }),
};

const updateProjectSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(120, 'Project name cannot exceed 120 characters').optional(),
      description: z.string().trim().max(2000, 'Description cannot exceed 2000 characters').optional(),
      status: z.enum(['active', 'on_hold', 'archived', 'completed']).optional(),
      ...optionalVisionFields,
      settings: z
        .object({
          defaultSprintLengthDays: z.number().int().min(7).max(30).optional(),
        })
        .optional(),
    })
    .refine(
      (data) =>
        data.name !== undefined ||
        data.description !== undefined ||
        data.status !== undefined ||
        data.settings !== undefined ||
        data.productVision !== undefined ||
        data.problemStatement !== undefined ||
        data.targetUsers !== undefined ||
        data.businessGoals !== undefined ||
        data.projectScope !== undefined ||
        data.expectedOutcomes !== undefined ||
        data.constraints !== undefined ||
        data.additionalContext !== undefined,
      { message: 'At least one updatable project field must be provided' }
    ),
};

const addMemberSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    email: z.string().trim().email('Please provide a valid member email').toLowerCase(),
    role: z.enum(ROLE_VALUES),
  }),
};

const updateMemberSchema = {
  params: z.object({
    projectId: objectIdString,
    memberId: objectIdString,
  }),
  body: z.object({
    role: z.enum(ROLE_VALUES),
  }),
};

const removeMemberSchema = {
  params: z.object({
    projectId: objectIdString,
    memberId: objectIdString,
  }),
};

const generateVisionSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      additionalInput: z.string().trim().max(3000).optional().default(''),
    })
    .optional()
    .default({}),
};

const approveVisionSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'changes_requested']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

module.exports = {
  projectParamsSchema,
  createProjectSchema,
  createProjectWithVisionSchema,
  updateProjectVisionSchema,
  updateProjectSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
  generateVisionSchema,
  approveVisionSchema,
};
