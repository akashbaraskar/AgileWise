const { z } = require('zod');
const { PRIORITIES } = require('../models/Epic');
const { STORY_POINT_VALUES } = require('../models/UserStory');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const storyParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    storyId: objectIdString,
  }),
};

const listStoriesSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    epicId: objectIdString.optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
  }),
};

const generateStoriesSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      epicIds: z.array(objectIdString).max(50).optional().default([]),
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

const storyPointsSchema = z
  .union([z.number().int(), z.null()])
  .optional()
  .refine(
    (val) => val === undefined || val === null || STORY_POINT_VALUES.includes(val),
    'Story points must be a Fibonacci value (1, 2, 3, 5, 8, 13, 21)'
  );

const createStorySchema = {
  params: projectParamsSchema.params,
  body: z.object({
    epicId: objectIdString,
    title: z.string().trim().min(3).max(200),
    userRole: z.string().trim().min(2).max(120),
    goal: z.string().trim().min(5).max(1000),
    businessBenefit: z.string().trim().min(5).max(1000),
    relatedRequirementIds: z.array(objectIdString).max(50).optional().default([]),
    suggestedPriority: z.enum(PRIORITIES).optional().default('should'),
    estimatedStoryPoints: storyPointsSchema,
  }),
};

const updateStorySchema = {
  params: storyParamsSchema.params,
  body: z
    .object({
      title: z.string().trim().min(3).max(200).optional(),
      userRole: z.string().trim().min(2).max(120).optional(),
      goal: z.string().trim().min(5).max(1000).optional(),
      businessBenefit: z.string().trim().min(5).max(1000).optional(),
      relatedRequirementIds: z.array(objectIdString).max(50).optional(),
      suggestedPriority: z.enum(PRIORITIES).optional(),
      estimatedStoryPoints: storyPointsSchema,
    })
    .refine(
      (data) =>
        data.title !== undefined ||
        data.userRole !== undefined ||
        data.goal !== undefined ||
        data.businessBenefit !== undefined ||
        data.relatedRequirementIds !== undefined ||
        data.suggestedPriority !== undefined ||
        data.estimatedStoryPoints !== undefined,
      { message: 'At least one updatable user story field must be provided' }
    ),
};

const approveStorySchema = {
  params: storyParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveStoriesSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    storyIds: z.array(objectIdString).min(1, 'Select at least one user story').max(150),
    action: z.enum(['approve', 'reject']).optional().default('approve'),
  }),
};

module.exports = {
  projectParamsSchema,
  storyParamsSchema,
  listStoriesSchema,
  generateStoriesSchema,
  createStorySchema,
  updateStorySchema,
  approveStorySchema,
  bulkApproveStoriesSchema,
};
