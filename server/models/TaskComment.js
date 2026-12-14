const mongoose = require('mongoose');

const COMMENT_TYPES = ['comment', 'review_feedback', 'testing_note', 'blocker_note'];

const taskCommentSchema = new mongoose.Schema(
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
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorRole: {
      type: String,
      trim: true,
      default: '',
    },
    commentType: {
      type: String,
      enum: COMMENT_TYPES,
      default: 'comment',
    },
    body: {
      type: String,
      required: [true, 'Comment body is required'],
      trim: true,
      minlength: [2, 'Comment must be at least 2 characters'],
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    editedAt: {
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

taskCommentSchema.index({ projectId: 1, taskId: 1, createdAt: 1 });

const TaskComment = mongoose.model('TaskComment', taskCommentSchema);

module.exports = {
  TaskComment,
  COMMENT_TYPES,
};
