const { z } = require('zod');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const criteriaParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    criteriaId: objectIdString,
  }),
};

const storyCriteriaParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    storyId: objectIdString,
  }),
};

const listCriteriaSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    userStoryId: objectIdString.optional(),
    epicId: objectIdString.optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
  }),
};

const generateCriteriaSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      storyIds: z.array(objectIdString).max(50).optional().default([]),
      mode: z.enum(['append', 'replace_unapproved', 'replace_all']).optional().default('append'),
      confirmReplace: z.boolean().optional().default(false),
      additionalInput: z
        .string()
        .trim()
        .min(3, 'Additional input must be at least 3 characters')
        .max(4000, 'Additional input cannot exceed 4000 characters')
        .optional(),
      confirmOverwriteApproved: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const createCriteriaSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    userStoryId: objectIdString,
    title: z.string().trim().max(200).optional().default(''),
    given: z.string().trim().min(3).max(1000),
    when: z.string().trim().min(3).max(1000),
    then: z.string().trim().min(3).max(1000),
    order: z.number().int().min(1).optional(),
  }),
};

const updateCriteriaSchema = {
  params: criteriaParamsSchema.params,
  body: z
    .object({
      title: z.string().trim().max(200).optional(),
      given: z.string().trim().min(3).max(1000).optional(),
      when: z.string().trim().min(3).max(1000).optional(),
      then: z.string().trim().min(3).max(1000).optional(),
      order: z.number().int().min(1).optional(),
    })
    .refine(
      (data) =>
        data.title !== undefined ||
        data.given !== undefined ||
        data.when !== undefined ||
        data.then !== undefined ||
        data.order !== undefined,
      { message: 'At least one updatable criterion field must be provided' }
    ),
};

const approveCriteriaSchema = {
  params: criteriaParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveCriteriaSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    criteriaIds: z.array(objectIdString).min(1, 'Select at least one acceptance criterion').max(200),
    action: z.enum(['approve', 'reject']).optional().default('approve'),
  }),
};

module.exports = {
  projectParamsSchema,
  criteriaParamsSchema,
  storyCriteriaParamsSchema,
  listCriteriaSchema,
  generateCriteriaSchema,
  createCriteriaSchema,
  updateCriteriaSchema,
  approveCriteriaSchema,
  bulkApproveCriteriaSchema,
};
