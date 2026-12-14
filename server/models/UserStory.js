const mongoose = require('mongoose');
const { PRIORITIES, GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const STORY_POINT_VALUES = [1, 2, 3, 5, 8, 13, 21];
const STORY_EXECUTION_STATUSES = ['not_started', 'in_progress', 'completed'];
const STORY_WORKFLOW_STATUSES = [
  'product_backlog',
  'ready_for_development',
  'in_progress',
  'code_review',
  'testing',
  'done',
  'blocked',
];
const STORY_DEVELOPMENT_STATUSES = [
  'ready_for_development',
  'in_progress',
  'code_review',
  'development_completed',
  'blocked',
];
const STORY_REVIEW_STATUSES = ['not_submitted', 'pending_review', 'changes_requested', 'approved'];
const STORY_QA_STATUSES = ['not_started', 'in_testing', 'passed', 'failed'];

const storyChecklistItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 300,
    },
    required: {
      type: Boolean,
      default: true,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const storyImplementationNoteSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorName: {
      type: String,
      trim: true,
      default: '',
    },
    authorRole: {
      type: String,
      trim: true,
      default: '',
    },
    noteType: {
      type: String,
      enum: ['note', 'comment', 'review', 'blocker'],
      default: 'note',
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

function formatUserStoryDescription(userRole, goal, businessBenefit) {
  const role = String(userRole || '').trim();
  const want = String(goal || '').trim().replace(/^to\s+/i, '');
  const benefit = String(businessBenefit || '').trim();
  return `As a ${role}, I want to ${want}, so that ${benefit}.`;
}

const userStorySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    epicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Epic',
      required: [true, 'Parent Epic ID is required'],
    },
    relatedRequirementIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Requirement' }],
      default: [],
    },
    code: {
      type: String,
      required: [true, 'User Story code is required'],
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'User Story title is required'],
      trim: true,
      minlength: [3, 'User Story title must be at least 3 characters'],
      maxlength: [200, 'User Story title cannot exceed 200 characters'],
    },
    userRole: {
      type: String,
      required: [true, 'User role is required'],
      trim: true,
      minlength: [2, 'User role must be at least 2 characters'],
      maxlength: [120, 'User role cannot exceed 120 characters'],
    },
    goal: {
      type: String,
      required: [true, 'Goal is required'],
      trim: true,
      minlength: [5, 'Goal must be at least 5 characters'],
      maxlength: [1000, 'Goal cannot exceed 1000 characters'],
    },
    businessBenefit: {
      type: String,
      required: [true, 'Business benefit is required'],
      trim: true,
      minlength: [5, 'Business benefit must be at least 5 characters'],
      maxlength: [1000, 'Business benefit cannot exceed 1000 characters'],
    },
    description: {
      type: String,
      required: [true, 'User story description is required'],
      trim: true,
      maxlength: [2500, 'Description cannot exceed 2500 characters'],
    },
    suggestedPriority: {
      type: String,
      enum: PRIORITIES,
      default: 'should',
    },
    estimatedStoryPoints: {
      type: Number,
      default: null,
      validate: {
        validator(val) {
          return val === null || val === undefined || STORY_POINT_VALUES.includes(val);
        },
        message: 'Story points must be a valid Fibonacci estimate (1, 2, 3, 5, 8, 13, 21)',
      },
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
      enum: STORY_EXECUTION_STATUSES,
      default: 'not_started',
    },
    workflowStatus: {
      type: String,
      enum: STORY_WORKFLOW_STATUSES,
      default: 'product_backlog',
    },
    developmentStatus: {
      type: String,
      enum: STORY_DEVELOPMENT_STATUSES,
      default: 'ready_for_development',
    },
    previousWorkflowStatus: {
      type: String,
      enum: STORY_WORKFLOW_STATUSES,
      default: 'ready_for_development',
    },
    assignedDeveloperId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    developmentProgressPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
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
    implementationChecklist: {
      type: [storyChecklistItemSchema],
      default: [],
    },
    implementationNotes: {
      type: [storyImplementationNoteSchema],
      default: [],
    },
    reviewStatus: {
      type: String,
      enum: STORY_REVIEW_STATUSES,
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
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    qaStatus: {
      type: String,
      enum: STORY_QA_STATUSES,
      default: 'not_started',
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
    qaNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    blockedReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    developmentStartedAt: {
      type: Date,
      default: null,
    },
    codeReviewSubmittedAt: {
      type: Date,
      default: null,
    },
    developmentCompletedAt: {
      type: Date,
      default: null,
    },
    boardOrder: {
      type: Number,
      default: 0,
    },
    devVersion: {
      type: Number,
      default: 0,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

userStorySchema.index({ projectId: 1, code: 1 }, { unique: true });
userStorySchema.index({ projectId: 1, epicId: 1, approvalStatus: 1 });
userStorySchema.index({ projectId: 1, approvalStatus: 1, createdAt: 1 });
userStorySchema.index({ projectId: 1, workflowStatus: 1, boardOrder: 1 });
userStorySchema.index({ projectId: 1, relatedRequirementIds: 1 });

const UserStory = mongoose.model('UserStory', userStorySchema);

module.exports = {
  UserStory,
  STORY_POINT_VALUES,
  STORY_EXECUTION_STATUSES,
  STORY_WORKFLOW_STATUSES,
  STORY_DEVELOPMENT_STATUSES,
  STORY_REVIEW_STATUSES,
  STORY_QA_STATUSES,
  formatUserStoryDescription,
};
