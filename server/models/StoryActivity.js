const mongoose = require('mongoose');

const STORY_ACTIVITY_ACTION_TYPES = [
  'status_changed',
  'development_started',
  'review_submitted',
  'review_approved',
  'review_rejected',
  'development_completed',
  'qa_passed',
  'qa_failed',
  'completed',
  'blocked',
  'unblocked',
  'assigned',
  'unassigned',
  'checklist_updated',
  'note_added',
  'reordered',
  'progress_updated',
];

const storyActivitySchema = new mongoose.Schema(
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
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actionType: {
      type: String,
      enum: STORY_ACTIVITY_ACTION_TYPES,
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

storyActivitySchema.index({ projectId: 1, userStoryId: 1, createdAt: -1 });
storyActivitySchema.index({ projectId: 1, createdAt: -1 });

const StoryActivity = mongoose.model('StoryActivity', storyActivitySchema);

module.exports = {
  StoryActivity,
  STORY_ACTIVITY_ACTION_TYPES,
};
