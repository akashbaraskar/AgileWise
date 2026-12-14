const mongoose = require('mongoose');

const REALLOCATION_DECISIONS = ['pending', 'approved', 'rejected', 'stale'];

const reallocationItemSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    taskCode: {
      type: String,
      trim: true,
      uppercase: true,
      required: true,
    },
    taskTitle: {
      type: String,
      trim: true,
      default: '',
    },
    fromAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fromAssigneeName: {
      type: String,
      trim: true,
      default: 'Unassigned',
    },
    toAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    toAssigneeName: {
      type: String,
      trim: true,
      required: true,
    },
    toRole: {
      type: String,
      trim: true,
      default: '',
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1200,
      required: true,
    },
    expectedImpact: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: REALLOCATION_DECISIONS,
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    decisionNote: {
      type: String,
      trim: true,
      maxlength: 800,
      default: '',
    },
  },
  { _id: true }
);

const taskReallocationRecommendationSchema = new mongoose.Schema(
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
    summary: {
      type: String,
      trim: true,
      maxlength: 2000,
      required: true,
    },
    recommendations: {
      type: [reallocationItemSchema],
      default: [],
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

taskReallocationRecommendationSchema.index({ projectId: 1, sprintId: 1, createdAt: -1 });

const TaskReallocationRecommendation = mongoose.model(
  'TaskReallocationRecommendation',
  taskReallocationRecommendationSchema
);

module.exports = {
  TaskReallocationRecommendation,
  REALLOCATION_DECISIONS,
};
