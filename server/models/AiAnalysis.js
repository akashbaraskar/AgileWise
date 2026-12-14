const mongoose = require('mongoose');
const { SOURCE_TYPES } = require('./Requirement');

const AI_ANALYSIS_STATUSES = [
  'pending',
  'completed',
  'failed',
  'partially_approved',
  'approved',
];

const aiAnalysisSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Initiating user is required'],
    },
    modelName: {
      type: String,
      required: true,
      trim: true,
    },
    inputTitle: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    inputText: {
      type: String,
      required: [true, 'Original stakeholder input text is required'],
      trim: true,
      maxlength: 10000,
    },
    sourceType: {
      type: String,
      enum: SOURCE_TYPES,
      default: 'stakeholder_form',
    },
    status: {
      type: String,
      enum: AI_ANALYSIS_STATUSES,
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
    parsedOutput: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    approvalSummary: {
      approvedAt: { type: Date, default: null },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      createdRequirementIds: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Requirement' }],
        default: [],
      },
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

aiAnalysisSchema.index({ projectId: 1, requirementId: 1, createdAt: -1 });
aiAnalysisSchema.index({ projectId: 1, createdAt: -1 });

const AiAnalysis = mongoose.model('AiAnalysis', aiAnalysisSchema);

module.exports = {
  AiAnalysis,
  AI_ANALYSIS_STATUSES,
};
