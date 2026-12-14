const mongoose = require('mongoose');

const SPRINT_HEALTH_LEVELS = ['on_track', 'at_risk', 'critical'];

const sprintAnalysisSchema = new mongoose.Schema(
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
    overallHealth: {
      type: String,
      enum: SPRINT_HEALTH_LEVELS,
      required: true,
    },
    healthScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 70,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    bottlenecks: {
      type: [
        {
          title: { type: String, trim: true, maxlength: 200 },
          severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
          description: { type: String, trim: true, maxlength: 1000 },
          affectedTaskCodes: { type: [String], default: [] },
        },
      ],
      default: [],
    },
    atRiskTaskCodes: {
      type: [String],
      default: [],
    },
    recommendations: {
      type: [
        {
          title: { type: String, trim: true, maxlength: 200 },
          actionType: { type: String, trim: true, maxlength: 80, default: 'process' },
          rationale: { type: String, trim: true, maxlength: 1000 },
          priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
        },
      ],
      default: [],
    },
    metricsSnapshot: {
      type: mongoose.Schema.Types.Mixed,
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

sprintAnalysisSchema.index({ projectId: 1, sprintId: 1, createdAt: -1 });

const SprintAnalysis = mongoose.model('SprintAnalysis', sprintAnalysisSchema);

module.exports = {
  SprintAnalysis,
  SPRINT_HEALTH_LEVELS,
};
