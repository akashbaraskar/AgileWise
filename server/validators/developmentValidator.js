const { z } = require('zod');
const { DEV_CODE_STATUSES } = require('../models/DevelopmentWorkspace');
const { STORY_DEVELOPMENT_STATUSES, STORY_QA_STATUSES } = require('../models/UserStory');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const storyParamsSchema = {
  params: z.object({ projectId: objectIdString, storyId: objectIdString }),
};

const startStoryDevelopmentSchema = {
  params: storyParamsSchema.params,
  body: z
    .object({
      assigneeId: z.union([objectIdString, z.null()]).optional(),
      expectedVersion: z.number().int().min(0).optional(),
    })
    .optional()
    .default({}),
};

const updateStoryDevelopmentStatusSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    targetStatus: z.enum(STORY_DEVELOPMENT_STATUSES),
    reason: z.string().trim().max(1000).optional().default(''),
    confirmDevelopmentCompleted: z.boolean().optional().default(false),
    expectedVersion: z.number().int().min(0).optional(),
  }),
};

const assignStoryDeveloperSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    developerId: z.union([objectIdString, z.null()]),
    expectedVersion: z.number().int().min(0).optional(),
  }),
};

const updateStoryChecklistSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    action: z.enum(['toggle', 'add', 'remove']).optional().default('toggle'),
    itemId: objectIdString.optional(),
    title: z.string().trim().max(300).optional(),
    required: z.boolean().optional().default(true),
    completed: z.boolean().optional(),
    expectedVersion: z.number().int().min(0).optional(),
  }),
};

const addStoryNoteSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    content: z.string().trim().min(1).max(2000),
    noteType: z.enum(['note', 'comment', 'review', 'blocker']).optional().default('note'),
  }),
};

const updateStoryProgressSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    developmentProgressPercent: z.number().min(0).max(100).optional(),
    gitBranch: z.string().trim().max(160).optional(),
    gitCommitRef: z.string().trim().max(120).optional(),
    expectedVersion: z.number().int().min(0).optional(),
  }),
};

const verifyStoryQaSchema = {
  params: storyParamsSchema.params,
  body: z.object({
    qaStatus: z.enum(STORY_QA_STATUSES),
    qaNotes: z.string().trim().max(2000).optional().default(''),
    expectedVersion: z.number().int().min(0).optional(),
  }),
};

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const moduleParamsSchema = {
  params: z.object({ projectId: objectIdString, moduleId: objectIdString }),
};

const initializeWorkspaceSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      repositoryName: z.string().trim().max(160).optional(),
      defaultBranch: z.string().trim().max(80).optional(),
      codingStandards: z.string().trim().max(1500).optional(),
      forceResync: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const updateWorkspaceSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    repositoryName: z.string().trim().max(160).optional(),
    defaultBranch: z.string().trim().max(80).optional(),
    gitInitialized: z.boolean().optional(),
    envConfigured: z.boolean().optional(),
    codingStandards: z.string().trim().max(1500).optional(),
    codeReviewCompleted: z.boolean().optional(),
    developmentSummary: z.string().trim().max(3000).optional(),
    file: z
      .object({
        path: z.string().trim().min(1).max(260),
        content: z.string().max(30000),
      })
      .optional(),
  }),
};

const updateModuleSchema = {
  params: moduleParamsSchema.params,
  body: z.object({
    status: z.enum(DEV_CODE_STATUSES).optional(),
    gitBranch: z.string().trim().max(160).optional(),
    commitRef: z.string().trim().max(120).optional(),
    assigneeName: z.string().trim().max(120).optional(),
    description: z.string().trim().max(1500).optional(),
    checklist: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(240),
          done: z.boolean(),
        })
      )
      .max(20)
      .optional(),
  }),
};

const workspaceQuerySchema = {
  params: projectParamsSchema.params,
  query: z
    .object({
      sprintId: objectIdString.optional(),
    })
    .optional()
    .default({}),
};

const startDevelopmentSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintId: objectIdString.optional(),
      acknowledgeCapacityWarnings: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const completeProjectSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      summary: z.string().trim().max(3000).optional().default(''),
    })
    .optional()
    .default({}),
};

module.exports = {
  projectParamsSchema,
  moduleParamsSchema,
  storyParamsSchema,
  workspaceQuerySchema,
  startDevelopmentSchema,
  completeProjectSchema,
  initializeWorkspaceSchema,
  updateWorkspaceSchema,
  updateModuleSchema,
  startStoryDevelopmentSchema,
  updateStoryDevelopmentStatusSchema,
  assignStoryDeveloperSchema,
  updateStoryChecklistSchema,
  addStoryNoteSchema,
  updateStoryProgressSchema,
  verifyStoryQaSchema,
};
