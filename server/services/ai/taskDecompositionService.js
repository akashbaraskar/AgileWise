const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TeamRecommendation } = require('../../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../../models/TechnologyRecommendation');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const { BacklogItem } = require('../../models/BacklogItem');
const { Sprint } = require('../../models/Sprint');
const { Task, TASK_CATEGORIES, TASK_PRIORITIES } = require('../../models/Task');
const { TaskAllocation } = require('../../models/TaskAllocation');
const AppError = require('../../utils/AppError');
const { sanitizeAndDetectTaskDependencyCycles } = require('../../utils/dependencyGraph');
const { round1 } = require('../../utils/capacityAndWorkload');
const { taskDecompositionResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  TASK_DECOMPOSITION_SYSTEM_INSTRUCTION,
  buildTaskDecompositionPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const STORY_BATCH_SIZE = 5;

const TASK_DECOMPOSITION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['tasksByStory'],
  properties: {
    tasksByStory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['userStoryCode', 'tasks'],
        properties: {
          userStoryCode: { type: Type.STRING },
          tasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: [
                'title',
                'description',
                'category',
                'requiredSkills',
                'recommendedTeamRole',
                'estimatedHours',
                'priority',
                'dependsOnTitles',
                'expectedDeliverables',
                'definitionOfDone',
              ],
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                category: { type: Type.STRING, enum: TASK_CATEGORIES },
                requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedTeamRole: { type: Type.STRING },
                estimatedHours: { type: Type.NUMBER },
                priority: { type: Type.STRING, enum: TASK_PRIORITIES },
                dependsOnTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
                expectedDeliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                definitionOfDone: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        },
      },
    },
  },
};

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/**
 * Generates actionable engineering & QA tasks in manageable batches for user stories
 * assigned to project sprints. Preserves approved and manually edited tasks.
 */
