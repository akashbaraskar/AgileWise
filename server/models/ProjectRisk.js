const mongoose = require('mongoose');

const RISK_CATEGORIES = [
  'schedule_delay',
  'technical_complexity',
  'scope_expansion',
  'dependency_conflict',
  'team_capacity',
  'external_integration',
  'security',
  'testing_quality',
  'resource_availability',
];

const RISK_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const RISK_LIKELIHOODS = ['low', 'medium', 'high'];
const RISK_STATUSES = ['open', 'monitoring', 'mitigating', 'resolved', 'accepted'];

const projectRiskSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, required: true, trim: true, minlength: 5, maxlength: 2500 },
    category: { type: String, enum: RISK_CATEGORIES, required: true },
    severity: { type: String, enum: RISK_SEVERITIES, default: 'medium' },
    likelihood: { type: String, enum: RISK_LIKELIHOODS, default: 'medium' },
    potentialImpact: { type: String, required: true, trim: true, maxlength: 1500 },
    affectedSprintId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    affectedTaskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    recommendedMitigation: { type: String, trim: true, maxlength: 2000, default: '' },
    ownerMemberId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: RISK_STATUSES, default: 'open' },
    sourceType: { type: String, enum: ['manual', 'ai_suggested'], default: 'manual' },
    isAiSuggestionPendingReview: { type: Boolean, default: false },
    aiGenerationLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIGenerationLog', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

projectRiskSchema.index({ projectId: 1, code: 1 }, { unique: true });
projectRiskSchema.index({ projectId: 1, status: 1, severity: 1 });

const ProjectRisk = mongoose.model('ProjectRisk', projectRiskSchema);

module.exports = {
  ProjectRisk,
  RISK_CATEGORIES,
  RISK_SEVERITIES,
  RISK_LIKELIHOODS,
  RISK_STATUSES,
};
