const { Type } = require('../../config/gemini');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TechnologyRecommendation } = require('../../models/TechnologyRecommendation');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { Task } = require('../../models/Task');
const { TaskActivity } = require('../../models/TaskActivity');
const { DevelopmentGuide } = require('../../models/DevelopmentGuide');
const AppError = require('../../utils/AppError');
const {
  taskDevelopmentGuideResponseSchema,
  taskImplementationPromptResponseSchema,
} = require('../../validators/workflowAiSchemas');
const {
  TASK_DEVELOPMENT_GUIDE_SYSTEM_INSTRUCTION,
  TASK_IMPLEMENTATION_PROMPT_SYSTEM_INSTRUCTION,
  buildTaskDevelopmentGuidePrompt,
  buildTaskImplementationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const DEVELOPMENT_GUIDE_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'taskObjective',
    'prerequisites',
    'requiredTechnologies',
    'stepByStepInstructions',
    'recommendedFolderStructure',
    'requiredFiles',
    'databaseSchemaSuggestions',
    'apiEndpointSuggestions',
    'frontendComponentSuggestions',
    'exampleCodeSnippets',
    'validationRequirements',
    'securityConsiderations',
    'testingInstructions',
    'definitionOfDone',
  ],
  properties: {
    taskObjective: { type: Type.STRING },
    prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
    requiredTechnologies: { type: Type.ARRAY, items: { type: Type.STRING } },
    stepByStepInstructions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['stepNumber', 'title', 'details'],
        properties: {
          stepNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          details: { type: Type.STRING },
        },
      },
    },
    recommendedFolderStructure: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['path', 'purpose'],
        properties: {
          path: { type: Type.STRING },
          purpose: { type: Type.STRING },
        },
      },
    },
    requiredFiles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['path', 'role', 'summary'],
        properties: {
          path: { type: Type.STRING },
          role: { type: Type.STRING },
          summary: { type: Type.STRING },
        },
      },
    },
    databaseSchemaSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    apiEndpointSuggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['method', 'path', 'purpose', 'requestShape', 'responseShape'],
        properties: {
          method: { type: Type.STRING },
          path: { type: Type.STRING },
          purpose: { type: Type.STRING },
          requestShape: { type: Type.STRING },
          responseShape: { type: Type.STRING },
        },
      },
    },
    frontendComponentSuggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['componentName', 'path', 'responsibilities'],
        properties: {
          componentName: { type: Type.STRING },
          path: { type: Type.STRING },
          responsibilities: { type: Type.STRING },
        },
      },
    },
    exampleCodeSnippets: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['title', 'filePath', 'language', 'code'],
        properties: {
          title: { type: Type.STRING },
          filePath: { type: Type.STRING },
          language: { type: Type.STRING },
          code: { type: Type.STRING },
        },
      },
    },
    validationRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
    securityConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
    testingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
    definitionOfDone: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

const IMPLEMENTATION_PROMPT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'summary',
    'targetRepositoryNotice',
    'filesExpectedToModify',
    'verificationChecklist',
    'promptText',
  ],
  properties: {
    summary: { type: Type.STRING },
    targetRepositoryNotice: { type: Type.STRING },
    filesExpectedToModify: { type: Type.ARRAY, items: { type: Type.STRING } },
    verificationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
    promptText: { type: Type.STRING },
  },
};

async function loadTaskGuidanceContext(projectId, taskId) {
  const task = await Task.findOne({ _id: taskId, projectId })
    .populate('dependencies.prerequisiteTaskId', 'code title category executionStatus')
    .lean();
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }

  const [plan, technology, epic, story, criteria, savedGuide] = await Promise.all([
    ProjectPlan.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    Epic.findOne({ _id: task.epicId, projectId }).lean(),
    UserStory.findOne({ _id: task.userStoryId, projectId }).lean(),
    AcceptanceCriteria.find({
      projectId,
      userStoryId: task.userStoryId,
      approvalStatus: 'approved',
    })
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    DevelopmentGuide.findOne({ projectId, taskId }).lean(),
  ]);

  const reqIds = Array.from(
    new Set([
      ...(epic?.relatedRequirementIds || []).map(String),
      ...(story?.relatedRequirementIds || []).map(String),
    ])
  );
  const requirements =
    reqIds.length > 0
      ? await Requirement.find({
          projectId,
          _id: { $in: reqIds },
          status: { $ne: 'rejected' },
        })
          .sort({ createdAt: 1 })
          .lean()
      : await Requirement.find({
          projectId,
          $or: [{ approvalStatus: 'approved' }, { status: 'approved' }],
        })
          .sort({ createdAt: 1 })
          .limit(12)
          .lean();

  const dependencies = (task.dependencies || [])
    .map((d) => d.prerequisiteTaskId)
    .filter(Boolean);

  return {
    task,
    plan,
    technology,
    requirements,
    epic,
    story,
    criteria,
    dependencies,
    savedGuide,
  };
}

