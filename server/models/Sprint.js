const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const SPRINT_EXECUTION_STATUSES = ['planned', 'active', 'completed', 'cancelled'];

const sprintStoryAssignmentSchema = new mongoose.Schema(
  {
    userStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      required: true,
    },
    backlogItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BacklogItem',
      default: null,
    },
    storyPoints: {
      type: Number,
      min: 0,
      default: 0,
    },
    assignmentRationale: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
  },
  { _id: false }
);

const sprintSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    sprintNumber: {
      type: Number,
      required: [true, 'Sprint number is required'],
      min: 1,
    },
    code: {
      type: String,
      required: [true, 'Sprint code is required'],
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Sprint name is required'],
      trim: true,
      minlength: [2, 'Sprint name must be at least 2 characters'],
      maxlength: [160, 'Sprint name cannot exceed 160 characters'],
    },
    goal: {
      type: String,
      required: [true, 'Sprint goal is required'],
      trim: true,
      minlength: [5, 'Sprint goal must be at least 5 characters'],
      maxlength: [1500, 'Sprint goal cannot exceed 1500 characters'],
    },
    durationWeeks: {
      type: Number,
      min: 1,
      max: 4,
      default: 2,
    },
    durationDays: {
      type: Number,
      min: 5,
      max: 30,
      default: 14,
    },
    relativeWindow: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    plannedStartDate: {
      type: Date,
      default: null,
    },
    plannedEndDate: {
      type: Date,
      default: null,
    },
    actualStartDate: {
      type: Date,
      default: null,
    },
    actualEndDate: {
      type: Date,
      default: null,
    },
    assignedStories: {
      type: [sprintStoryAssignmentSchema],
      default: [],
    },
    totalStoryPoints: {
      type: Number,
      min: 0,
      default: 0,
    },
    initialCommittedPoints: {
      type: Number,
      min: 0,
      default: null,
    },
    initialCommittedStoriesCount: {
      type: Number,
      min: 0,
      default: null,
    },
    estimatedCapacityPoints: {
      type: Number,
      min: 1,
      default: 20,
    },
    estimatedCapacityHours: {
      type: Number,
      min: 0,
      default: 0,
    },
    plannedWorkloadHours: {
      type: Number,
      min: 0,
      default: 0,
    },
    expectedDeliverables: {
      type: [String],
      default: [],
    },
    milestones: {
      type: [String],
      default: [],
    },
    dependencies: {
      type: [String],
      default: [],
    },
    risks: {
      type: [String],
      default: [],
    },
    planningRationale: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    capacityWarningsReviewed: {
      type: Boolean,
      default: false,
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
      enum: SPRINT_EXECUTION_STATUSES,
      default: 'planned',
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completionSnapshot: {
      type: mongoose.Schema.Types.Mixed,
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

sprintSchema.index({ projectId: 1, sprintNumber: 1 }, { unique: true });
sprintSchema.index({ projectId: 1, code: 1 }, { unique: true });
sprintSchema.index({ projectId: 1, executionStatus: 1 });
sprintSchema.index({ projectId: 1, approvalStatus: 1 });

const Sprint = mongoose.model('Sprint', sprintSchema);

module.exports = {
  Sprint,
  SPRINT_EXECUTION_STATUSES,
};
