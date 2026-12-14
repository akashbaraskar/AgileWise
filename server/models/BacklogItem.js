const mongoose = require('mongoose');
const { PRIORITIES, GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');
const { STORY_POINT_VALUES } = require('./UserStory');

const COMPLEXITY_LEVELS = ['low', 'medium', 'high', 'very_high'];
const MVP_CLASSIFICATIONS = ['mvp', 'post_mvp', 'future_scope'];
const DEPENDENCY_TYPES = [
  'technical',
  'functional',
  'data',
  'security',
  'infrastructure',
  'external',
];

const backlogDependencySchema = new mongoose.Schema(
  {
    prerequisiteStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      required: [true, 'Prerequisite user story ID is required'],
    },
    prerequisiteBacklogItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BacklogItem',
      default: null,
    },
    dependencyType: {
      type: String,
      enum: DEPENDENCY_TYPES,
      default: 'technical',
    },
    reason: {
      type: String,
      required: [true, 'Dependency reason is required'],
      trim: true,
      maxlength: [1000, 'Dependency reason cannot exceed 1000 characters'],
    },
  },
  { _id: true }
);

const backlogItemSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    code: {
      type: String,
      required: [true, 'Backlog item code is required'],
      uppercase: true,
      trim: true,
    },
    userStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      required: [true, 'User story reference is required'],
    },
    epicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Epic',
      required: [true, 'Parent epic reference is required'],
    },
    relatedRequirementIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Requirement' }],
      default: [],
    },
    relatedAcceptanceCriteriaIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'AcceptanceCriteria' }],
      default: [],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2500, 'Description cannot exceed 2500 characters'],
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      required: [true, 'MoSCoW priority is required'],
      default: 'should',
    },
    aiRecommendedPriority: {
      type: String,
      enum: PRIORITIES,
      default: 'should',
    },
    priorityRationale: {
      type: String,
      trim: true,
      maxlength: [2000, 'Priority rationale cannot exceed 2000 characters'],
      default: '',
    },
    businessValueScore: {
      type: Number,
      min: [1, 'Business value score must be at least 1'],
      max: [100, 'Business value score cannot exceed 100'],
      default: 50,
    },
    estimatedStoryPoints: {
      type: Number,
      required: [true, 'Estimated story points are required'],
      validate: {
        validator(val) {
          return STORY_POINT_VALUES.includes(val);
        },
        message: 'Story points must be a valid Fibonacci estimate (1, 2, 3, 5, 8, 13, 21)',
      },
    },
    aiEstimatedStoryPoints: {
      type: Number,
      default: null,
      validate: {
        validator(val) {
          return val === null || val === undefined || STORY_POINT_VALUES.includes(val);
        },
        message: 'AI story points must be a valid Fibonacci estimate (1, 2, 3, 5, 8, 13, 21)',
      },
    },
    complexityLevel: {
      type: String,
      enum: COMPLEXITY_LEVELS,
      default: 'medium',
    },
    estimationRationale: {
      type: String,
      trim: true,
      maxlength: [2000, 'Estimation rationale cannot exceed 2000 characters'],
      default: '',
    },
    technicalRisks: {
      type: [String],
      default: [],
    },
    estimationAssumptions: {
      type: [String],
      default: [],
    },
    needsDecomposition: {
      type: Boolean,
      default: false,
    },
    decompositionReason: {
      type: String,
      trim: true,
      maxlength: [1000, 'Decomposition reason cannot exceed 1000 characters'],
      default: '',
    },
    dependencies: {
      type: [backlogDependencySchema],
      default: [],
    },
    implementationOrder: {
      type: Number,
      required: [true, 'Implementation order is required'],
      min: [1, 'Implementation order must be at least 1'],
    },
    aiRecommendedOrder: {
      type: Number,
      default: 1,
      min: 1,
    },
    mvpClassification: {
      type: String,
      enum: MVP_CLASSIFICATIONS,
      default: 'mvp',
    },
    mvpRationale: {
      type: String,
      trim: true,
      maxlength: [2000, 'MVP rationale cannot exceed 2000 characters'],
      default: '',
    },
    recommendedTeamRole: {
      type: String,
      trim: true,
      maxlength: [120, 'Recommended team role cannot exceed 120 characters'],
      default: '',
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
    manualOverrides: {
      type: [String],
      default: [],
    },
    needsReview: {
      type: Boolean,
      default: false,
    },
    needsReviewReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    aiGenerationLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIGenerationLog',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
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

backlogItemSchema.index({ projectId: 1, code: 1 }, { unique: true });
backlogItemSchema.index({ projectId: 1, userStoryId: 1 }, { unique: true });
backlogItemSchema.index({ projectId: 1, implementationOrder: 1 });
backlogItemSchema.index({ projectId: 1, approvalStatus: 1, priority: 1 });
backlogItemSchema.index({ projectId: 1, mvpClassification: 1 });
backlogItemSchema.index({ projectId: 1, epicId: 1 });

const BacklogItem = mongoose.model('BacklogItem', backlogItemSchema);

module.exports = {
  BacklogItem,
  COMPLEXITY_LEVELS,
  MVP_CLASSIFICATIONS,
  DEPENDENCY_TYPES,
  STORY_POINT_VALUES,
};
