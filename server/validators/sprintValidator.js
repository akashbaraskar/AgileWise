const { z } = require('zod');
const { TASK_CATEGORIES, TASK_PRIORITIES, TASK_EXECUTION_STATUSES } = require('../models/Task');
const { TEAM_ROLE_CATEGORIES } = require('../models/TeamRecommendation');

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier format');

const projectParamsSchema = {
  params: z.object({ projectId: objectIdString }),
};

const sprintParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    sprintId: objectIdString,
  }),
};

const taskParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    taskId: objectIdString,
  }),
};

const analysisIssueParamsSchema = {
  params: z.object({
    projectId: objectIdString,
    issueId: objectIdString,
  }),
  body: z.object({
    status: z.enum(['advisory', 'acknowledged', 'dismissed']),
  }),
};

const generateSprintPlanSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintIds: z.array(objectIdString).max(50).optional().default([]),
      mode: z
        .enum(['replace_unapproved', 'preserve_approved_and_edited'])
        .optional()
        .default('preserve_approved_and_edited'),
      confirmOverwrite: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const updateSprintPlanConfigSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      totalSprints: z.number().int().min(1).max(50).optional(),
      sprintDurationWeeks: z.number().int().min(1).max(4).optional(),
      sprintDurationDays: z.number().int().min(5).max(30).optional(),
      estimatedProjectDuration: z.string().trim().min(3).max(200).optional(),
      suggestedSprintCapacityPoints: z.number().int().min(1).max(500).optional(),
      projectStartDate: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
      testingStrategy: z.string().trim().max(2500).optional(),
      configurationRationale: z.string().trim().max(2500).optional(),
      planningAssumptions: z.array(z.string().trim().min(2).max(500)).max(25).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one sprint plan configuration field must be provided',
    }),
};

const updateSprintSchema = {
  params: sprintParamsSchema.params,
  body: z
    .object({
      name: z.string().trim().min(2).max(160).optional(),
      goal: z.string().trim().min(5).max(1500).optional(),
      durationWeeks: z.number().int().min(1).max(4).optional(),
      durationDays: z.number().int().min(5).max(30).optional(),
      relativeWindow: z.string().trim().max(80).optional(),
      plannedStartDate: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
      plannedEndDate: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
      estimatedCapacityPoints: z.number().int().min(1).max(500).optional(),
      estimatedCapacityHours: z.number().min(0).max(5000).optional(),
      expectedDeliverables: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
      milestones: z.array(z.string().trim().min(2).max(500)).max(15).optional(),
      dependencies: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
      risks: z.array(z.string().trim().min(2).max(500)).max(15).optional(),
      planningRationale: z.string().trim().max(2000).optional(),
      capacityWarningsReviewed: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one updatable sprint field must be provided',
    }),
};

const moveStoryBetweenSprintsSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    userStoryId: objectIdString,
    fromSprintId: objectIdString.nullable().optional().default(null),
    toSprintId: objectIdString.nullable().optional().default(null),
    assignmentRationale: z.string().trim().max(1500).optional(),
  }),
};

const generateTasksSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintId: objectIdString.optional(),
      storyIds: z.array(objectIdString).max(80).optional().default([]),
      mode: z
        .enum(['append', 'preserve_approved_and_edited', 'replace_unapproved'])
        .optional()
        .default('preserve_approved_and_edited'),
      confirmOverwrite: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const generateAllocationsSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      sprintId: objectIdString.optional(),
      confirmOverwrite: z.boolean().optional().default(false),
    })
    .optional()
    .default({}),
};

const listTasksSchema = {
  params: projectParamsSchema.params,
  query: z.object({
    sprintId: objectIdString.optional(),
    userStoryId: objectIdString.optional(),
    recommendedTeamRole: z.string().trim().max(120).optional(),
    assigneeId: z.string().trim().max(40).optional(),
    category: z.enum(TASK_CATEGORIES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'rejected']).optional(),
    unassignedOnly: z.enum(['true', 'false']).optional(),
  }),
};

const taskDependencyInputSchema = z.object({
  prerequisiteTaskId: objectIdString,
  reason: z.string().trim().max(800).optional().default('Technical prerequisite'),
});

const createManualTaskSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    sprintId: objectIdString,
    userStoryId: objectIdString,
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(3000),
    category: z.enum(TASK_CATEGORIES),
    requiredSkills: z.array(z.string().trim().min(2).max(120)).max(15).optional().default([]),
    recommendedTeamRole: z.string().trim().min(2).max(120),
    assigneeId: objectIdString.nullable().optional().default(null),
    estimatedHours: z.number().min(0.5).max(200),
    priority: z.enum(TASK_PRIORITIES).optional().default('medium'),
    dependencies: z.array(taskDependencyInputSchema).max(20).optional().default([]),
    expectedDeliverables: z.array(z.string().trim().min(2).max(500)).max(15).optional().default([]),
    definitionOfDone: z.array(z.string().trim().min(2).max(500)).max(15).optional().default([]),
    dueDate: z.union([z.string().trim().min(4), z.null()]).optional(),
    executionStatus: z.enum(TASK_EXECUTION_STATUSES).optional(),
    gitBranch: z.string().trim().max(160).optional().default(''),
    gitCommitRef: z.string().trim().max(120).optional().default(''),
    approveImmediately: z.boolean().optional().default(false),
  }),
};

