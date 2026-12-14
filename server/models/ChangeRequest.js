const mongoose = require('mongoose');

const CHANGE_TYPES = ['modify_requirement', 'add_requirement'];
const CHANGE_PRIORITIES = ['must', 'should', 'could', 'wont'];
const CHANGE_STATUSES = ['pending_review', 'approved', 'rejected'];

const changeRequestSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    changeType: {
      type: String,
      enum: CHANGE_TYPES,
      default: 'modify_requirement',
    },
    targetRequirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
    },
    feedbackId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StakeholderFeedback',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Change request title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Change description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    reason: {
      type: String,
      required: [true, 'Change reason is required'],
      trim: true,
      minlength: [5, 'Reason must be at least 5 characters'],
      maxlength: [2000, 'Reason cannot exceed 2000 characters'],
    },
    priority: {
      type: String,
      enum: CHANGE_PRIORITIES,
      default: 'should',
    },
    proposedRequirementType: {
      type: String,
      trim: true,
      default: 'functional',
    },
    proposedTitle: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    proposedRawText: {
      type: String,
      trim: true,
      maxlength: 10000,
      default: '',
    },
    previousSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    impactAnalysis: {
      summary: { type: String, trim: true, maxlength: 2500, default: '' },
      implementationImpact: { type: String, enum: ['low', 'medium', 'high', 'critical', 'unset'], default: 'unset' },
      affectedEpicCodes: { type: [String], default: [] },
      affectedStoryCodes: { type: [String], default: [] },
      affectedCriteriaCodes: { type: [String], default: [] },
      affectedBacklogCodes: { type: [String], default: [] },
      conflictingRequirementCodes: { type: [String], default: [] },
      suggestedArtifactUpdates: { type: [String], default: [] },
      recommendedBacklogAction: { type: String, trim: true, maxlength: 1500, default: '' },
      analyzedAt: { type: Date, default: null },
      aiGenerationLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIGenerationLog', default: null },
    },
    affectedEpicIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Epic' }],
      default: [],
    },
    affectedStoryIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'UserStory' }],
      default: [],
    },
    affectedCriteriaIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'AcceptanceCriteria' }],
      default: [],
    },
    affectedBacklogIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'BacklogItem' }],
      default: [],
    },
    appliedRequirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
    },
    status: {
      type: String,
      enum: CHANGE_STATUSES,
      default: 'pending_review',
    },
    decisionNote: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

changeRequestSchema.index({ projectId: 1, code: 1 }, { unique: true });
changeRequestSchema.index({ projectId: 1, status: 1, createdAt: -1 });

const ChangeRequest = mongoose.model('ChangeRequest', changeRequestSchema);

module.exports = {
  ChangeRequest,
  CHANGE_TYPES,
  CHANGE_PRIORITIES,
  CHANGE_STATUSES,
};
