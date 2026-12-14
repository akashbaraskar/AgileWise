const mongoose = require('mongoose');

const TECH_CATEGORIES = [
  'frontend',
  'backend',
  'database',
  'authentication',
  'ai_ml',
  'cloud_hosting',
  'devops',
  'testing',
  'external_integrations',
];

const techItemSchema = new mongoose.Schema(
  {
    category: { type: String, enum: TECH_CATEGORIES, required: true },
    technologyName: { type: String, required: true, trim: true, maxlength: 160 },
    purpose: { type: String, required: true, trim: true, maxlength: 800 },
    suitabilityReason: { type: String, required: true, trim: true, maxlength: 1200 },
    alternatives: { type: [String], default: [] },
  },
  { _id: false }
);

const technologyRecommendationSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      unique: true,
    },
    projectPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectPlan',
      default: null,
    },
    stackRationale: {
      type: String,
      trim: true,
      maxlength: 2500,
      default: '',
    },
    technologies: {
      type: [techItemSchema],
      default: [],
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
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

const TechnologyRecommendation = mongoose.model(
  'TechnologyRecommendation',
  technologyRecommendationSchema
);

module.exports = {
  TechnologyRecommendation,
  TECH_CATEGORIES,
};
