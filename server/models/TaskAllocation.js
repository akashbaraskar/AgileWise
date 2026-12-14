const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const taskAllocationSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      required: [true, 'Sprint ID is required'],
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: [true, 'Task ID is required'],
    },
    recommendedRole: {
      type: String,
      required: [true, 'Recommended role is required'],
      trim: true,
      maxlength: 120,
    },
    suggestedAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedMemberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    estimatedHours: {
      type: Number,
      required: true,
      min: 0,
    },
    assignmentRationale: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    workloadImpact: {
      type: String,
      trim: true,
      maxlength: 1000,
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

taskAllocationSchema.index({ projectId: 1, taskId: 1 }, { unique: true });
taskAllocationSchema.index({ projectId: 1, sprintId: 1 });
taskAllocationSchema.index({ projectId: 1, assignedMemberId: 1 });

const TaskAllocation = mongoose.model('TaskAllocation', taskAllocationSchema);

module.exports = {
  TaskAllocation,
};
