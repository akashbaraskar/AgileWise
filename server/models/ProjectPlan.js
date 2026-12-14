const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const userPersonaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    goals: { type: String, required: true, trim: true, maxlength: 1000 },
    painPoints: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false }
);

const moduleItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    responsibility: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const componentItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const milestoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    targetWeek: { type: String, required: true, trim: true, maxlength: 80 },
    deliverables: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const phaseSchema = new mongoose.Schema(
  {
    phaseName: { type: String, required: true, trim: true, maxlength: 160 },
    duration: { type: String, required: true, trim: true, maxlength: 80 },
    focus: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const riskSchema = new mongoose.Schema(
  {
    risk: { type: String, required: true, trim: true, maxlength: 600 },
    severity: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    mitigation: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const projectPlanSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      unique: true,
    },
    vision: {
      productVisionStatement: { type: String, trim: true, maxlength: 3000, default: '' },
      problemStatement: { type: String, trim: true, maxlength: 3000, default: '' },
      proposedSolution: { type: String, trim: true, maxlength: 3000, default: '' },
      productObjectives: { type: [String], default: [] },
      targetUsers: { type: String, trim: true, maxlength: 2500, default: '' },
      userPersonas: { type: [userPersonaSchema], default: [] },
      businessGoals: { type: [String], default: [] },
      expectedOutcomes: { type: String, trim: true, maxlength: 3000, default: '' },
      projectScope: { type: String, trim: true, maxlength: 3000, default: '' },
      outOfScopeItems: { type: [String], default: [] },
      keyAssumptions: { type: [String], default: [] },
      constraints: { type: [String], default: [] },
    },
    architecture: {
      architectureStyle: { type: String, trim: true, maxlength: 500, default: '' },
      majorModules: { type: [moduleItemSchema], default: [] },
      systemComponents: { type: [componentItemSchema], default: [] },
      dataFlowOverview: { type: String, trim: true, maxlength: 3000, default: '' },
      externalIntegrations: { type: [String], default: [] },
      securityConsiderations: { type: [String], default: [] },
      scalabilityConsiderations: { type: [String], default: [] },
    },
    timeline: {
      estimatedDuration: { type: String, trim: true, maxlength: 200, default: '' },
      assumptions: { type: [String], default: [] },
      milestones: { type: [milestoneSchema], default: [] },
      phases: { type: [phaseSchema], default: [] },
      technicalRisks: { type: [riskSchema], default: [] },
      dependencies: { type: [String], default: [] },
    },
    generationStatus: {
      type: String,
      enum: GENERATION_STATUSES,
      default: 'generated',
    },
    approvalStatus: {
      type: String,
      enum: APPROVAL_STATUSES,
      default: 'pending_review',
    },
    editedSections: {
      type: [String],
      default: [],
    },
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

const ProjectPlan = mongoose.model('ProjectPlan', projectPlanSchema);

module.exports = {
  ProjectPlan,
};
