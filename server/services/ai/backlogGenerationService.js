const { Type } = require('../../config/gemini');
const Project = require('../../models/Project');
const { ProjectPlan } = require('../../models/ProjectPlan');
const { TeamRecommendation } = require('../../models/TeamRecommendation');
const { TechnologyRecommendation } = require('../../models/TechnologyRecommendation');
const { Requirement } = require('../../models/Requirement');
const { Epic } = require('../../models/Epic');
const { UserStory } = require('../../models/UserStory');
const { AcceptanceCriteria } = require('../../models/AcceptanceCriteria');
const {
  BacklogItem,
  COMPLEXITY_LEVELS,
  MVP_CLASSIFICATIONS,
  DEPENDENCY_TYPES,
  STORY_POINT_VALUES,
} = require('../../models/BacklogItem');
const { ProductBacklog } = require('../../models/ProductBacklog');
const AppError = require('../../utils/AppError');
const { sanitizeAndDetectDependencyCycles } = require('../../utils/dependencyGraph');
const { backlogGenerationResponseSchema } = require('../../validators/workflowAiSchemas');
const {
  BACKLOG_GENERATION_SYSTEM_INSTRUCTION,
  buildBacklogGenerationPrompt,
} = require('./promptTemplates');
const { runStageGeneration } = require('./generationRunner');

