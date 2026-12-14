const mongoose = require('mongoose');

const SOURCE_TYPES = [
  'stakeholder_form',
  'meeting_notes',
  'email',
  'interview',
  'document',
  'other',
];

const REQUIREMENT_TYPES = [
  'unclassified',
  'functional',
  'non_functional',
  'business',
  'user',
  'technical',
  'mixed',
];

const SUGGESTED_PRIORITIES = ['must', 'should', 'could', 'wont', 'unset'];

const REQUIREMENT_STATUSES = [
  'submitted',
  'analyzing',
  'analyzed',
  'clarification_needed',
  'approved',
  'rejected',
  'implemented',
];

const ambiguityFlagSchema = new mongoose.Schema(
  {
    issue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    severity: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    affectedExcerpt: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    clarificationQuestion: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    resolved: {
      type: Boolean,
      default: false,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const requirementSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    code: {
      type: String,
      required: [true, 'Requirement code is required'],
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Requirement title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    rawText: {
      type: String,
      required: [true, 'Requirement description is required'],
      trim: true,
      minlength: [10, 'Requirement description must be at least 10 characters'],
      maxlength: [10000, 'Requirement description cannot exceed 10000 characters'],
    },
    sourceType: {
      type: String,
      enum: SOURCE_TYPES,
      default: 'stakeholder_form',
    },
    category: {
      type: String,
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters'],
      default: '',
    },
    stakeholderInfo: {
      type: String,
      trim: true,
      maxlength: [200, 'Stakeholder information cannot exceed 200 characters'],
      default: '',
    },
    additionalNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Additional notes cannot exceed 2000 characters'],
      default: '',
    },
    businessValue: {
      type: String,
      trim: true,
      maxlength: [1000, 'Business value cannot exceed 1000 characters'],
      default: '',
    },
    rationale: {
      type: String,
      trim: true,
      maxlength: [1000, 'Rationale cannot exceed 1000 characters'],
      default: '',
    },
    relatedObjective: {
      type: String,
      trim: true,
      maxlength: [500, 'Related objective cannot exceed 500 characters'],
      default: '',
    },
    generationStatus: {
      type: String,
      enum: ['generated', 'edited', 'manual'],
      default: 'manual',
    },
    approvalStatus: {
      type: String,
      enum: ['pending_review', 'approved', 'rejected'],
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
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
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
    requirementType: {
      type: String,
      enum: REQUIREMENT_TYPES,
      default: 'unclassified',
    },
    nfrCategories: {
      type: [String],
      default: [],
    },
    suggestedPriority: {
      type: String,
      enum: SUGGESTED_PRIORITIES,
      default: 'unset',
    },
    status: {
      type: String,
      enum: REQUIREMENT_STATUSES,
      default: 'submitted',
    },
    ambiguityFlags: {
      type: [ambiguityFlagSchema],
      default: [],
    },
    completenessScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    completenessExplanation: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    latestAnalysisId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AiAnalysis',
      default: null,
    },
    parentRequirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Submitter is required'],
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    versionHistory: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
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

requirementSchema.index({ projectId: 1, code: 1 }, { unique: true });
requirementSchema.index({ projectId: 1, status: 1, createdAt: -1 });
requirementSchema.index({ projectId: 1, requirementType: 1, suggestedPriority: 1 });
requirementSchema.index({ title: 'text', rawText: 'text' });

const Requirement = mongoose.model('Requirement', requirementSchema);

module.exports = {
  Requirement,
  SOURCE_TYPES,
  REQUIREMENT_TYPES,
  SUGGESTED_PRIORITIES,
  REQUIREMENT_STATUSES,
};
