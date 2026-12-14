const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [3, 'Project name must be at least 3 characters'],
      maxlength: [120, 'Project name cannot exceed 120 characters'],
    },
    key: {
      type: String,
      required: [true, 'Project key is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Project key must be at least 2 characters'],
      maxlength: [10, 'Project key cannot exceed 10 characters'],
      match: [/^[A-Z0-9]+$/, 'Project key must contain only uppercase letters and numbers'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    vision: {
      productVision: {
        type: String,
        trim: true,
        maxlength: [3000, 'Product vision cannot exceed 3000 characters'],
        default: '',
      },
      problemStatement: {
        type: String,
        trim: true,
        maxlength: [3000, 'Problem statement cannot exceed 3000 characters'],
        default: '',
      },
      targetUsers: {
        type: String,
        trim: true,
        maxlength: [2000, 'Target users cannot exceed 2000 characters'],
        default: '',
      },
      businessGoals: {
        type: String,
        trim: true,
        maxlength: [3000, 'Business goals cannot exceed 3000 characters'],
        default: '',
      },
      projectScope: {
        type: String,
        trim: true,
        maxlength: [3000, 'Project scope cannot exceed 3000 characters'],
        default: '',
      },
      expectedOutcomes: {
        type: String,
        trim: true,
        maxlength: [3000, 'Expected outcomes cannot exceed 3000 characters'],
        default: '',
      },
      constraints: {
        type: String,
        trim: true,
        maxlength: [3000, 'Constraints cannot exceed 3000 characters'],
        default: '',
      },
      additionalContext: {
        type: String,
        trim: true,
        maxlength: [4000, 'Additional context cannot exceed 4000 characters'],
        default: '',
      },
      updatedAt: {
        type: Date,
        default: null,
      },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
    },
    status: {
      type: String,
      enum: ['active', 'on_hold', 'archived', 'completed'],
      default: 'active',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
    },
    counters: {
      requirement: { type: Number, default: 0 },
      epic: { type: Number, default: 0 },
      story: { type: Number, default: 0 },
      acceptanceCriteria: { type: Number, default: 0 },
      backlogItem: { type: Number, default: 0 },
      sprint: { type: Number, default: 0 },
      task: { type: Number, default: 0 },
      risk: { type: Number, default: 0 },
      feedback: { type: Number, default: 0 },
      report: { type: Number, default: 0 },
      testCase: { type: Number, default: 0 },
      bug: { type: Number, default: 0 },
      changeRequest: { type: Number, default: 0 },
    },
    workflowMeta: {
      visionUpdatedAt: { type: Date, default: null },
      visionApprovalStatus: {
        type: String,
        enum: ['pending_review', 'approved', 'changes_requested'],
        default: 'pending_review',
      },
      visionApprovedAt: { type: Date, default: null },
      visionApprovedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      requirementsUpdatedAt: { type: Date, default: null },
      epicsUpdatedAt: { type: Date, default: null },
      storiesUpdatedAt: { type: Date, default: null },
      criteriaUpdatedAt: { type: Date, default: null },
      backlogUpdatedAt: { type: Date, default: null },
      backlogCompletedAt: { type: Date, default: null },
      backlogCompletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      sprintPlanningReady: { type: Boolean, default: false },
      sprintPlanningUpdatedAt: { type: Date, default: null },
      sprintPlanApprovedAt: { type: Date, default: null },
      sprintPlanApprovedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      activeSprintId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Sprint',
        default: null,
      },
      developmentStartedAt: { type: Date, default: null },
      developmentStartedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      kanbanReady: { type: Boolean, default: false },
      kanbanCompletedAt: { type: Date, default: null },
      kanbanCompletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      testingUpdatedAt: { type: Date, default: null },
      sprintReviewCompletedAt: { type: Date, default: null },
      feedbackUpdatedAt: { type: Date, default: null },
      changesUpdatedAt: { type: Date, default: null },
      nextSprintPreparedAt: { type: Date, default: null },
      currentIterationNumber: { type: Number, default: 1, min: 1 },
      projectCompletedAt: { type: Date, default: null },
      projectCompletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
    },
    settings: {
      defaultSprintLengthDays: { type: Number, default: 14, min: 7, max: 30 },
      storyPointScale: { type: [Number], default: [1, 2, 3, 5, 8, 13, 21] },
      timezone: { type: String, trim: true, default: 'UTC' },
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

projectSchema.index({ ownerId: 1, status: 1 });

module.exports = mongoose.model('Project', projectSchema);
