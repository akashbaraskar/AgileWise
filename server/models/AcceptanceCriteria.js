const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const AC_VERIFICATION_STATUSES = ['pending', 'passed', 'failed'];

function formatGwtStatement(given, when, then) {
  return `GIVEN ${String(given || '').trim()}\nWHEN ${String(when || '').trim()}\nTHEN ${String(then || '').trim()}`;
}

const acceptanceCriteriaSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    userStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      required: [true, 'Parent User Story ID is required'],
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
      required: [true, 'Acceptance Criteria code is required'],
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
      default: '',
    },
    given: {
      type: String,
      required: [true, 'GIVEN precondition is required'],
      trim: true,
      minlength: [3, 'GIVEN condition must be at least 3 characters'],
      maxlength: [1000, 'GIVEN condition cannot exceed 1000 characters'],
    },
    when: {
      type: String,
      required: [true, 'WHEN action is required'],
      trim: true,
      minlength: [3, 'WHEN action must be at least 3 characters'],
      maxlength: [1000, 'WHEN action cannot exceed 1000 characters'],
    },
    then: {
      type: String,
      required: [true, 'THEN expected outcome is required'],
      trim: true,
      minlength: [3, 'THEN outcome must be at least 3 characters'],
      maxlength: [1000, 'THEN outcome cannot exceed 1000 characters'],
    },
    statement: {
      type: String,
      trim: true,
      maxlength: [3200, 'Statement cannot exceed 3200 characters'],
    },
    order: {
      type: Number,
      default: 1,
      min: 1,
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
    verificationStatus: {
      type: String,
      enum: AC_VERIFICATION_STATUSES,
      default: 'pending',
    },
    testingNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Testing notes cannot exceed 2000 characters'],
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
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

acceptanceCriteriaSchema.index({ projectId: 1, code: 1 }, { unique: true });
acceptanceCriteriaSchema.index({ projectId: 1, userStoryId: 1, order: 1 });
acceptanceCriteriaSchema.index({ projectId: 1, approvalStatus: 1 });

const AcceptanceCriteria = mongoose.model('AcceptanceCriteria', acceptanceCriteriaSchema);

module.exports = {
  AcceptanceCriteria,
  AC_VERIFICATION_STATUSES,
  formatGwtStatement,
};