async function generateSprintTasks(
  project,
  userId,
  {
    sprintId = null,
    storyIds = [],
    mode = 'preserve_approved_and_edited',
    confirmOverwrite = false,
  } = {}
) {
  const sprintFilter = {
    projectId: project._id,
    executionStatus: { $ne: 'cancelled' },
  };
  if (sprintId) sprintFilter._id = sprintId;

  const [plan, team, technology, sprints, allCriteria, allBacklogItems] = await Promise.all([
    ProjectPlan.findOne({ projectId: project._id }).lean(),
    TeamRecommendation.findOne({ projectId: project._id }).lean(),
    TechnologyRecommendation.findOne({ projectId: project._id }).lean(),
    Sprint.find(sprintFilter)
      .populate('assignedStories.userStoryId', 'code title description epicId approvalStatus')
      .sort({ sprintNumber: 1 })
      .lean(),
    AcceptanceCriteria.find({ projectId: project._id, approvalStatus: 'approved' }).lean(),
    BacklogItem.find({ projectId: project._id }).lean(),
  ]);

  if (sprints.length === 0) {
    throw new AppError(
      'Generate sprints before decomposing stories into tasks.',
      400,
      'SPRINTS_REQUIRED'
    );
  }

  const requestedStorySet = new Set((storyIds || []).map(String));
  const criteriaByStory = new Map();
  for (const ac of allCriteria) {
    const key = String(ac.userStoryId);
    if (!criteriaByStory.has(key)) criteriaByStory.set(key, []);
    criteriaByStory.get(key).push(ac);
  }
  const backlogByStory = new Map(allBacklogItems.map((b) => [String(b.userStoryId), b]));

  const sprintWorkBatches = [];
  for (const sp of sprints) {
    const entries = (sp.assignedStories || [])
      .filter((a) => a.userStoryId && a.userStoryId.approvalStatus === 'approved')
      .filter(
        (a) => requestedStorySet.size === 0 || requestedStorySet.has(String(a.userStoryId._id))
      )
      .map((a) => ({
        story: a.userStoryId,
        backlogItem: backlogByStory.get(String(a.userStoryId._id)) || null,
        criteria: criteriaByStory.get(String(a.userStoryId._id)) || [],
      }));

    if (entries.length > 0) {
      for (const batch of chunkArray(entries, STORY_BATCH_SIZE)) {
        sprintWorkBatches.push({ sprint: sp, entries: batch });
      }
    }
  }

  if (sprintWorkBatches.length === 0) {
    throw new AppError(
      'No approved sprint-assigned user stories found for task decomposition.',
      400,
      'SPRINT_STORIES_REQUIRED'
    );
  }

  const targetStoryIds = sprintWorkBatches.flatMap((b) => b.entries.map((e) => e.story._id));
  const existingTasks = await Task.find({
    projectId: project._id,
    userStoryId: { $in: targetStoryIds },
  }).lean();

  if (mode === 'replace_unapproved' && !confirmOverwrite) {
    const editedUnapproved = existingTasks.filter(
      (t) => t.approvalStatus !== 'approved' && t.generationStatus === 'edited'
    );
    if (editedUnapproved.length > 0) {
      throw new AppError(
        `Manual edits exist on tasks (${editedUnapproved.map((t) => t.code).join(', ')}). Confirm overwrite before replacing.`,
        400,
        'CONFIRMATION_REQUIRED'
      );
    }
  }

  const allCreatedTasks = [];
  let lastLog = null;

  for (let batchIdx = 0; batchIdx < sprintWorkBatches.length; batchIdx += 1) {
    const { sprint, entries } = sprintWorkBatches[batchIdx];
    const storyByCode = new Map(entries.map((e) => [e.story.code.toUpperCase(), e]));
    const scopeKey = `tasks:${sprint._id}:batch${batchIdx + 1}`;

    const prompt = buildTaskDecompositionPrompt({
      project,
      plan,
      team,
      technology,
      sprint,
      storiesWithCriteria: entries,
    });

    const batchResult = await runStageGeneration({
      project,
      userId,
      stage: 'task_decomposition_generation',
      scopeKey,
      systemInstruction: TASK_DECOMPOSITION_SYSTEM_INSTRUCTION,
      prompt,
      responseSchema: TASK_DECOMPOSITION_GEMINI_SCHEMA,
      zodSchema: taskDecompositionResponseSchema,
      contextLabel: 'Task decomposition',
      inputSummary: {
        sprintCode: sprint.code,
        storyCodes: entries.map((e) => e.story.code),
        batchIndex: batchIdx + 1,
      },
      testContext: {
        projectId: String(project._id),
        sprint,
        stories: entries.map((e) => e.story),
      },
      persistFn: async (validated, log) => {
        const batchStoryIds = entries.map((e) => e.story._id);
        if (mode === 'replace_unapproved') {
          const toRemove = await Task.find({
            projectId: project._id,
            userStoryId: { $in: batchStoryIds },
            approvalStatus: { $ne: 'approved' },
          })
            .select('_id')
            .lean();
          const removeIds = toRemove.map((t) => t._id);
          if (removeIds.length > 0) {
            await Promise.all([
              TaskAllocation.deleteMany({ projectId: project._id, taskId: { $in: removeIds } }),
              Task.deleteMany({ _id: { $in: removeIds } }),
            ]);
          }
        }

        const currentTasks = await Task.find({
          projectId: project._id,
          userStoryId: { $in: batchStoryIds },
        }).lean();

        const existingTitleSet = new Set(
          currentTasks.map((t) => `${String(t.userStoryId)}::${t.title.trim().toLowerCase()}`)
        );

        const createdInBatch = [];
        const createdTitleMapByStory = new Map();

        for (const group of validated.tasksByStory) {
          const entry = storyByCode.get(String(group.userStoryCode || '').trim().toUpperCase());
          if (!entry) continue;
          const { story, backlogItem, criteria } = entry;
          const sKey = String(story._id);
          if (!createdTitleMapByStory.has(sKey)) createdTitleMapByStory.set(sKey, new Map());
          const titleMap = createdTitleMapByStory.get(sKey);

          for (const tItem of group.tasks) {
            const dedupeKey = `${sKey}::${tItem.title.trim().toLowerCase()}`;
            if (existingTitleSet.has(dedupeKey)) continue;
            existingTitleSet.add(dedupeKey);

            const updatedProject = await Project.findByIdAndUpdate(
              project._id,
              {
                $inc: { 'counters.task': 1 },
                $set: { 'workflowMeta.sprintPlanningUpdatedAt': new Date() },
              },
              { returnDocument: 'after' }
            );
            const code = `${updatedProject.key}-TSK-${updatedProject.counters.task}`;

            const taskDoc = await Task.create({
              projectId: project._id,
              sprintId: sprint._id,
              userStoryId: story._id,
              backlogItemId: backlogItem?._id || null,
              epicId: story.epicId,
              relatedAcceptanceCriteriaIds: criteria.map((c) => c._id),
              code,
              title: tItem.title,
              description: tItem.description,
              category: tItem.category,
              requiredSkills: tItem.requiredSkills || [],
              recommendedTeamRole: tItem.recommendedTeamRole,
              assigneeId: null,
              assignmentStatus: 'unassigned',
              estimatedHours: round1(tItem.estimatedHours),
              priority: tItem.priority || 'medium',
              dependencies: [],
              expectedDeliverables: tItem.expectedDeliverables || [],
              definitionOfDone: tItem.definitionOfDone || [],
              generationStatus: 'generated',
              approvalStatus: 'pending_review',
              executionStatus: 'todo',
              aiGenerationLogId: log._id,
              createdBy: userId,
              updatedBy: userId,
            });

            await TaskAllocation.create({
              projectId: project._id,
              sprintId: sprint._id,
              taskId: taskDoc._id,
              recommendedRole: tItem.recommendedTeamRole,
              suggestedAssigneeId: null,
              assignedMemberId: null,
              estimatedHours: round1(tItem.estimatedHours),
              assignmentRationale: `Role-based allocation to ${tItem.recommendedTeamRole}. Assign to a registered team member when available.`,
              workloadImpact: `Adds ${round1(tItem.estimatedHours)}h to ${tItem.recommendedTeamRole}`,
              generationStatus: 'generated',
              approvalStatus: 'pending_review',
              aiGenerationLogId: log._id,
              updatedBy: userId,
            });

            titleMap.set(tItem.title.trim().toLowerCase(), { doc: taskDoc, rawDeps: tItem.dependsOnTitles || [] });
            createdInBatch.push(taskDoc);
          }
        }

        // Resolve intra-story dependencies safely with cycle protection
        const nodes = [];
        for (const [_sKey, titleMap] of createdTitleMapByStory.entries()) {
          for (const { doc, rawDeps } of titleMap.values()) {
            const resolvedDeps = [];
            for (const depTitle of rawDeps) {
              const target = titleMap.get(String(depTitle || '').trim().toLowerCase());
              if (target && String(target.doc._id) !== String(doc._id)) {
                resolvedDeps.push({
                  prerequisiteTaskId: String(target.doc._id),
                  reason: `Depends on ${target.doc.code}: ${target.doc.title}`,
                });
              }
            }
            nodes.push({
              taskId: String(doc._id),
              taskCode: doc.code,
              dependencies: resolvedDeps,
            });
          }
        }

        sanitizeAndDetectTaskDependencyCycles(nodes);
        for (const node of nodes) {
          if (node.dependencies.length > 0) {
            await Task.findByIdAndUpdate(node.taskId, {
              $set: { dependencies: node.dependencies },
            });
          }
        }

        return {
          generatedIds: createdInBatch.map((t) => t._id),
          payload: { tasks: createdInBatch },
        };
      },
    });

    lastLog = batchResult.log;
    allCreatedTasks.push(...(batchResult.tasks || []));
  }

  // Recalculate plannedWorkloadHours for affected sprints
  for (const sp of sprints) {
    const spTasks = await Task.find({
      projectId: project._id,
      sprintId: sp._id,
      approvalStatus: { $ne: 'rejected' },
    })
      .select('estimatedHours')
      .lean();
    const plannedHours = round1(spTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0));
    await Sprint.findByIdAndUpdate(sp._id, {
      $set: { plannedWorkloadHours: plannedHours },
    });
  }

  const populatedTasks = await Task.find({
    projectId: project._id,
    _id: { $in: allCreatedTasks.map((t) => t._id) },
  })
    .populate('sprintId', 'code name sprintNumber')
    .populate('userStoryId', 'code title')
    .populate('assigneeId', 'name email')
    .populate('dependencies.prerequisiteTaskId', 'code title')
    .sort({ createdAt: 1 })
    .lean();

  return {
    log: lastLog,
    tasks: populatedTasks,
    createdCount: populatedTasks.length,
  };
}

module.exports = {
  generateSprintTasks,
};
