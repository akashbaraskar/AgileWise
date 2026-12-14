const mongoose = require('mongoose');

const BLOCKER_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const BLOCKER_CATEGORIES = [
  'dependency',
  'technical',
  'requirement_ambiguity',
  'environment',
  'resource',
  'external',
];
const BLOCKER_STATUSES = ['open', 'resolved'];

const taskBlockerSchema = new mongoose.Schema(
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
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Blocker title is required'],
      trim: true,
      minlength: [3, 'Blocker title must be at least 3 characters'],
      maxlength: [200, 'Blocker title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Blocker description is required'],
      trim: true,
      minlength: [5, 'Blocker description must be at least 5 characters'],
      maxlength: [2000, 'Blocker description cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: BLOCKER_SEVERITIES,
      default: 'medium',
    },
    category: {
      type: String,
      enum: BLOCKER_CATEGORIES,
      default: 'technical',
    },
    status: {
      type: String,
      enum: BLOCKER_STATUSES,
      default: 'open',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes cannot exceed 2000 characters'],
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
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

taskBlockerSchema.index({ projectId: 1, sprintId: 1, status: 1 });
taskBlockerSchema.index({ projectId: 1, taskId: 1, status: 1 });

const TaskBlocker = mongoose.model('TaskBlocker', taskBlockerSchema);

module.exports = {
  TaskBlocker,
  BLOCKER_SEVERITIES,
  BLOCKER_CATEGORIES,
  BLOCKER_STATUSES,
};
