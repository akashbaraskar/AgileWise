const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const SPRINT_ANALYSIS_CATEGORIES = [
  'overloaded_sprint',
  'unrealistic_deadline',
  'missing_task',
  'incorrect_allocation',
  'dependency_conflict',
  'insufficient_testing',
  'unbalanced_workload',
  'missing_skills',
  'delivery_risk',
  'capacity_limitation',
];

const releaseMilestoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    targetSprintNumber: { type: Number, required: true, min: 1 },
    deliverables: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const sprintPlanRiskSchema = new mongoose.Schema(
  {
    risk: { type: String, required: true, trim: true, maxlength: 600 },
    severity: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    mitigation: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const sprintAnalysisIssueSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: SPRINT_ANALYSIS_CATEGORIES,
      required: true,
    },
    severity: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    affectedSprintNumbers: { type: [Number], default: [] },
    affectedTaskCodes: { type: [String], default: [] },
    affectedStoryCodes: { type: [String], default: [] },
    suggestedSolution: { type: String, required: true, trim: true, maxlength: 1500 },
    status: {
      type: String,
      enum: ['advisory', 'acknowledged', 'dismissed'],
      default: 'advisory',
    },
  },
  { _id: true }
);

const sprintPlanSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      unique: true,
    },
    totalSprints: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
      default: 1,
    },
    sprintDurationWeeks: {
      type: Number,
      required: true,
      min: 1,
      max: 4,
      default: 2,
    },
    sprintDurationDays: {
      type: Number,
      required: true,
      min: 5,
      max: 30,
      default: 14,
    },
    estimatedProjectDuration: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    suggestedSprintCapacityPoints: {
      type: Number,
      min: 1,
      max: 500,
      default: 20,
    },
    projectStartDate: {
      type: Date,
      default: null,
    },
    developmentSequence: {
      type: [String],
      default: [],
    },
    testingStrategy: {
      type: String,
      trim: true,
      maxlength: 2500,
      default: '',
    },
    releaseMilestones: {
      type: [releaseMilestoneSchema],
      default: [],
    },
    majorRisks: {
      type: [sprintPlanRiskSchema],
      default: [],
    },
    planningAssumptions: {
      type: [String],
      default: [],
    },
    configurationRationale: {
      type: String,
      trim: true,
      maxlength: 2500,
      default: '',
    },
    oversizedStoriesFlagged: {
      type: [
        {
          userStoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserStory' },
          code: { type: String, trim: true },
          title: { type: String, trim: true },
          storyPoints: { type: Number },
          recommendation: { type: String, trim: true, maxlength: 1000 },
        },
      ],
      default: [],
      _id: false,
    },
    unplannedBacklogSummary: {
      type: [
        {
          backlogItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'BacklogItem' },
          userStoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserStory' },
          code: { type: String, trim: true },
          reason: { type: String, trim: true, maxlength: 500 },
        },
      ],
      default: [],
      _id: false,
    },
    latestAnalysis: {
      analyzedAt: { type: Date, default: null },
      analyzedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      aiGenerationLogId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AIGenerationLog',
        default: null,
      },
      overallHealthScore: { type: Number, min: 0, max: 100, default: null },
      summary: { type: String, trim: true, maxlength: 3000, default: '' },
      issues: {
        type: [sprintAnalysisIssueSchema],
        default: [],
      },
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
    kanbanReady: {
      type: Boolean,
      default: false,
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

const SprintPlan = mongoose.model('SprintPlan', sprintPlanSchema);

module.exports = {
  SprintPlan,
  SPRINT_ANALYSIS_CATEGORIES,
};
