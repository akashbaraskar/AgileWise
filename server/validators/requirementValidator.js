const { z } = require('zod');
const {
  SOURCE_TYPES,
  REQUIREMENT_TYPES,
  SUGGESTED_PRIORITIES,
  REQUIREMENT_STATUSES,
} = require('../models/Requirement');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({
    projectId: objectIdString,
  }),
};

const requirementParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    reqId: objectIdString,
  }),
};

const createRequirementSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(200, 'Title cannot exceed 200 characters'),
    rawText: z
      .string()
      .trim()
      .min(10, 'Requirement description must be at least 10 characters')
      .max(10000, 'Requirement description cannot exceed 10000 characters'),
    sourceType: z.enum(SOURCE_TYPES).optional().default('stakeholder_form'),
    category: z.string().trim().max(80, 'Category cannot exceed 80 characters').optional().default(''),
    stakeholderInfo: z
      .string()
      .trim()
      .max(200, 'Stakeholder information cannot exceed 200 characters')
      .optional()
      .default(''),
    additionalNotes: z
      .string()
      .trim()
      .max(2000, 'Additional notes cannot exceed 2000 characters')
      .optional()
      .default(''),
    businessValue: z.string().trim().max(1000).optional().default(''),
    rationale: z.string().trim().max(1000).optional().default(''),
    relatedObjective: z.string().trim().max(500).optional().default(''),
    requirementType: z.enum(REQUIREMENT_TYPES).optional(),
    suggestedPriority: z.enum(SUGGESTED_PRIORITIES).optional(),
  }),
};

const suggestRequirementsSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      mode: z.enum(['append', 'replace_unapproved', 'replace_all']).optional().default('append'),
      confirmReplace: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const approveRequirementSchema = {
  params: requirementParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveRequirementsSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    requirementIds: z.array(objectIdString).min(1, 'Select at least one requirement').max(150),
    action: z.enum(['approve', 'reject']).optional().default('approve'),
  }),
};

const listRequirementsSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
    search: z.string().trim().max(200).optional(),
    status: z.enum(REQUIREMENT_STATUSES).optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
    requirementType: z.enum(REQUIREMENT_TYPES).optional(),
    suggestedPriority: z.enum(SUGGESTED_PRIORITIES).optional(),
    sourceType: z.enum(SOURCE_TYPES).optional(),
    category: z.string().trim().max(80).optional(),
  }),
};

const updateRequirementSchema = {
  params: requirementParamsSchema.params,
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(3, 'Title must be at least 3 characters')
        .max(200, 'Title cannot exceed 200 characters')
        .optional(),
      rawText: z
        .string()
        .trim()
        .min(10, 'Requirement description must be at least 10 characters')
        .max(10000, 'Requirement description cannot exceed 10000 characters')
        .optional(),
      sourceType: z.enum(SOURCE_TYPES).optional(),
      category: z.string().trim().max(80, 'Category cannot exceed 80 characters').optional(),
      stakeholderInfo: z
        .string()
        .trim()
        .max(200, 'Stakeholder information cannot exceed 200 characters')
        .optional(),
      additionalNotes: z
        .string()
        .trim()
        .max(2000, 'Additional notes cannot exceed 2000 characters')
        .optional(),
      businessValue: z.string().trim().max(1000).optional(),
      rationale: z.string().trim().max(1000).optional(),
      relatedObjective: z.string().trim().max(500).optional(),
      requirementType: z.enum(REQUIREMENT_TYPES).optional(),
      nfrCategories: z
        .array(z.string().trim().min(1).max(60))
        .max(15)
        .optional(),
      suggestedPriority: z.enum(SUGGESTED_PRIORITIES).optional(),
      status: z.enum(REQUIREMENT_STATUSES).optional(),
    })
    .refine(
      (data) =>
        data.title !== undefined ||
        data.rawText !== undefined ||
        data.sourceType !== undefined ||
        data.category !== undefined ||
        data.stakeholderInfo !== undefined ||
        data.additionalNotes !== undefined ||
        data.businessValue !== undefined ||
        data.rationale !== undefined ||
        data.relatedObjective !== undefined ||
        data.requirementType !== undefined ||
        data.nfrCategories !== undefined ||
        data.suggestedPriority !== undefined ||
        data.status !== undefined,
      { message: 'At least one updatable requirement field must be provided' }
    ),
};

module.exports = {
  createRequirementSchema,
  suggestRequirementsSchema,
  approveRequirementSchema,
  bulkApproveRequirementsSchema,
  listRequirementsSchema,
  requirementParamsSchema,
  updateRequirementSchema,
};
