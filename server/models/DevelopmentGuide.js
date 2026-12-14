const mongoose = require('mongoose');

const stepInstructionSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    details: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { _id: false }
);

const folderEntrySchema = new mongoose.Schema(
  {
    path: { type: String, required: true, trim: true, maxlength: 260 },
    purpose: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const requiredFileSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, trim: true, maxlength: 260 },
    role: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const apiEndpointSuggestionSchema = new mongoose.Schema(
  {
    method: { type: String, required: true, trim: true, uppercase: true, maxlength: 16 },
    path: { type: String, required: true, trim: true, maxlength: 260 },
    purpose: { type: String, required: true, trim: true, maxlength: 800 },
    requestShape: { type: String, trim: true, maxlength: 1000, default: '' },
    responseShape: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false }
);

const frontendComponentSuggestionSchema = new mongoose.Schema(
  {
    componentName: { type: String, required: true, trim: true, maxlength: 160 },
    path: { type: String, required: true, trim: true, maxlength: 260 },
    responsibilities: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const codeSnippetSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    filePath: { type: String, trim: true, maxlength: 260, default: '' },
    language: { type: String, trim: true, maxlength: 40, default: 'javascript' },
    code: { type: String, required: true, maxlength: 12000 },
  },
  { _id: false }
);

const developmentGuideSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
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
    epicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Epic',
      default: null,
    },
    guide: {
      taskObjective: { type: String, trim: true, maxlength: 2000, default: '' },
      prerequisites: { type: [String], default: [] },
      requiredTechnologies: { type: [String], default: [] },
      stepByStepInstructions: { type: [stepInstructionSchema], default: [] },
      recommendedFolderStructure: { type: [folderEntrySchema], default: [] },
      requiredFiles: { type: [requiredFileSchema], default: [] },
      databaseSchemaSuggestions: { type: [String], default: [] },
      apiEndpointSuggestions: { type: [apiEndpointSuggestionSchema], default: [] },
      frontendComponentSuggestions: { type: [frontendComponentSuggestionSchema], default: [] },
      exampleCodeSnippets: { type: [codeSnippetSchema], default: [] },
      validationRequirements: { type: [String], default: [] },
      securityConsiderations: { type: [String], default: [] },
      testingInstructions: { type: [String], default: [] },
      definitionOfDone: { type: [String], default: [] },
      disclaimer: {
        type: String,
        trim: true,
        default:
          'Guidance only: generating this development guide does not implement code or mark the task complete.',
      },
      modelName: { type: String, trim: true, default: '' },
      generatedAt: { type: Date, default: null },
      aiGenerationLogId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AIGenerationLog',
        default: null,
      },
    },
    implementationPrompt: {
      promptText: { type: String, maxlength: 20000, default: '' },
      summary: { type: String, trim: true, maxlength: 1500, default: '' },
      targetRepositoryNotice: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: '',
      },
      filesExpectedToModify: { type: [String], default: [] },
      verificationChecklist: { type: [String], default: [] },
      modelName: { type: String, trim: true, default: '' },
      generatedAt: { type: Date, default: null },
      aiGenerationLogId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AIGenerationLog',
        default: null,
      },
    },
    guideGenerationCount: { type: Number, default: 0 },
    promptGenerationCount: { type: Number, default: 0 },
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

developmentGuideSchema.index({ projectId: 1, taskId: 1 }, { unique: true });

const DevelopmentGuide = mongoose.model('DevelopmentGuide', developmentGuideSchema);

module.exports = {
  DevelopmentGuide,
};
