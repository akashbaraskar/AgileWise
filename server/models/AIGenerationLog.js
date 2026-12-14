const mongoose = require('mongoose');

const GENERATION_STAGES = [
  'vision_generation',
  'project_plan_generation',
  'project_plan_section_regeneration',
  'requirement_suggestion',
  'requirement_analysis',
  'epic_generation',
  'user_story_generation',
  'acceptance_criteria_generation',
  'product_backlog_generation',
  'product_backlog_analysis',
  'sprint_plan_generation',
  'task_decomposition_generation',
  'task_allocation_generation',
  'sprint_plan_analysis',
  'sprint_progress_analysis',
  'task_reallocation',
  'test_case_generation',
  'sprint_review',
  'project_analysis',
  'delivery_forecast',
  'risk_recommendation',
  'stakeholder_feedback_analysis',
  'change_impact_analysis',
  'next_sprint_recommendation',
  'project_report_generation',
  'task_development_guide',
  'task_implementation_prompt',
];

const LOG_STATUSES = ['pending', 'completed', 'failed'];

const aiGenerationLogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    stage: {
      type: String,
      enum: GENERATION_STAGES,
      required: [true, 'Generation stage is required'],
    },
    scopeKey: {
      type: String,
      trim: true,
      default: 'project',
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Triggering user is required'],
    },
    modelName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: LOG_STATUSES,
      default: 'pending',
    },
    latencyMs: {
      type: Number,
      min: 0,
      default: 0,
    },
    tokenUsage: {
      promptTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    inputSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    parsedOutput: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    generatedCount: {
      type: Number,
      default: 0,
    },
    generatedArtifactIds: {
      type: [mongoose.Schema.Types.ObjectId],
      default: [],
    },
    errorCode: {
      type: String,
      trim: true,
      default: null,
    },
    errorMessage: {
      type: String,
      trim: true,
      maxlength: 1000,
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

aiGenerationLogSchema.index({ projectId: 1, stage: 1, createdAt: -1 });
aiGenerationLogSchema.index({ projectId: 1, stage: 1, scopeKey: 1, status: 1 });

const AIGenerationLog = mongoose.model('AIGenerationLog', aiGenerationLogSchema);

module.exports = {
  AIGenerationLog,
  GENERATION_STAGES,
  LOG_STATUSES,
};
