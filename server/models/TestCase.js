const mongoose = require('mongoose');
const { GENERATION_STATUSES, APPROVAL_STATUSES } = require('./Epic');

const TEST_EXECUTION_STATUSES = [
  'not_run',
  'pending',
  'passed',
  'failed',
  'blocked',
  'retest_required',
];
const TEST_TYPES = [
  'unit',
  'integration',
  'api',
  'functional',
  'regression',
  'ui',
  'e2e',
  'database',
  'security',
  'performance',
  'negative',
  'edge_case',
];

const testCaseSchema = new mongoose.Schema(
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
    acceptanceCriteriaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcceptanceCriteria',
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
      required: [true, 'Test case title is required'],
      trim: true,
      minlength: [3, 'Test case title must be at least 3 characters'],
      maxlength: [200, 'Test case title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Test case description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2500, 'Description cannot exceed 2500 characters'],
    },
    testType: {
      type: String,
      enum: TEST_TYPES,
      default: 'functional',
    },
    preconditions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    steps: {
      type: [String],
      default: [],
    },
    expectedResult: {
      type: String,
      required: [true, 'Expected result is required'],
      trim: true,
      minlength: [3, 'Expected result must be at least 3 characters'],
      maxlength: [1500, 'Expected result cannot exceed 1500 characters'],
    },
    actualResult: {
      type: String,
      trim: true,
      maxlength: [1500, 'Actual result cannot exceed 1500 characters'],
      default: '',
    },
    executionStatus: {
      type: String,
      enum: TEST_EXECUTION_STATUSES,
      default: 'pending',
    },
    retestCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    executedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    executedAt: {
      type: Date,
      default: null,
    },
    generationStatus: {
      type: String,
      enum: GENERATION_STATUSES,
      default: 'manual',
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
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

testCaseSchema.index({ projectId: 1, code: 1 }, { unique: true });
testCaseSchema.index({ projectId: 1, userStoryId: 1, executionStatus: 1 });
testCaseSchema.index({ projectId: 1, sprintId: 1 });

const TestCase = mongoose.model('TestCase', testCaseSchema);

module.exports = {
  TestCase,
  TEST_EXECUTION_STATUSES,
  TEST_TYPES,
};
