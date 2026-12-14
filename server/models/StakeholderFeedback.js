const mongoose = require('mongoose');

const FEEDBACK_TARGET_TYPES = ['project', 'requirement', 'user_story', 'sprint'];
const FEEDBACK_CATEGORIES = [
  'feature_request',
  'bug_report',
  'improvement',
  'requirement_clarification',
  'general_feedback',
];
const FEEDBACK_STATUSES = [
  'submitted',
  'under_review',
  'accepted',
  'deferred',
  'resolved',
  'rejected',
];

const stakeholderFeedbackSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorRole: { type: String, trim: true, default: '' },
    targetType: { type: String, enum: FEEDBACK_TARGET_TYPES, default: 'project' },
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    targetCode: { type: String, trim: true, uppercase: true, default: '' },
    category: { type: String, enum: FEEDBACK_CATEGORIES, required: true },
    priority: { type: String, enum: ['must', 'should', 'could', 'wont'], default: 'should' },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, required: true, trim: true, minlength: 5, maxlength: 3000 },
    status: { type: String, enum: FEEDBACK_STATUSES, default: 'submitted' },
    triageNote: { type: String, trim: true, maxlength: 1500, default: '' },
    convertedChangeRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChangeRequest',
      default: null,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    aiTriage: {
      summary: { type: String, trim: true, maxlength: 1500, default: '' },
      suggestedPriority: { type: String, enum: ['must', 'should', 'could', 'wont', 'unset'], default: 'unset' },
      duplicateFeedbackCodes: { type: [String], default: [] },
      relatedRequirementCodes: { type: [String], default: [] },
      relatedStoryCodes: { type: [String], default: [] },
      recommendedBacklogAction: { type: String, trim: true, maxlength: 1200, default: '' },
      confidenceNote: { type: String, trim: true, maxlength: 600, default: '' },
      decisionStatus: {
        type: String,
        enum: ['not_analyzed', 'pending_review', 'approved', 'dismissed'],
        default: 'not_analyzed',
      },
      aiGenerationLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIGenerationLog', default: null },
      analyzedAt: { type: Date, default: null },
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

stakeholderFeedbackSchema.index({ projectId: 1, code: 1 }, { unique: true });
stakeholderFeedbackSchema.index({ projectId: 1, status: 1, createdAt: -1 });

const StakeholderFeedback = mongoose.model('StakeholderFeedback', stakeholderFeedbackSchema);

module.exports = {
  StakeholderFeedback,
  FEEDBACK_TARGET_TYPES,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
};
