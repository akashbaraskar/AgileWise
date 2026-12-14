const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const TASK_CATEGORIES = [
  'frontend',
  'backend',
  'database',
  'api_integration',
  'ui_ux',
  'testing_qa',
  'security',
  'devops',
  'documentation',
];

const TASK_PRIORITIES = ['critical', 'high', 'medium', 'low'];
const TASK_EXECUTION_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'testing',
  'blocked',
  'done',
];
const TASK_CODE_STATUSES = [
  'not_started',
  'in_progress',
  'code_completed',
  'in_review',
  'blocked',
  'completed',
];
const TASK_REVIEW_STATUSES = ['not_submitted', 'pending_review', 'changes_requested', 'approved'];
const TASK_TESTING_STATUSES = ['not_started', 'in_testing', 'passed', 'failed'];

const taskDependencySchema = new mongoose.Schema(
  {
    prerequisiteTaskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 800,
      default: '',
    },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    returnedToBacklogFromSprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    userStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      required: [true, 'Parent User Story ID is required'],
    },
    backlogItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BacklogItem',
      default: null,
    },
    epicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Epic',
      required: [true, 'Parent Epic ID is required'],
    },
    relatedAcceptanceCriteriaIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'AcceptanceCriteria' }],
      default: [],
    },
    code: {
      type: String,
      required: [true, 'Task code is required'],
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [3, 'Task title must be at least 3 characters'],
      maxlength: [200, 'Task title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Task description is required'],
      trim: true,
      minlength: [5, 'Task description must be at least 5 characters'],
      maxlength: [3000, 'Task description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      required: [true, 'Task category is required'],
    },
    requiredSkills: {
      type: [String],
      default: [],
    },
    recommendedTeamRole: {
      type: String,
      required: [true, 'Recommended team role is required'],
      trim: true,
      maxlength: [120, 'Recommended team role cannot exceed 120 characters'],
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignmentStatus: {
      type: String,
      enum: ['unassigned', 'assigned'],
      default: 'unassigned',
    },
    estimatedHours: {
      type: Number,
      required: [true, 'Estimated hours are required'],
      min: [0.5, 'Estimated hours must be at least 0.5'],
      max: [200, 'Estimated hours cannot exceed 200'],
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'medium',
    },
    dependencies: {
      type: [taskDependencySchema],
      default: [],
    },
    expectedDeliverables: {
      type: [String],
      default: [],
    },
    definitionOfDone: {
      type: [String],
      default: [],
    },
    plannedStartDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    boardOrder: {
      type: Number,
      default: 0,
    },
    generationStatus: {
      type: String,
      enum: GENERATION_STATUSES,
      default: 'generated',
    },
    approvalStatus: {
      type: String,
      enum: APPROVAL_STATUSES,
      default: 'pending_review',
    },
    executionStatus: {
      type: String,
      enum: TASK_EXECUTION_STATUSES,
      default: 'todo',
    },
    actualHours: {
      type: Number,
      min: [0, 'Actual hours cannot be negative'],
      max: [1000, 'Actual hours cannot exceed 1000'],
      default: 0,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    submittedForReviewAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    blockerCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    reviewStatus: {
      type: String,
      enum: TASK_REVIEW_STATUSES,
      default: 'not_submitted',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    testingStatus: {
      type: String,
      enum: TASK_TESTING_STATUSES,
      default: 'not_started',
    },
    codeStatus: {
      type: String,
      enum: TASK_CODE_STATUSES,
      default: 'not_started',
    },
    gitBranch: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    gitCommitRef: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    testedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    testedAt: {
      type: Date,
      default: null,
    },
    testingNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    testingEvidence: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    lastReturnReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    needsReview: {
      type: Boolean,
      default: false,
    },
    needsReviewReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

taskSchema.index({ projectId: 1, code: 1 }, { unique: true });
taskSchema.index({ projectId: 1, sprintId: 1, executionStatus: 1, boardOrder: 1 });
taskSchema.index({ projectId: 1, userStoryId: 1 });
taskSchema.index({ projectId: 1, assigneeId: 1 });
taskSchema.index({ projectId: 1, approvalStatus: 1 });

const Task = mongoose.model('Task', taskSchema);

module.exports = {
  Task,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_EXECUTION_STATUSES,
  TASK_CODE_STATUSES,
  TASK_REVIEW_STATUSES,
  TASK_TESTING_STATUSES,
};
