const { z } = require('zod');
const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId');
const {
  TASK_EXECUTION_STATUSES,
  TASK_CODE_STATUSES,
  TASK_TESTING_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
} = require('../models/Task');
const { AC_VERIFICATION_STATUSES } = require('../models/AcceptanceCriteria');
const { COMMENT_TYPES } = require('../models/TaskComment');
const { BLOCKER_SEVERITIES, BLOCKER_CATEGORIES } = require('../models/TaskBlocker');

const BOARD_COLUMN_STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'testing', 'done', 'blocked'];

const sprintBoardParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
  }),
});

const taskActionParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
});

const blockerActionParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
    blockerId: objectIdSchema,
  }),
});

const criteriaVerifySchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    criteriaId: objectIdSchema,
  }),
  body: z.object({
    verificationStatus: z.enum(AC_VERIFICATION_STATUSES),
    testingNotes: z.string().trim().max(2000).optional(),
    taskId: objectIdSchema.optional(),
  }),
});

const moveTaskColumnSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
  body: z.object({
    targetStatus: z.enum(BOARD_COLUMN_STATUSES),
    targetOrder: z.number().int().min(0).optional(),
    reason: z.string().trim().max(1000).optional(),
    expectedVersion: z.number().int().min(0).optional(),
  }),
});

const updateTaskExecutionSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
  body: z
    .object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(5).max(3000).optional(),
      category: z.enum(TASK_CATEGORIES).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      recommendedTeamRole: z.string().trim().min(2).max(120).optional(),
      estimatedHours: z.number().min(0.5).max(200).optional(),
      actualHours: z.number().min(0).max(1000).optional(),
      dueDate: z.union([z.string().trim().min(4), z.null()]).optional(),
      assigneeId: z.union([objectIdSchema, z.null()]).optional(),
      executionStatus: z.enum(TASK_EXECUTION_STATUSES).optional(),
      codeStatus: z.enum(TASK_CODE_STATUSES).optional(),
      testingStatus: z.enum(TASK_TESTING_STATUSES).optional(),
      testingNotes: z.string().trim().max(2000).optional(),
      testingEvidence: z.string().trim().max(2000).optional(),
      gitBranch: z.string().trim().max(160).optional(),
      gitCommitRef: z.string().trim().max(120).optional(),
      reason: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

const logTaskEffortSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
  body: z
    .object({
      actualHours: z.number().min(0).max(1000).optional(),
      incrementHours: z.number().min(0.25).max(100).optional(),
      note: z.string().trim().max(500).optional(),
    })
    .refine((data) => data.actualHours !== undefined || data.incrementHours !== undefined, {
      message: 'Either actualHours or incrementHours is required',
    }),
});

const addTaskCommentSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
  body: z.object({
    body: z.string().trim().min(2).max(2000),
    commentType: z.enum(COMMENT_TYPES).optional().default('comment'),
  }),
});

const createBlockerSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
  }),
  body: z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(2000),
    severity: z.enum(BLOCKER_SEVERITIES).optional().default('medium'),
    category: z.enum(BLOCKER_CATEGORIES).optional().default('technical'),
  }),
});

const resolveBlockerSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    taskId: objectIdSchema,
    blockerId: objectIdSchema,
  }),
  body: z.object({
    resolutionNotes: z.string().trim().min(3).max(2000),
  }),
});

const reviewActionParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
    recommendationId: objectIdSchema,
    itemId: objectIdSchema,
  }),
});

const decisionReallocationSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
    recommendationId: objectIdSchema,
    itemId: objectIdSchema,
  }),
  body: z.object({
    decision: z.enum(['approved', 'rejected']),
    decisionNote: z.string().trim().max(800).optional().default(''),
  }),
});

const completeSprintSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
  }),
  body: z.object({
    incompleteTaskAction: z
      .enum(['move_to_backlog', 'move_to_next_sprint', 'keep_in_sprint'])
      .optional()
      .default('move_to_backlog'),
    targetSprintId: objectIdSchema.optional().nullable(),
    completionNotes: z.string().trim().max(1500).optional().default(''),
  }),
});

const sprintFeedbackSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
  }),
  body: z.object({
    sentiment: z.enum(['positive', 'neutral', 'concerned']).optional().default('neutral'),
    feedback: z.string().trim().min(3).max(2000),
    actionSuggestion: z.string().trim().max(1000).optional().default(''),
  }),
});

const updateSprintReviewSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    sprintId: objectIdSchema,
  }),
  body: z.object({
    goalAssessment: z.enum(['achieved', 'partially_achieved', 'not_achieved']).optional(),
    summary: z.string().trim().min(5).max(3000).optional(),
    demonstrationNotes: z.string().trim().max(3000).optional(),
    reviewComments: z.string().trim().max(3000).optional(),
    storyDecisions: z
      .array(
        z.object({
          userStoryId: objectIdSchema,
          decision: z.enum(['accepted', 'rejected', 'carried_over']),
          notes: z.string().trim().max(1000).optional().default(''),
        })
      )
      .max(80)
      .optional(),
    approvalStatus: z.enum(['pending_review', 'approved', 'changes_requested']).optional(),
  }),
});

const STORY_KANBAN_COLUMN_STATUSES = [
  'product_backlog',
  'ready_for_development',
  'in_progress',
  'code_review',
  'testing',
  'done',
  'blocked',
];

const storyKanbanBoardQuerySchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z
    .object({
      sprintId: z.union([objectIdSchema, z.literal('all'), z.literal('backlog')]).optional(),
    })
    .optional()
    .default({}),
});

const storyKanbanParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    storyId: objectIdSchema,
  }),
});

const moveStoryKanbanSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    storyId: objectIdSchema,
  }),
  body: z.object({
    targetColumn: z.enum(STORY_KANBAN_COLUMN_STATUSES),
    targetOrder: z.number().int().min(0).optional(),
    reason: z.string().trim().max(1000).optional().default(''),
    expectedVersion: z.number().int().min(0).optional(),
  }),
});

module.exports = {
  BOARD_COLUMN_STATUSES,
  STORY_KANBAN_COLUMN_STATUSES,
  sprintBoardParamsSchema,
  taskActionParamsSchema,
  blockerActionParamsSchema,
  criteriaVerifySchema,
  moveTaskColumnSchema,
  updateTaskExecutionSchema,
  logTaskEffortSchema,
  addTaskCommentSchema,
  createBlockerSchema,
  resolveBlockerSchema,
  reviewActionParamsSchema,
  decisionReallocationSchema,
  completeSprintSchema,
  sprintFeedbackSchema,
  updateSprintReviewSchema,
  storyKanbanBoardQuerySchema,
  storyKanbanParamsSchema,
  moveStoryKanbanSchema,
};
