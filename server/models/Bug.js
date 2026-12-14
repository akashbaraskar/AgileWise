const mongoose = require('mongoose');

const BUG_SEVERITIES = ['critical', 'high', 'medium', 'low'];
const BUG_PRIORITIES = ['p0', 'p1', 'p2', 'p3'];
const BUG_STATUSES = [
  'open',
  'assigned',
  'in_progress',
  'fixed',
  'retest',
  'retesting',
  'resolved',
  'verified',
  'closed',
];

const bugSchema = new mongoose.Schema(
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
    userStoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserStory',
      default: null,
    },
    testCaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCase',
      default: null,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Bug title is required'],
      trim: true,
      minlength: [3, 'Bug title must be at least 3 characters'],
      maxlength: [200, 'Bug title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Bug description is required'],
      trim: true,
      minlength: [5, 'Bug description must be at least 5 characters'],
      maxlength: [3000, 'Bug description cannot exceed 3000 characters'],
    },
    severity: {
      type: String,
      enum: BUG_SEVERITIES,
      default: 'medium',
    },
    priority: {
      type: String,
      enum: BUG_PRIORITIES,
      default: 'p2',
    },
    status: {
      type: String,
      enum: BUG_STATUSES,
      default: 'open',
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

bugSchema.index({ projectId: 1, code: 1 }, { unique: true });
bugSchema.index({ projectId: 1, status: 1, severity: 1 });
bugSchema.index({ projectId: 1, userStoryId: 1 });

const Bug = mongoose.model('Bug', bugSchema);

module.exports = {
  Bug,
  BUG_SEVERITIES,
  BUG_PRIORITIES,
  BUG_STATUSES,
};
