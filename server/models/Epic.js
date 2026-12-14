const mongoose = require('mongoose');

const PRIORITIES = ['must', 'should', 'could', 'wont'];
const GENERATION_STATUSES = ['generated', 'edited', 'manual'];
const APPROVAL_STATUSES = ['pending_review', 'approved', 'rejected'];

const epicSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    code: {
      type: String,
      required: [true, 'Epic code is required'],
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Epic title is required'],
      trim: true,
      minlength: [3, 'Epic title must be at least 3 characters'],
      maxlength: [200, 'Epic title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Epic description is required'],
      trim: true,
      minlength: [10, 'Epic description must be at least 10 characters'],
      maxlength: [4000, 'Epic description cannot exceed 4000 characters'],
    },
    businessValue: {
      type: String,
      required: [true, 'Business value is required'],
      trim: true,
      minlength: [5, 'Business value must be at least 5 characters'],
      maxlength: [2000, 'Business value cannot exceed 2000 characters'],
    },
    relatedRequirementIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Requirement' }],
      default: [],
    },
    suggestedPriority: {
      type: String,
      enum: PRIORITIES,
      default: 'should',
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
    missingInfoNotes: {
      type: [String],
      default: [],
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

epicSchema.index({ projectId: 1, code: 1 }, { unique: true });
epicSchema.index({ projectId: 1, approvalStatus: 1, createdAt: 1 });
epicSchema.index({ projectId: 1, relatedRequirementIds: 1 });

const Epic = mongoose.model('Epic', epicSchema);

module.exports = {
  Epic,
  PRIORITIES,
  GENERATION_STATUSES,
  APPROVAL_STATUSES,
};
