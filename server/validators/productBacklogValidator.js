const { z } = require('zod');
const { PRIORITIES } = require('../models/Epic');
const {
  COMPLEXITY_LEVELS,
  MVP_CLASSIFICATIONS,
  DEPENDENCY_TYPES,
  STORY_POINT_VALUES,
} = require('../models/BacklogItem');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const backlogItemParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    itemId: objectIdString,
  }),
};

const analysisRecParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    recId: objectIdString,
  }),
  body: z.object({
    status: z.enum(['advisory', 'acknowledged', 'dismissed']),
  }),
};

const listBacklogSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    search: z.string().trim().max(120).optional(),
    epicId: objectIdString.optional(),
    priority: z.enum(PRIORITIES).optional(),
    complexityLevel: z.enum(COMPLEXITY_LEVELS).optional(),
    mvpClassification: z.enum(MVP_CLASSIFICATIONS).optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
    sortBy: z.enum(['order', 'storyPoints', 'businessValue']).optional().default('order'),
    sortDir: z.enum(['asc', 'desc']).optional().default('asc'),
  }),
};

const generateBacklogSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      storyIds: z.array(objectIdString).max(80).optional().default([]),
      mode: z
        .enum(['append', 'replace_unapproved', 'preserve_approved_and_edited'])
        .optional()
        .default('preserve_approved_and_edited'),
      confirmOverwriteEdited: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const regenerateItemSchema = {
  params: backlogItemParamsSchema.params,
  body: z
    .object({
      confirmOverwrite: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const storyPointsField = z
  .number()
  .int()
  .refine(
    (val) => STORY_POINT_VALUES.includes(val),
    'Story points must be a valid Fibonacci estimate (1, 2, 3, 5, 8, 13, 21)'
  );

const dependencyInputSchema = z.object({
  prerequisiteStoryId: objectIdString,
  dependencyType: z.enum(DEPENDENCY_TYPES).optional().default('technical'),
  reason: z.string().trim().min(3, 'Dependency reason must be at least 3 characters').max(1000),
});

const updateBacklogItemSchema = {
  params: backlogItemParamsSchema.params,
  body: z
    .object({
      priority: z.enum(PRIORITIES).optional(),
      priorityRationale: z.string().trim().max(2000).optional(),
      businessValueScore: z.number().int().min(1).max(100).optional(),
      estimatedStoryPoints: storyPointsField.optional(),
      complexityLevel: z.enum(COMPLEXITY_LEVELS).optional(),
      estimationRationale: z.string().trim().max(2000).optional(),
      technicalRisks: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
      estimationAssumptions: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
      needsDecomposition: z.boolean().optional(),
      decompositionReason: z.string().trim().max(1000).optional(),
      implementationOrder: z.number().int().min(1).max(1000).optional(),
      mvpClassification: z.enum(MVP_CLASSIFICATIONS).optional(),
      mvpRationale: z.string().trim().max(2000).optional(),
      recommendedTeamRole: z.string().trim().max(120).optional(),
      dependencies: z.array(dependencyInputSchema).max(40).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one updatable backlog field must be provided',
    }),
};

const updatePrioritySchema = {
  params: backlogItemParamsSchema.params,
  body: z.object({
    priority: z.enum(PRIORITIES),
    priorityRationale: z.string().trim().max(2000).optional(),
    businessValueScore: z.number().int().min(1).max(100).optional(),
  }),
};

const updateEstimateSchema = {
  params: backlogItemParamsSchema.params,
  body: z.object({
    estimatedStoryPoints: storyPointsField,
    complexityLevel: z.enum(COMPLEXITY_LEVELS).optional(),
    estimationRationale: z.string().trim().max(2000).optional(),
    technicalRisks: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
    estimationAssumptions: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
    needsDecomposition: z.boolean().optional(),
    decompositionReason: z.string().trim().max(1000).optional(),
  }),
};

const updateDependenciesSchema = {
  params: backlogItemParamsSchema.params,
  body: z.object({
    dependencies: z.array(dependencyInputSchema).max(40),
  }),
};

const reorderBacklogSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    orderedItemIds: z.array(objectIdString).min(1, 'At least one backlog item ID is required').max(200),
  }),
};

const approveBacklogItemSchema = {
  params: backlogItemParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveBacklogSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      itemIds: z.array(objectIdString).max(200).optional().default([]),
      scope: z.enum(['selected', 'all_eligible']).optional().default('selected'),
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .refine(
      (data) => data.scope === 'all_eligible' || (Array.isArray(data.itemIds) && data.itemIds.length > 0),
      { message: 'Select at least one backlog item or choose all_eligible scope' }
    ),
};

const mvpReviewSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      reviewed: z.boolean().optional().default(true),
    })
    .optional()
    .default({ reviewed: true }),
};

module.exports = {
  projectParamsSchema,
  backlogItemParamsSchema,
  analysisRecParamsSchema,
  listBacklogSchema,
  generateBacklogSchema,
  regenerateItemSchema,
  updateBacklogItemSchema,
  updatePrioritySchema,
  updateEstimateSchema,
  updateDependenciesSchema,
  reorderBacklogSchema,
  approveBacklogItemSchema,
  bulkApproveBacklogSchema,
  mvpReviewSchema,
};
