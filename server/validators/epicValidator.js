const { z } = require('zod');
const { PRIORITIES } = require('../models/Epic');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const epicParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    epicId: objectIdString,
  }),
};

const listEpicsSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
  }),
};

const generateEpicsSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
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

const createEpicSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(4000),
    businessValue: z.string().trim().min(5).max(2000),
    relatedRequirementIds: z.array(objectIdString).max(50).optional().default([]),
    suggestedPriority: z.enum(PRIORITIES).optional().default('should'),
  }),
};

const updateEpicSchema = {
  params: epicParamsSchema.params,
  body: z
    .object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(10).max(4000).optional(),
      businessValue: z.string().trim().min(5).max(2000).optional(),
      relatedRequirementIds: z.array(objectIdString).max(50).optional(),
      suggestedPriority: z.enum(PRIORITIES).optional(),
    })
    .refine(
      (data) =>
        data.title !== undefined ||
        data.description !== undefined ||
        data.businessValue !== undefined ||
        data.relatedRequirementIds !== undefined ||
        data.suggestedPriority !== undefined,
      { message: 'At least one updatable epic field must be provided' }
    ),
};

const approveEpicSchema = {
  params: epicParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveEpicsSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    epicIds: z.array(objectIdString).min(1, 'Select at least one epic').max(100),
    action: z.enum(['approve', 'reject']).optional().default('approve'),
  }),
};

module.exports = {
  projectParamsSchema,
  epicParamsSchema,
  listEpicsSchema,
  generateEpicsSchema,
  createEpicSchema,
  updateEpicSchema,
  approveEpicSchema,
  bulkApproveEpicsSchema,
};