const updateTaskSchema = {
  params: taskParamsSchema.params,
  body: z
    .object({
      sprintId: objectIdString.optional(),
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(5).max(3000).optional(),
      category: z.enum(TASK_CATEGORIES).optional(),
      requiredSkills: z.array(z.string().trim().min(2).max(120)).max(15).optional(),
      recommendedTeamRole: z.string().trim().min(2).max(120).optional(),
      assigneeId: objectIdString.nullable().optional(),
      estimatedHours: z.number().min(0.5).max(200).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      dependencies: z.array(taskDependencyInputSchema).max(20).optional(),
      expectedDeliverables: z.array(z.string().trim().min(2).max(500)).max(15).optional(),
      definitionOfDone: z.array(z.string().trim().min(2).max(500)).max(15).optional(),
      executionStatus: z.enum(TASK_EXECUTION_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one updatable task field must be provided',
    }),
};

const updateTaskEstimateSchema = {
  params: taskParamsSchema.params,
  body: z.object({
    estimatedHours: z.number().min(0.5).max(200),
  }),
};

const assignTaskSchema = {
  params: taskParamsSchema.params,
  body: z.object({
    assigneeId: objectIdString.nullable(),
    recommendedTeamRole: z.string().trim().min(2).max(120).optional(),
    assignmentRationale: z.string().trim().max(1500).optional(),
  }),
};

const approveActionSchema = {
  params: sprintParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const approveTaskSchema = {
  params: taskParamsSchema.params,
  body: z
    .object({
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .optional()
    .default({ action: 'approve' }),
};

const bulkApproveTasksSchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      taskIds: z.array(objectIdString).max(300).optional().default([]),
      sprintId: objectIdString.optional(),
      scope: z.enum(['selected', 'all_eligible']).optional().default('selected'),
      action: z.enum(['approve', 'reject']).optional().default('approve'),
    })
    .refine(
      (data) => data.scope === 'all_eligible' || (Array.isArray(data.taskIds) && data.taskIds.length > 0),
      { message: 'Select at least one task or choose all_eligible scope' }
    ),
};

const updateTeamCapacitySchema = {
  params: projectParamsSchema.params,
  body: z
    .object({
      workingDaysPerSprint: z.number().int().min(1).max(25).optional(),
      workingHoursPerDay: z.number().min(1).max(12).optional(),
      ceremonyAndBufferPercent: z.number().min(0).max(60).optional(),
      velocityAssumptionBasis: z.string().trim().min(5).max(1500).optional(),
      assumedStoryPointsPerSprint: z.number().int().min(1).max(500).optional(),
      roleCapacities: z
        .array(
          z.object({
            roleName: z.string().trim().min(2).max(120),
            category: z.enum(TEAM_ROLE_CATEGORIES).optional().default('other'),
            headcount: z.number().int().min(0).max(50),
            allocationPercent: z.number().min(0).max(100).optional().default(100),
            assignedMemberIds: z.array(objectIdString).max(50).optional().default([]),
            assumptions: z.string().trim().max(500).optional().default(''),
          })
        )
        .min(1)
        .max(20)
        .optional(),
      assumptions: z.array(z.string().trim().min(2).max(500)).max(20).optional(),
      uncertaintyNotes: z.array(z.string().trim().min(2).max(500)).max(15).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one capacity field must be provided',
    }),
};

const createSprintSchema = {
  params: projectParamsSchema.params,
  body: z.object({
    name: z.string().trim().min(2).max(160),
    goal: z.string().trim().min(5).max(1500),
    durationWeeks: z.number().int().min(1).max(4).optional().default(2),
    plannedStartDate: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
    plannedEndDate: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
    estimatedCapacityPoints: z.number().int().min(1).max(500).optional().default(20),
    userStoryIds: z.array(objectIdString).max(60).optional().default([]),
  }),
};

const startSprintSchema = {
  params: sprintParamsSchema.params,
  body: z
    .object({
      acknowledgeCapacityWarnings: z.boolean().optional().default(false),
    })
    .optional()
    .default({ acknowledgeCapacityWarnings: false }),
};

module.exports = {
  projectParamsSchema,
  sprintParamsSchema,
  taskParamsSchema,
  analysisIssueParamsSchema,
  generateSprintPlanSchema,
  updateSprintPlanConfigSchema,
  createSprintSchema,
  updateSprintSchema,
  moveStoryBetweenSprintsSchema,
  generateTasksSchema,
  generateAllocationsSchema,
  listTasksSchema,
  createManualTaskSchema,
  updateTaskSchema,
  updateTaskEstimateSchema,
  assignTaskSchema,
  approveActionSchema,
  approveTaskSchema,
  bulkApproveTasksSchema,
  updateTeamCapacitySchema,
  startSprintSchema,
};
