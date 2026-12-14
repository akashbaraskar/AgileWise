const { z } = require('zod');
const { TASK_CATEGORIES, TASK_PRIORITIES } = require('../models/Task');
const { RISK_CATEGORIES, RISK_SEVERITIES, RISK_LIKELIHOODS, RISK_STATUSES } = require('../models/ProjectRisk');
const { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, FEEDBACK_TARGET_TYPES } = require('../models/StakeholderFeedback');
const { REPORT_TYPES } = require('../models/ProjectReport');

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId');

const analyticsFilterQuerySchema = z.object({
  params: z.object({ projectId: objectIdSchema }),
  query: z.object({
    sprintId: objectIdSchema.optional(),
    preset: z
      .enum(['current_sprint', 'previous_sprint', 'last_7_days', 'last_30_days', 'entire_project', 'custom'])
      .optional(),
    startDate: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
    epicId: objectIdSchema.optional(),
    assigneeId: objectIdSchema.optional(),
    category: z.enum(TASK_CATEGORIES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    mvpScope: z.enum(['mvp', 'post_mvp', 'future_scope']).optional(),
  }),
});

const decideRecommendationSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    analysisId: objectIdSchema,
    recId: objectIdSchema,
  }),
  body: z.object({
    decision: z.enum(['approved', 'dismissed']),
    reviewNote: z.string().trim().max(800).optional().default(''),
  }),
});

const riskParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    riskId: objectIdSchema,
  }),
});

const createRiskSchema = z.object({
  params: z.object({ projectId: objectIdSchema }),
  body: z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(2500),
    category: z.enum(RISK_CATEGORIES),
    severity: z.enum(RISK_SEVERITIES).optional().default('medium'),
    likelihood: z.enum(RISK_LIKELIHOODS).optional().default('medium'),
    potentialImpact: z.string().trim().min(5).max(1500),
    affectedSprintId: objectIdSchema.nullable().optional(),
    affectedTaskId: objectIdSchema.nullable().optional(),
    recommendedMitigation: z.string().trim().max(2000).optional().default(''),
    ownerMemberId: objectIdSchema.nullable().optional(),
    status: z.enum(RISK_STATUSES).optional().default('open'),
  }),
});

const updateRiskSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    riskId: objectIdSchema,
  }),
  body: z
    .object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(5).max(2500).optional(),
      category: z.enum(RISK_CATEGORIES).optional(),
      severity: z.enum(RISK_SEVERITIES).optional(),
      likelihood: z.enum(RISK_LIKELIHOODS).optional(),
      potentialImpact: z.string().trim().min(5).max(1500).optional(),
      affectedSprintId: objectIdSchema.nullable().optional(),
      affectedTaskId: objectIdSchema.nullable().optional(),
      recommendedMitigation: z.string().trim().max(2000).optional(),
      ownerMemberId: objectIdSchema.nullable().optional(),
      status: z.enum(RISK_STATUSES).optional(),
      acknowledgeAiSuggestion: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one risk field must be updated',
    }),
});

const feedbackParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    feedbackId: objectIdSchema,
  }),
});

const createFeedbackSchema = z.object({
  params: z.object({ projectId: objectIdSchema }),
  body: z.object({
    targetType: z.enum(FEEDBACK_TARGET_TYPES).optional().default('project'),
    targetId: objectIdSchema.nullable().optional(),
    category: z.enum(FEEDBACK_CATEGORIES),
    priority: z.enum(['must', 'should', 'could', 'wont']).optional().default('should'),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(3000),
  }),
});

const triageFeedbackSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    feedbackId: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(FEEDBACK_STATUSES).optional(),
    priority: z.enum(['must', 'should', 'could', 'wont']).optional(),
    triageNote: z.string().trim().max(1500).optional(),
    aiDecision: z.enum(['approved', 'dismissed']).optional(),
  }),
});

const generateReportSchema = z.object({
  params: z.object({ projectId: objectIdSchema }),
  body: z.object({
    reportType: z.enum(REPORT_TYPES),
    title: z.string().trim().min(3).max(200).optional(),
    sprintId: objectIdSchema.nullable().optional(),
    preset: z
      .enum(['current_sprint', 'previous_sprint', 'last_7_days', 'last_30_days', 'entire_project', 'custom'])
      .optional()
      .default('entire_project'),
    startDate: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
  }),
});

const exportAnalyticsSchema = z.object({
  params: z.object({ projectId: objectIdSchema }),
  query: z.object({
    dataset: z.enum(['tasks', 'stories', 'workload', 'risks', 'feedback']).optional().default('tasks'),
    sprintId: objectIdSchema.optional(),
  }),
});

module.exports = {
  analyticsFilterQuerySchema,
  decideRecommendationSchema,
  riskParamsSchema,
  createRiskSchema,
  updateRiskSchema,
  feedbackParamsSchema,
  createFeedbackSchema,
  triageFeedbackSchema,
  generateReportSchema,
  exportAnalyticsSchema,
};
