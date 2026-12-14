const mongoose = require('mongoose');

const PROJECT_HEALTH_VALUES = ['on_track', 'at_risk', 'critical', 'insufficient_data'];
const RECOMMENDATION_DECISIONS = ['advisory', 'approved', 'dismissed'];

const recommendationItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    supportingMetrics: { type: [String], default: [] },
    affectedArtifacts: { type: [String], default: [] },
    suggestedAction: { type: String, required: true, trim: true, maxlength: 1000 },
    expectedBenefit: { type: String, trim: true, maxlength: 1000, default: '' },
    confidenceNote: { type: String, trim: true, maxlength: 600, default: '' },
    status: { type: String, enum: RECOMMENDATION_DECISIONS, default: 'advisory' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, maxlength: 800, default: '' },
  },
  { _id: true }
);

const projectAnalysisSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    overallHealth: { type: String, enum: PROJECT_HEALTH_VALUES, required: true },
    executiveSummary: { type: String, required: true, trim: true, maxlength: 3000 },
    healthExplanation: { type: String, required: true, trim: true, maxlength: 2000 },
    majorDeliveryRisks: { type: [String], default: [] },
    technicalBottlenecks: { type: [String], default: [] },
    teamWorkloadConcerns: { type: [String], default: [] },
    scheduleConcerns: { type: [String], default: [] },
    scopeManagementConcerns: { type: [String], default: [] },
    qualityConcerns: { type: [String], default: [] },
    missingRequirementCoverage: { type: [String], default: [] },
    recommendations: { type: [recommendationItemSchema], default: [] },
    suggestedUpcomingPriorities: { type: [String], default: [] },
    forecastAnalysis: {
      baselineRemainingSprints: { type: Number, min: 0, default: null },
      baselineForecastDate: { type: String, trim: true, default: '' },
      narrative: { type: String, trim: true, maxlength: 2000, default: '' },
      assumptions: { type: [String], default: [] },
      forecastRisks: { type: [String], default: [] },
      uncertaintyNote: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    metricsSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    aiGenerationLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIGenerationLog', default: null },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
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

projectAnalysisSchema.index({ projectId: 1, createdAt: -1 });

const ProjectAnalysis = mongoose.model('ProjectAnalysis', projectAnalysisSchema);

module.exports = {
  ProjectAnalysis,
  PROJECT_HEALTH_VALUES,
  RECOMMENDATION_DECISIONS,
};