const BACKLOG_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  required: ['items', 'mvpScopeSummary'],
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'userStoryCode',
          'priority',
          'priorityRationale',
          'businessValueScore',
          'estimatedStoryPoints',
          'complexityLevel',
          'estimationRationale',
          'technicalRisks',
          'estimationAssumptions',
          'needsDecomposition',
          'decompositionReason',
          'implementationOrder',
          'mvpClassification',
          'mvpRationale',
          'recommendedTeamRole',
          'dependencies',
        ],
        properties: {
          userStoryCode: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['must', 'should', 'could', 'wont'] },
          priorityRationale: { type: Type.STRING },
          businessValueScore: { type: Type.INTEGER },
          // Gemini response_schema only supports string enums; Fibonacci values are enforced via Zod on the backend.
          estimatedStoryPoints: {
            type: Type.INTEGER,
            description: 'Relative Fibonacci story points estimate: must be one of 1, 2, 3, 5, 8, 13, or 21.',
          },
          complexityLevel: { type: Type.STRING, enum: COMPLEXITY_LEVELS },
          estimationRationale: { type: Type.STRING },
          technicalRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimationAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          needsDecomposition: { type: Type.BOOLEAN },
          decompositionReason: { type: Type.STRING },
          implementationOrder: { type: Type.INTEGER },
          mvpClassification: { type: Type.STRING, enum: MVP_CLASSIFICATIONS },
          mvpRationale: { type: Type.STRING },
          recommendedTeamRole: { type: Type.STRING },
          dependencies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['prerequisiteStoryCode', 'dependencyType', 'reason'],
              properties: {
                prerequisiteStoryCode: { type: Type.STRING },
                dependencyType: { type: Type.STRING, enum: DEPENDENCY_TYPES },
                reason: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
    mvpScopeSummary: {
      type: Type.OBJECT,
      required: [
        'mvpObjectives',
        'essentialFeatures',
        'optionalFeatures',
        'deferredFeatures',
        'majorMvpRisks',
      ],
      properties: {
        mvpObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        essentialFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
        optionalFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
        deferredFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
        majorMvpRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
  },
};

function populateBacklogItemQuery(query) {
  return query
    .populate('userStoryId', 'code title description userRole goal businessBenefit approvalStatus estimatedStoryPoints')
    .populate('epicId', 'code title approvalStatus')
    .populate('relatedRequirementIds', 'code title status approvalStatus')
    .populate('relatedAcceptanceCriteriaIds', 'code title given when then statement approvalStatus')
    .populate('dependencies.prerequisiteStoryId', 'code title approvalStatus')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function loadBacklogGenerationContext(project, storyIds = []) {
  if (!project?._id || !project?.name) {
    throw new AppError(
      'Required project metadata is missing for product backlog generation.',
      400,
      'MISSING_PROJECT_DATA'
    );
  }

  const [plan, team, technology, approvedRequirements, approvedEpics, allApprovedStories, allApprovedCriteria] =
    await Promise.all([
      ProjectPlan.findOne({ projectId: project._id }).lean(),
      TeamRecommendation.findOne({ projectId: project._id }).lean(),
      TechnologyRecommendation.findOne({ projectId: project._id }).lean(),
      Requirement.find({
        projectId: project._id,
        $or: [{ approvalStatus: 'approved' }, { status: 'approved' }],
      })
        .sort({ createdAt: 1 })
        .lean(),
      Epic.find({ projectId: project._id, approvalStatus: 'approved' })
        .sort({ createdAt: 1 })
        .lean(),
      UserStory.find({ projectId: project._id, approvalStatus: 'approved' })
        .populate('epicId', 'code title')
        .populate('relatedRequirementIds', 'code title')
        .sort({ createdAt: 1 })
        .lean(),
      AcceptanceCriteria.find({ projectId: project._id, approvalStatus: 'approved' })
        .populate('userStoryId', 'code title')
        .sort({ order: 1, createdAt: 1 })
        .lean(),
    ]);

  let targetStories = allApprovedStories;

  if (Array.isArray(storyIds) && storyIds.length > 0) {
    const requestedStories = await UserStory.find({
      _id: { $in: storyIds },
      projectId: project._id,
    })
      .populate('epicId', 'code title')
      .populate('relatedRequirementIds', 'code title')
      .sort({ createdAt: 1 })
      .lean();

    if (requestedStories.length !== storyIds.length) {
      throw new AppError(
        'One or more specified user stories were not found in this project.',
        404,
        'STORY_NOT_FOUND'
      );
    }

    const unapprovedStories = requestedStories.filter((s) => s.approvalStatus !== 'approved');
    if (unapprovedStories.length > 0) {
      throw new AppError(
        `Cannot generate product backlog from unapproved user stories (${unapprovedStories.map((s) => s.code).join(', ')}). Approve stories first.`,
        400,
        'UNAPPROVED_STORY_FORBIDDEN'
      );
    }

    targetStories = requestedStories;
  }

  if (targetStories.length === 0) {
    throw new AppError(
      'At least one approved user story is required before generating the product backlog.',
      400,
      'APPROVED_STORIES_REQUIRED'
    );
  }

  const criteriaByStory = new Map();
  for (const ac of allApprovedCriteria) {
    const sId = String(ac.userStoryId?._id || ac.userStoryId);
    if (!criteriaByStory.has(sId)) criteriaByStory.set(sId, []);
    criteriaByStory.get(sId).push(ac);
  }

  const storiesWithoutApprovedAc = targetStories.filter(
    (s) => (criteriaByStory.get(String(s._id)) || []).length === 0
  );
  if (storiesWithoutApprovedAc.length > 0) {
    throw new AppError(
      `Cannot generate product backlog until approved acceptance criteria exist for user stor${storiesWithoutApprovedAc.length === 1 ? 'y' : 'ies'}: ${storiesWithoutApprovedAc.map((s) => s.code).join(', ')}.`,
      400,
      'APPROVED_CRITERIA_REQUIRED'
    );
  }

  return {
    plan,
    team,
    technology,
    approvedRequirements,
    approvedEpics,
    targetStories,
    allApprovedStories,
    allApprovedCriteria,
    criteriaByStory,
  };
}

/**
 * Generates or regenerates the AI-Powered Product Backlog strictly from approved User Stories
 * and approved Acceptance Criteria, preserving approved and manually edited items.
 */
async function generateProductBacklog(
  project,
  userId,
  {
    storyIds = [],
    mode = 'preserve_approved_and_edited',
    confirmOverwriteEdited = false,
  } = {}
) {
  const ctx = await loadBacklogGenerationContext(project, storyIds);

  const existingItems = await BacklogItem.find({ projectId: project._id }).lean();
  const existingByStoryId = new Map(existingItems.map((i) => [String(i.userStoryId), i]));

  if (mode === 'replace_unapproved' && !confirmOverwriteEdited) {
    const targetIdsSet = new Set(ctx.targetStories.map((s) => String(s._id)));
    const editedUnapproved = existingItems.filter(
      (i) =>
        targetIdsSet.has(String(i.userStoryId)) &&
        i.approvalStatus !== 'approved' &&
        (i.generationStatus === 'edited' || (i.manualOverrides || []).length > 0)
    );
    if (editedUnapproved.length > 0) {
      throw new AppError(
        `Manual edits exist on ${editedUnapproved.map((i) => i.code).join(', ')}. Confirm overwrite or use preserve mode.`,
        400,
        'CONFIRMATION_REQUIRED'
      );
    }
  }

  const allStoryByCode = new Map(ctx.allApprovedStories.map((s) => [s.code.toUpperCase(), s]));
  const targetStoryByCode = new Map(ctx.targetStories.map((s) => [s.code.toUpperCase(), s]));

  const scopeKey =
    Array.isArray(storyIds) && storyIds.length > 0
      ? `stories:${[...storyIds].map(String).sort().join(',')}`
      : 'project';

  const prompt = buildBacklogGenerationPrompt({
    project,
    plan: ctx.plan,
    team: ctx.team,
    technology: ctx.technology,
    approvedRequirements: ctx.approvedRequirements,
    approvedEpics: ctx.approvedEpics,
    approvedStories: ctx.targetStories,
    approvedCriteria: ctx.allApprovedCriteria,
  });

  return runStageGeneration({
    project,
    userId,
    stage: 'product_backlog_generation',
    scopeKey,
    systemInstruction: BACKLOG_GENERATION_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: BACKLOG_GEMINI_SCHEMA,
    zodSchema: backlogGenerationResponseSchema,
    contextLabel: 'Product backlog generation',
    inputSummary: {
      storyCount: ctx.targetStories.length,
      storyCodes: ctx.targetStories.map((s) => s.code),
      mode,
    },
    testContext: {
      projectId: String(project._id),
      approvedStories: ctx.targetStories,
      approvedEpics: ctx.approvedEpics,
      approvedRequirements: ctx.approvedRequirements,
      approvedCriteria: ctx.allApprovedCriteria,
    },
    persistFn: async (validated, log) => {
      // Deduplicate AI output items by userStoryCode and validate against target approved stories
      const seenCodes = new Set();
      const validAiItems = [];

      for (const item of validated.items) {
        const codeKey = String(item.userStoryCode || '').trim().toUpperCase();
        const story = targetStoryByCode.get(codeKey);
        if (!story) continue;
        if (seenCodes.has(codeKey)) continue;
        seenCodes.add(codeKey);

        const resolvedDeps = [];
        for (const dep of item.dependencies || []) {
          const prereqCode = String(dep.prerequisiteStoryCode || '').trim().toUpperCase();
          const prereqStory = allStoryByCode.get(prereqCode);
          if (!prereqStory) continue;
          if (String(prereqStory._id) === String(story._id)) continue; // Prevent self-dependency
          resolvedDeps.push({
            prerequisiteStoryId: String(prereqStory._id),
            prerequisiteStoryCode: prereqStory.code,
            dependencyType: dep.dependencyType || 'technical',
            reason: dep.reason,
          });
        }

        const needsDecomp = Boolean(item.needsDecomposition || item.estimatedStoryPoints >= 13);
        const decompReason =
          needsDecomp && !item.decompositionReason
            ? `Story estimated at ${item.estimatedStoryPoints} points; consider decomposing into smaller Sprint-sized stories.`
            : item.decompositionReason || '';

        validAiItems.push({
          storyId: String(story._id),
          storyCode: story.code,
          story,
          aiItem: {
            ...item,
            needsDecomposition: needsDecomp,
            decompositionReason: decompReason,
          },
          dependencies: resolvedDeps,
        });
      }

      if (validAiItems.length === 0) {
        throw new AppError(
          'Generated product backlog did not reference any valid approved user stories in this project.',
          502,
          'AI_INVALID_RESPONSE'
        );
      }

      const missingEpicStory = validAiItems.find((entry) => !(entry.story.epicId?._id || entry.story.epicId));
      if (missingEpicStory) {
        throw new AppError(
          `Approved user story ${missingEpicStory.storyCode} is missing its parent Epic reference.`,
          400,
          'MISSING_PROJECT_DATA'
        );
      }

      // Include existing dependencies for non-target stories when detecting cycles across the project
      const nodesForCycleCheck = [
        ...validAiItems.map((v) => ({
          storyId: v.storyId,
          storyCode: v.storyCode,
          dependencies: v.dependencies,
        })),
        ...existingItems
          .filter((ex) => !validAiItems.some((v) => v.storyId === String(ex.userStoryId)))
          .map((ex) => {
            const st = ctx.allApprovedStories.find((s) => String(s._id) === String(ex.userStoryId));
            return {
              storyId: String(ex.userStoryId),
              storyCode: st?.code || ex.code,
              dependencies: (ex.dependencies || []).map((d) => ({
                prerequisiteStoryId: String(d.prerequisiteStoryId),
                prerequisiteStoryCode: '',
                dependencyType: d.dependencyType,
                reason: d.reason,
              })),
            };
          }),
      ];

      const dependencyHealth = sanitizeAndDetectDependencyCycles(nodesForCycleCheck);
      const sanitizedDepsByStoryId = new Map(
        nodesForCycleCheck.map((n) => [n.storyId, n.dependencies])
      );

      const createdOrUpdatedIds = [];
      const preservedItems = [];
      let createdCount = 0;
      let updatedCount = 0;

      // Sort AI items by implementationOrder to normalize order integers cleanly
      validAiItems.sort((a, b) => a.aiItem.implementationOrder - b.aiItem.implementationOrder);
      let nextOrderCursor =
        existingItems.length > 0
          ? Math.max(...existingItems.map((i) => i.implementationOrder || 0))
          : 0;

      for (const entry of validAiItems) {
        const { story, aiItem } = entry;
        const existing = existingByStoryId.get(String(story._id));
        const cleanDeps = (sanitizedDepsByStoryId.get(String(story._id)) || []).map((d) => ({
          prerequisiteStoryId: d.prerequisiteStoryId,
          prerequisiteBacklogItemId: existingByStoryId.get(String(d.prerequisiteStoryId))?._id || null,
          dependencyType: d.dependencyType,
          reason: d.reason,
        }));

        const acIds = (ctx.criteriaByStory.get(String(story._id)) || []).map((c) => c._id);
        const reqIds = (story.relatedRequirementIds || []).map((r) => r._id || r);
        const epicId = story.epicId?._id || story.epicId;

        if (existing) {
          const isApproved = existing.approvalStatus === 'approved';
          const isManuallyEdited =
            existing.generationStatus === 'edited' || (existing.manualOverrides || []).length > 0;

          if (
            isApproved ||
            mode === 'append' ||
            (isManuallyEdited && (mode === 'preserve_approved_and_edited' || !confirmOverwriteEdited))
          ) {
            preservedItems.push(existing._id);
            continue;
          }

          // Update unapproved (and unedited or explicitly confirmed) backlog item in-place
          await BacklogItem.findByIdAndUpdate(existing._id, {
            $set: {
              epicId,
              relatedRequirementIds: reqIds,
              relatedAcceptanceCriteriaIds: acIds,
              title: story.title,
              description: story.description,
              priority: aiItem.priority,
              aiRecommendedPriority: aiItem.priority,
              priorityRationale: aiItem.priorityRationale,
              businessValueScore: aiItem.businessValueScore,
              estimatedStoryPoints: aiItem.estimatedStoryPoints,
              aiEstimatedStoryPoints: aiItem.estimatedStoryPoints,
              complexityLevel: aiItem.complexityLevel,
              estimationRationale: aiItem.estimationRationale,
              technicalRisks: aiItem.technicalRisks || [],
              estimationAssumptions: aiItem.estimationAssumptions || [],
              needsDecomposition: aiItem.needsDecomposition,
              decompositionReason: aiItem.decompositionReason,
              dependencies: cleanDeps,
              implementationOrder: aiItem.implementationOrder,
              aiRecommendedOrder: aiItem.implementationOrder,
              mvpClassification: aiItem.mvpClassification,
              mvpRationale: aiItem.mvpRationale,
              recommendedTeamRole: aiItem.recommendedTeamRole,
              generationStatus: 'generated',
              approvalStatus: 'pending_review',
              manualOverrides: [],
              needsReview: false,
              needsReviewReason: '',
              aiGenerationLogId: log._id,
              approvedBy: null,
              approvedAt: null,
              updatedBy: userId,
            },
          });
          updatedCount += 1;
          createdOrUpdatedIds.push(existing._id);
          continue;
        }

        const updatedProject = await Project.findByIdAndUpdate(
          project._id,
          {
            $inc: { 'counters.backlogItem': 1 },
            $set: { 'workflowMeta.backlogUpdatedAt': new Date() },
          },
          { returnDocument: 'after' }
        );
        const code = `${updatedProject.key}-BL-${updatedProject.counters.backlogItem}`;
        const assignedOrder =
          mode === 'append' && existingItems.length > 0
            ? (nextOrderCursor += 1)
            : aiItem.implementationOrder;

        const created = await BacklogItem.create({
          projectId: project._id,
          code,
          userStoryId: story._id,
          epicId,
          relatedRequirementIds: reqIds,
          relatedAcceptanceCriteriaIds: acIds,
          title: story.title,
          description: story.description,
          priority: aiItem.priority,
          aiRecommendedPriority: aiItem.priority,
          priorityRationale: aiItem.priorityRationale,
          businessValueScore: aiItem.businessValueScore,
          estimatedStoryPoints: aiItem.estimatedStoryPoints,
          aiEstimatedStoryPoints: aiItem.estimatedStoryPoints,
          complexityLevel: aiItem.complexityLevel,
          estimationRationale: aiItem.estimationRationale,
          technicalRisks: aiItem.technicalRisks || [],
          estimationAssumptions: aiItem.estimationAssumptions || [],
          needsDecomposition: aiItem.needsDecomposition,
          decompositionReason: aiItem.decompositionReason,
          dependencies: cleanDeps,
          implementationOrder: assignedOrder,
          aiRecommendedOrder: aiItem.implementationOrder,
          mvpClassification: aiItem.mvpClassification,
          mvpRationale: aiItem.mvpRationale,
          recommendedTeamRole: aiItem.recommendedTeamRole,
          generationStatus: 'generated',
          approvalStatus: 'pending_review',
          aiGenerationLogId: log._id,
          createdBy: userId,
          updatedBy: userId,
        });
        existingByStoryId.set(String(story._id), created);
        createdCount += 1;
        createdOrUpdatedIds.push(created._id);
      }

      // Second pass: ensure prerequisiteBacklogItemId references are linked for newly created items
      const allProjectItems = await BacklogItem.find({ projectId: project._id }).lean();
      const itemIdByStoryId = new Map(allProjectItems.map((i) => [String(i.userStoryId), i._id]));
      for (const item of allProjectItems) {
        if (!item.dependencies?.length) continue;
        let dirty = false;
        const patchedDeps = item.dependencies.map((d) => {
          const targetBlId = itemIdByStoryId.get(String(d.prerequisiteStoryId)) || null;
          if (String(d.prerequisiteBacklogItemId || '') !== String(targetBlId || '')) {
            dirty = true;
          }
          return { ...d, prerequisiteBacklogItemId: targetBlId };
        });
        if (dirty) {
          await BacklogItem.findByIdAndUpdate(item._id, { $set: { dependencies: patchedDeps } });
        }
      }

      const productBacklog = await ProductBacklog.findOneAndUpdate(
        { projectId: project._id },
        {
          $set: {
            'mvpScopeSummary.mvpObjectives': validated.mvpScopeSummary.mvpObjectives,
            'mvpScopeSummary.essentialFeatures': validated.mvpScopeSummary.essentialFeatures,
            'mvpScopeSummary.optionalFeatures': validated.mvpScopeSummary.optionalFeatures,
            'mvpScopeSummary.deferredFeatures': validated.mvpScopeSummary.deferredFeatures,
            'mvpScopeSummary.majorMvpRisks': validated.mvpScopeSummary.majorMvpRisks,
            'mvpScopeSummary.reviewed': false,
            'mvpScopeSummary.reviewedBy': null,
            'mvpScopeSummary.reviewedAt': null,
            dependencyHealth,
            workflowStatus: 'in_review',
            sprintPlanningReady: false,
            lastGeneratedAt: new Date(),
            lastGenerationLogId: log._id,
          },
          $setOnInsert: { projectId: project._id },
        },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      await Project.findByIdAndUpdate(project._id, {
        $set: {
          'workflowMeta.backlogUpdatedAt': new Date(),
          'workflowMeta.sprintPlanningReady': false,
        },
      });

      const items = await populateBacklogItemQuery(
        BacklogItem.find({ projectId: project._id }).sort({ implementationOrder: 1, createdAt: 1 })
      ).lean();

      return {
        generatedIds: createdOrUpdatedIds,
        payload: {
          items,
          productBacklog,
          stats: {
            createdCount,
            updatedCount,
            preservedCount: preservedItems.length,
          },
        },
      };
    },
  });
}

/**
 * Regenerates AI recommendations for a single backlog item.
 * Refuses to overwrite approved items or silently overwrite manually edited items.
 */
async function regenerateSingleBacklogItem(
  project,
  itemId,
  userId,
  { confirmOverwrite = false } = {}
) {
  const existingItem = await BacklogItem.findOne({ _id: itemId, projectId: project._id });
  if (!existingItem) {
    throw new AppError('Backlog item not found in this project.', 404, 'BACKLOG_ITEM_NOT_FOUND');
  }

  if (existingItem.approvalStatus === 'approved') {
    throw new AppError(
      'Approved backlog items cannot be overwritten by AI regeneration. Reject or unapprove the item first.',
      409,
      'APPROVED_ITEM_PROTECTED'
    );
  }

  const isManuallyEdited =
    existingItem.generationStatus === 'edited' || (existingItem.manualOverrides || []).length > 0;
  if (isManuallyEdited && !confirmOverwrite) {
    throw new AppError(
      'This backlog item has manual edits. Confirm overwrite before regenerating its AI recommendation.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  return generateProductBacklog(project, userId, {
    storyIds: [existingItem.userStoryId],
    mode: 'replace_unapproved',
    confirmOverwriteEdited: true,
  });
}

module.exports = {
  generateProductBacklog,
  regenerateSingleBacklogItem,
  populateBacklogItemQuery,
};
