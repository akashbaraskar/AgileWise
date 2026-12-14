const mongoose = require('mongoose');

const BACKLOG_ANALYSIS_CATEGORIES = [
  'missing_feature',
  'duplicate_item',
  'incorrect_priority',
  'unclear_story',
  'oversized_story',
  'dependency_conflict',
  'mvp_scope_issue',
  'technical_risk',
  'estimation_inconsistency',
];

const circularDependencyWarningSchema = new mongoose.Schema(
  {
    cycleCodes: { type: [String], default: [] },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    resolutionRecommendation: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false }
);

const analysisRecommendationSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: BACKLOG_ANALYSIS_CATEGORIES,
      required: true,
    },
    severity: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    affectedCodes: {
      type: [String],
      default: [],
    },
    suggestedAction: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    status: {
      type: String,
      enum: ['advisory', 'acknowledged', 'dismissed'],
      default: 'advisory',
    },
  },
  { _id: true }
);

const productBacklogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      unique: true,
    },
    mvpScopeSummary: {
      mvpObjectives: { type: [String], default: [] },
      essentialFeatures: { type: [String], default: [] },
      optionalFeatures: { type: [String], default: [] },
      deferredFeatures: { type: [String], default: [] },
      majorMvpRisks: { type: [String], default: [] },
      reviewed: { type: Boolean, default: false },
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      reviewedAt: { type: Date, default: null },
    },
    dependencyHealth: {
      hasCircularDependencies: { type: Boolean, default: false },
      circularDependencyWarnings: {
        type: [circularDependencyWarningSchema],
        default: [],
      },
    },
    latestAnalysis: {
      analyzedAt: { type: Date, default: null },
      analyzedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      aiGenerationLogId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AIGenerationLog',
        default: null,
      },
      overallHealthScore: { type: Number, min: 0, max: 100, default: null },
      summary: { type: String, trim: true, maxlength: 3000, default: '' },
      recommendations: {
        type: [analysisRecommendationSchema],
        default: [],
      },
    },
    workflowStatus: {
      type: String,
      enum: ['not_started', 'in_review', 'completed'],
      default: 'not_started',
    },
    sprintPlanningReady: {
      type: Boolean,
      default: false,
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
    lastGeneratedAt: {
      type: Date,
      default: null,
    },
    lastGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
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

const ProductBacklog = mongoose.model('ProductBacklog', productBacklogSchema);

module.exports = {
  ProductBacklog,
  BACKLOG_ANALYSIS_CATEGORIES,
};
