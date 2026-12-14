const mongoose = require('mongoose');

const TEAM_ROLE_CATEGORIES = [
  'pm_scrum_master',
  'product_owner',
  'business_analyst',
  'frontend',
  'backend',
  'ui_ux',
  'qa',
  'devops',
  'ai_ml',
  'other',
];

const teamRoleSchema = new mongoose.Schema(
  {
    roleName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: TEAM_ROLE_CATEGORIES, default: 'other' },
    count: { type: Number, required: true, min: 0, max: 50 },
    responsibilities: { type: [String], default: [] },
    requiredSkills: { type: [String], default: [] },
  },
  { _id: false }
);

const teamRecommendationSchema = new mongoose.Schema(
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
    recommendedTeamSize: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
    },
    teamSizeRationale: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    roles: {
      type: [teamRoleSchema],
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

const TeamRecommendation = mongoose.model('TeamRecommendation', teamRecommendationSchema);

module.exports = {
  TeamRecommendation,
  TEAM_ROLE_CATEGORIES,
};
