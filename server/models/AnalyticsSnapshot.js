const mongoose = require('mongoose');

const analyticsSnapshotSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    snapshotDate: {
      type: String,
      required: true,
      trim: true, // YYYY-MM-DD in project timezone
    },
    committedStoryPoints: { type: Number, min: 0, default: 0 },
    completedStoryPoints: { type: Number, min: 0, default: 0 },
    remainingStoryPoints: { type: Number, min: 0, default: 0 },
    taskCounts: {
      todo: { type: Number, min: 0, default: 0 },
      in_progress: { type: Number, min: 0, default: 0 },
      in_review: { type: Number, min: 0, default: 0 },
      testing: { type: Number, min: 0, default: 0 },
      blocked: { type: Number, min: 0, default: 0 },
      done: { type: Number, min: 0, default: 0 },
    },
    blockedTasksCount: { type: Number, min: 0, default: 0 },
    overdueTasksCount: { type: Number, min: 0, default: 0 },
    teamCapacityHours: { type: Number, min: 0, default: 0 },
    estimatedHours: { type: Number, min: 0, default: 0 },
    actualHours: { type: Number, min: 0, default: 0 },
    totalRequirements: { type: Number, min: 0, default: 0 },
    approvedRequirements: { type: Number, min: 0, default: 0 },
    totalStories: { type: Number, min: 0, default: 0 },
    completedStories: { type: Number, min: 0, default: 0 },
    scopeChanges: {
      addedPoints: { type: Number, min: 0, default: 0 },
      removedPoints: { type: Number, min: 0, default: 0 },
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

analyticsSnapshotSchema.index({ projectId: 1, sprintId: 1, snapshotDate: 1 }, { unique: true });
analyticsSnapshotSchema.index({ projectId: 1, snapshotDate: 1 });

const AnalyticsSnapshot = mongoose.model('AnalyticsSnapshot', analyticsSnapshotSchema);

module.exports = {
  AnalyticsSnapshot,
};
