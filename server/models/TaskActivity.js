const mongoose = require('mongoose');

const ACTIVITY_ACTION_TYPES = [
  'task_created',
  'status_changed',
  'reordered',
  'assigned',
  'unassigned',
  'edited',
  'effort_logged',
  'comment_added',
  'blocker_reported',
  'blocker_resolved',
  'review_submitted',
  'review_rejected',
  'review_approved',
  'testing_passed',
  'testing_failed',
  'criteria_verified',
  'reallocation_applied',
  'moved_sprint',
];

const taskActivitySchema = new mongoose.Schema(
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
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actionType: {
      type: String,
      enum: ACTIVITY_ACTION_TYPES,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    fromStatus: {
      type: String,
      trim: true,
      default: '',
    },
    toStatus: {
      type: String,
      trim: true,
      default: '',
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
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

taskActivitySchema.index({ projectId: 1, taskId: 1, createdAt: -1 });
taskActivitySchema.index({ projectId: 1, sprintId: 1, createdAt: -1 });

const TaskActivity = mongoose.model('TaskActivity', taskActivitySchema);

module.exports = {
  TaskActivity,
  ACTIVITY_ACTION_TYPES,
};
