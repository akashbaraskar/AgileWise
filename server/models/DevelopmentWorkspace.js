const mongoose = require('mongoose');

const DEV_MODULE_AREAS = [
  'initialization',
  'frontend',
  'backend',
  'database',
  'auth',
  'api_integration',
];

const DEV_CODE_STATUSES = [
  'not_started',
  'in_progress',
  'code_completed',
  'in_review',
  'blocked',
  'completed',
];

const developmentModuleSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    area: { type: String, enum: DEV_MODULE_AREAS, required: true },
    description: { type: String, trim: true, maxlength: 1500, default: '' },
    status: { type: String, enum: DEV_CODE_STATUSES, default: 'not_started' },
    gitBranch: { type: String, trim: true, maxlength: 160, default: '' },
    commitRef: { type: String, trim: true, maxlength: 120, default: '' },
    assigneeName: { type: String, trim: true, maxlength: 120, default: '' },
    linkedStoryCodes: { type: [String], default: [] },
    checklist: {
      type: [
        {
          label: { type: String, required: true, trim: true, maxlength: 240 },
          done: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: true }
);

const scaffoldFileSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, trim: true, maxlength: 260 },
    language: { type: String, trim: true, maxlength: 40, default: 'javascript' },
    area: { type: String, trim: true, maxlength: 60, default: 'config' },
    content: { type: String, default: '', maxlength: 30000 },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const developmentWorkspaceSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      unique: true,
    },
    repositoryName: { type: String, trim: true, maxlength: 160, default: '' },
    defaultBranch: { type: String, trim: true, maxlength: 80, default: 'main' },
    gitInitialized: { type: Boolean, default: false },
    envConfigured: { type: Boolean, default: false },
    codingStandards: { type: String, trim: true, maxlength: 1500, default: '' },
    stackSummary: {
      frontend: { type: String, trim: true, default: '' },
      backend: { type: String, trim: true, default: '' },
      database: { type: String, trim: true, default: '' },
      auth: { type: String, trim: true, default: '' },
      testing: { type: String, trim: true, default: '' },
      architectureStyle: { type: String, trim: true, default: '' },
    },
    folderTree: {
      type: [
        {
          path: { type: String, required: true, trim: true },
          category: { type: String, trim: true, default: 'config' },
          purpose: { type: String, trim: true, default: '' },
        },
      ],
      default: [],
    },
    modules: { type: [developmentModuleSchema], default: [] },
    scaffoldFiles: { type: [scaffoldFileSchema], default: [] },
    buildStatus: {
      type: String,
      enum: ['not_run', 'passed', 'failed'],
      default: 'not_run',
    },
    buildSummary: { type: String, trim: true, maxlength: 2000, default: '' },
    lastBuildCheckedAt: { type: Date, default: null },
    codeReviewCompleted: { type: Boolean, default: false },
    developmentCompleted: { type: Boolean, default: false },
    developmentCompletedAt: { type: Date, default: null },
    developmentCompletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    developmentSummary: { type: String, trim: true, maxlength: 3000, default: '' },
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

const DevelopmentWorkspace = mongoose.model('DevelopmentWorkspace', developmentWorkspaceSchema);

module.exports = {
  DevelopmentWorkspace,
  DEV_MODULE_AREAS,
  DEV_CODE_STATUSES,
};