async function getTaskDevelopmentGuide(projectId, taskId) {
  const task = await Task.findOne({ _id: taskId, projectId }).select('_id code title').lean();
  if (!task) {
    throw new AppError('Task not found in this project.', 404, 'TASK_NOT_FOUND');
  }
  const guideDoc = await DevelopmentGuide.findOne({ projectId, taskId })
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email')
    .lean();

  return {
    taskId: task._id,
    taskCode: task.code,
    developmentGuide: guideDoc || null,
  };
}

async function generateTaskDevelopmentGuide(project, taskId, userId) {
  const ctx = await loadTaskGuidanceContext(project._id, taskId);
  const prompt = buildTaskDevelopmentGuidePrompt({ project, ...ctx });

  return runStageGeneration({
    project,
    userId,
    stage: 'task_development_guide',
    scopeKey: `task-guide:${taskId}`,
    systemInstruction: TASK_DEVELOPMENT_GUIDE_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: DEVELOPMENT_GUIDE_GEMINI_SCHEMA,
    zodSchema: taskDevelopmentGuideResponseSchema,
    contextLabel: 'Task development guide',
    inputSummary: {
      taskId: String(taskId),
      taskCode: ctx.task.code,
      storyCode: ctx.story?.code || null,
      epicCode: ctx.epic?.code || null,
    },
    testContext: {
      projectId: String(project._id),
      task: ctx.task,
      story: ctx.story,
      epic: ctx.epic,
    },
    persistFn: async (validated, log) => {
      const now = new Date();
      const guidePayload = {
        ...validated,
        disclaimer:
          'Guidance only: generating this development guide does not implement code or mark the task complete.',
        modelName: log.modelName,
        generatedAt: now,
        aiGenerationLogId: log._id,
      };

      const saved = await DevelopmentGuide.findOneAndUpdate(
        { projectId: project._id, taskId: ctx.task._id },
        {
          $set: {
            sprintId: ctx.task.sprintId || null,
            userStoryId: ctx.task.userStoryId || null,
            epicId: ctx.task.epicId || null,
            guide: guidePayload,
            updatedBy: userId,
          },
          $inc: { guideGenerationCount: 1 },
          $setOnInsert: {
            projectId: project._id,
            taskId: ctx.task._id,
            createdBy: userId,
          },
        },
        { upsert: true, returnDocument: 'after', runValidators: true }
      ).lean();

      if (ctx.task.sprintId) {
        await TaskActivity.create({
          projectId: project._id,
          sprintId: ctx.task.sprintId,
          taskId: ctx.task._id,
          actorId: userId,
          actionType: 'edited',
          summary: `Generated AI Development Guide for ${ctx.task.code} (guidance only; task status unchanged)`,
        });
      }

      return {
        generatedIds: [saved._id],
        payload: { developmentGuide: saved },
      };
    },
  });
}

async function generateTaskImplementationPrompt(project, taskId, userId) {
  const ctx = await loadTaskGuidanceContext(project._id, taskId);
  const prompt = buildTaskImplementationPrompt({ project, ...ctx });

  return runStageGeneration({
    project,
    userId,
    stage: 'task_implementation_prompt',
    scopeKey: `task-prompt:${taskId}`,
    systemInstruction: TASK_IMPLEMENTATION_PROMPT_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: IMPLEMENTATION_PROMPT_GEMINI_SCHEMA,
    zodSchema: taskImplementationPromptResponseSchema,
    contextLabel: 'Task implementation prompt',
    inputSummary: {
      taskId: String(taskId),
      taskCode: ctx.task.code,
      hasSavedGuide: Boolean(ctx.savedGuide?.guide?.taskObjective),
    },
    testContext: {
      projectId: String(project._id),
      task: ctx.task,
      story: ctx.story,
      epic: ctx.epic,
    },
    persistFn: async (validated, log) => {
      const now = new Date();
      const promptPayload = {
        ...validated,
        modelName: log.modelName,
        generatedAt: now,
        aiGenerationLogId: log._id,
      };

      const saved = await DevelopmentGuide.findOneAndUpdate(
        { projectId: project._id, taskId: ctx.task._id },
        {
          $set: {
            sprintId: ctx.task.sprintId || null,
            userStoryId: ctx.task.userStoryId || null,
            epicId: ctx.task.epicId || null,
            implementationPrompt: promptPayload,
            updatedBy: userId,
          },
          $inc: { promptGenerationCount: 1 },
          $setOnInsert: {
            projectId: project._id,
            taskId: ctx.task._id,
            createdBy: userId,
          },
        },
        { upsert: true, returnDocument: 'after', runValidators: true }
      ).lean();

      if (ctx.task.sprintId) {
        await TaskActivity.create({
          projectId: project._id,
          sprintId: ctx.task.sprintId,
          taskId: ctx.task._id,
          actorId: userId,
          actionType: 'edited',
          summary: `Generated Coding Agent Implementation Prompt for ${ctx.task.code}`,
        });
      }

      return {
        generatedIds: [saved._id],
        payload: { developmentGuide: saved, implementationPrompt: saved.implementationPrompt },
      };
    },
  });
}

module.exports = {
  getTaskDevelopmentGuide,
  generateTaskDevelopmentGuide,
  generateTaskImplementationPrompt,
};
