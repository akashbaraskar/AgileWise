const mongoose = require('mongoose');

const developerFeedbackSchema = new mongoose.Schema(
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
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'concerned'],
      default: 'neutral',
    },
    feedback: {
      type: String,
      required: [true, 'Feedback is required'],
      trim: true,
      minlength: [3, 'Feedback must be at least 3 characters'],
      maxlength: [2000, 'Feedback cannot exceed 2000 characters'],
    },
    actionSuggestion: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const sprintReviewSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      required: true,
    },
    goalAssessment: {
      type: String,
      enum: ['achieved', 'partially_achieved', 'not_achieved'],
      default: 'partially_achieved',
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    achievements: {
      type: [String],
      default: [],
    },
    incompleteWorkSummary: {
      type: [String],
      default: [],
    },
    carryoverRecommendations: {
      type: [String],
      default: [],
    },
    retrospectiveInsights: {
      wentWell: { type: [String], default: [] },
      needsImprovement: { type: [String], default: [] },
      actionItems: {
        type: [
          {
            title: { type: String, trim: true, maxlength: 200 },
            ownerRole: { type: String, trim: true, maxlength: 120 },
            priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
          },
        ],
        default: [],
      },
    },
    deliveryMetricsSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    developerFeedback: {
      type: [developerFeedbackSchema],
      default: [],
    },
    demonstrationNotes: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    reviewComments: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    storyDecisions: {
      type: [
        {
          userStoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserStory', required: true },
          decision: { type: String, enum: ['accepted', 'rejected', 'carried_over'], default: 'accepted' },
          notes: { type: String, trim: true, maxlength: 1000, default: '' },
        },
      ],
      default: [],
    },
    approvalStatus: {
      type: String,
      enum: ['pending_review', 'approved', 'changes_requested'],
      default: 'pending_review',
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
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

sprintReviewSchema.index({ projectId: 1, sprintId: 1 }, { unique: true });

const SprintReview = mongoose.model('SprintReview', sprintReviewSchema);

module.exports = {
  SprintReview,
};
