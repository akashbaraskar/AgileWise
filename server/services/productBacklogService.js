const Project = require('../models/Project');
const { Epic } = require('../models/Epic');
const { UserStory, STORY_POINT_VALUES } = require('../models/UserStory');
const { BacklogItem } = require('../models/BacklogItem');
const { ProductBacklog } = require('../models/ProductBacklog');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');
const { wouldCreateCycle, evaluateDependencyConflicts } = require('../utils/dependencyGraph');
const { populateBacklogItemQuery } = require('./ai/backlogGenerationService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function addOverrideFields(existingOverrides = [], fields = []) {
  return Array.from(new Set([...(existingOverrides || []), ...fields]));
}

async function computeSummaryAndReadiness(projectId) {
  const [items, productBacklog, approvedStoriesCount] = await Promise.all([
    BacklogItem.find({ projectId })
      .populate('userStoryId', 'code title')
      .populate('dependencies.prerequisiteStoryId', 'code title')
      .sort({ implementationOrder: 1, createdAt: 1 })
      .lean(),
    ProductBacklog.findOne({ projectId }).lean(),
    UserStory.countDocuments({ projectId, approvalStatus: 'approved' }),
  ]);

  const activeItems = items.filter((i) => i.approvalStatus !== 'rejected');
  const approvedItems = items.filter((i) => i.approvalStatus === 'approved');
  const pendingItems = items.filter((i) => i.approvalStatus === 'pending_review');
  const rejectedItems = items.filter((i) => i.approvalStatus === 'rejected');

  const totalEstimatedStoryPoints = activeItems.reduce(
    (sum, i) => sum + (Number(i.estimatedStoryPoints) || 0),
    0
  );
  const approvedStoryPoints = approvedItems.reduce(
    (sum, i) => sum + (Number(i.estimatedStoryPoints) || 0),
    0
  );

  const priorityDistribution = { must: 0, should: 0, could: 0, wont: 0 };
  const mvpDistribution = { mvp: 0, post_mvp: 0, future_scope: 0 };
  for (const item of activeItems) {
    if (priorityDistribution[item.priority] !== undefined) {
      priorityDistribution[item.priority] += 1;
    }
    if (mvpDistribution[item.mvpClassification] !== undefined) {
      mvpDistribution[item.mvpClassification] += 1;
    }
  }

  const needsReviewCount = items.filter((i) => i.needsReview).length;
  const oversizedCount = activeItems.filter(
    (i) => i.needsDecomposition || (Number(i.estimatedStoryPoints) || 0) >= 13
  ).length;

  const dependencyConflicts = evaluateDependencyConflicts(items);
  const hasCircularDependencies = Boolean(productBacklog?.dependencyHealth?.hasCircularDependencies);

  const requiredItemsApproved =
    activeItems.length > 0 && pendingItems.length === 0 && approvedItems.length > 0 && needsReviewCount === 0;
  const estimatesValid =
    approvedItems.length > 0 &&
    approvedItems.every((i) => STORY_POINT_VALUES.includes(i.estimatedStoryPoints));
  const mandatoryDependenciesResolved =
    !hasCircularDependencies && dependencyConflicts.length === 0;
  const mvpScopeReviewed = Boolean(productBacklog?.mvpScopeSummary?.reviewed);

  const blockingReasons = [];
  if (activeItems.length === 0 || approvedItems.length === 0) {
    blockingReasons.push('Generate and approve at least one product backlog item.');
  }
  if (pendingItems.length > 0) {
    blockingReasons.push(`${pendingItems.length} backlog item(s) still require review and approval.`);
  }
  if (needsReviewCount > 0) {
    blockingReasons.push(`${needsReviewCount} backlog item(s) are flagged for review due to upstream changes.`);
  }
  if (!estimatesValid && approvedItems.length > 0) {
    blockingReasons.push('All approved items must have valid Fibonacci story point estimates.');
  }
  if (hasCircularDependencies) {
    blockingReasons.push('Circular dependency warnings must be resolved.');
  }
  if (dependencyConflicts.length > 0) {
    blockingReasons.push(`${dependencyConflicts.length} dependency or implementation order conflict(s) detected.`);
  }
  if (!mvpScopeReviewed) {
    blockingReasons.push('Review and confirm the MVP Scope Recommendation.');
  }

  const isReadyForSprintPlanning =
    requiredItemsApproved &&
    estimatesValid &&
    mandatoryDependenciesResolved &&
    mvpScopeReviewed;

  const completionStatus = productBacklog?.sprintPlanningReady
    ? 'completed'
    : items.length > 0
      ? 'in_review'
      : 'not_started';

  return {
    summary: {
      totalItems: items.length,
      activeItems: activeItems.length,
      approvedItems: approvedItems.length,
      pendingReviewItems: pendingItems.length,
      rejectedItems: rejectedItems.length,
      totalEstimatedStoryPoints,
      approvedStoryPoints,
      mustHaveItems: priorityDistribution.must,
      mvpItems: mvpDistribution.mvp,
      oversizedItems: oversizedCount,
      needsReviewItems: needsReviewCount,
      approvedStoriesCount,
      unbackloggedStoriesCount: Math.max(0, approvedStoriesCount - items.length),
      priorityDistribution,
      mvpDistribution,
      completionStatus,
    },
    dependencyConflicts,
    readiness: {
      requiredItemsApproved,
      estimatesValid,
      mandatoryDependenciesResolved,
      mvpScopeReviewed,
      isReadyForSprintPlanning,
      completed: Boolean(productBacklog?.sprintPlanningReady),
      completedAt: productBacklog?.completedAt || null,
      blockingReasons,
    },
    productBacklog,
  };
}

async function listProjectBacklog(projectId, query = {}) {
  const {
    search,
    epicId,
    priority,
    complexityLevel,
    mvpClassification,
    approvalStatus,
    sortBy = 'order',
    sortDir = 'asc',
  } = query;

  const filter = { projectId };
  if (epicId) filter.epicId = epicId;
  if (priority) filter.priority = priority;
  if (complexityLevel) filter.complexityLevel = complexityLevel;
  if (mvpClassification) filter.mvpClassification = mvpClassification;
  if (approvalStatus) filter.approvalStatus = approvalStatus;

  const dir = sortDir === 'desc' ? -1 : 1;
  let sortSpec = { implementationOrder: dir, createdAt: 1 };
  if (sortBy === 'storyPoints') sortSpec = { estimatedStoryPoints: dir, implementationOrder: 1 };
  if (sortBy === 'businessValue') sortSpec = { businessValueScore: dir, implementationOrder: 1 };

  const [allMatched, statsData, epics, recentLogs, approvedStories] = await Promise.all([
    populateBacklogItemQuery(BacklogItem.find(filter).sort(sortSpec)).lean(),
    computeSummaryAndReadiness(projectId),
    Epic.find({ projectId, approvalStatus: 'approved' }).select('code title').sort({ createdAt: 1 }).lean(),
    AIGenerationLog.find({
      projectId,
      stage: { $in: ['product_backlog_generation', 'product_backlog_analysis'] },
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' })
      .select('code title epicId approvalStatus')
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  let items = allMatched;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    items = allMatched.filter(
      (item) =>
        regex.test(item.code || '') ||
        regex.test(item.title || '') ||
        regex.test(item.userStoryId?.code || '') ||
        regex.test(item.epicId?.code || '')
    );
  }

  return {
    items,
    productBacklog: statsData.productBacklog,
    summary: statsData.summary,
    dependencyConflicts: statsData.dependencyConflicts,
    readiness: statsData.readiness,
    epics,
    approvedStories,
    recentLogs,
  };
}

async function getBacklogSummary(projectId) {
  const stats = await computeSummaryAndReadiness(projectId);
  return {
    summary: stats.summary,
    dependencyConflicts: stats.dependencyConflicts,
    readiness: stats.readiness,
  };
}

async function getBacklogWorkflowStatus(project) {
  const stats = await computeSummaryAndReadiness(project._id);
  return {
    workflowStatus: stats.productBacklog?.workflowStatus || 'not_started',
    sprintPlanningReady: Boolean(stats.productBacklog?.sprintPlanningReady),
    readiness: stats.readiness,
    summary: stats.summary,
    dependencyHealth: stats.productBacklog?.dependencyHealth || {
      hasCircularDependencies: false,
      circularDependencyWarnings: [],
    },
  };
}

async function getBacklogItemById(projectId, itemId) {
  const item = await populateBacklogItemQuery(
    BacklogItem.findOne({ _id: itemId, projectId })
  ).lean();
  if (!item) {
    throw new AppError('Backlog item not found in this project.', 404, 'BACKLOG_ITEM_NOT_FOUND');
  }
  return item;
}

async function validateDependenciesForItem(projectId, targetItem, rawDeps = []) {
  const projectItems = await BacklogItem.find({ projectId })
    .populate('userStoryId', 'code title')
    .lean();

  const storyIdsInProject = await UserStory.find({
    projectId,
    approvalStatus: 'approved',
  })
    .select('_id code')
    .lean();
  const validStoryIds = new Set(storyIdsInProject.map((s) => String(s._id)));
  const itemByStoryId = new Map(projectItems.map((i) => [String(i.userStoryId?._id || i.userStoryId), i]));

  const targetStoryId = String(targetItem.userStoryId);
  const cleaned = [];
  const seenPrereqs = new Set();

  for (const dep of rawDeps) {
    const prereqId = String(dep.prerequisiteStoryId);
    if (prereqId === targetStoryId) {
      throw new AppError(
        'A backlog item cannot depend on its own user story (self-dependency).',
        400,
        'SELF_DEPENDENCY_FORBIDDEN'
      );
    }
    if (!validStoryIds.has(prereqId)) {
      throw new AppError(
        'Prerequisite user story must be a valid approved user story within the same project.',
        400,
        'INVALID_DEPENDENCY_REFERENCE'
      );
    }
    if (seenPrereqs.has(prereqId)) continue;
    seenPrereqs.add(prereqId);

    cleaned.push({
      prerequisiteStoryId: prereqId,
      prerequisiteBacklogItemId: itemByStoryId.get(prereqId)?._id || null,
      dependencyType: dep.dependencyType || 'technical',
      reason: dep.reason,
    });
  }

  const cycle = wouldCreateCycle(
    projectItems,
    targetStoryId,
    cleaned.map((d) => d.prerequisiteStoryId)
  );
  if (cycle) {
    throw new AppError(cycle.message, 400, 'CIRCULAR_DEPENDENCY_DETECTED', [
      {
        field: 'dependencies',
        message: `${cycle.message}. ${cycle.resolutionRecommendation}`,
      },
    ]);
  }

  return cleaned;
}

async function markBacklogModified(projectId, item) {
  await Promise.all([
    Project.findByIdAndUpdate(projectId, {
      $set: {
        'workflowMeta.backlogUpdatedAt': new Date(),
        'workflowMeta.sprintPlanningReady': false,
      },
    }),
    ProductBacklog.findOneAndUpdate(
      { projectId },
      {
        $set: {
          workflowStatus: item?.approvalStatus === 'approved' ? 'in_review' : 'in_review',
          sprintPlanningReady: false,
        },
      }
    ),
  ]);
}

async function updateBacklogItem(projectId, itemId, userId, updates) {
  const item = await BacklogItem.findOne({ _id: itemId, projectId });
  if (!item) {
    throw new AppError('Backlog item not found in this project.', 404, 'BACKLOG_ITEM_NOT_FOUND');
  }

  const overrideFields = [];

  if (updates.priority !== undefined) {
    item.priority = updates.priority;
    overrideFields.push('priority');
  }
  if (updates.priorityRationale !== undefined) {
    item.priorityRationale = updates.priorityRationale;
    overrideFields.push('priority');
  }
  if (updates.businessValueScore !== undefined) {
    item.businessValueScore = updates.businessValueScore;
    overrideFields.push('businessValueScore');
  }
  if (updates.estimatedStoryPoints !== undefined) {
    item.estimatedStoryPoints = updates.estimatedStoryPoints;
    if (updates.estimatedStoryPoints >= 13 && updates.needsDecomposition === undefined) {
      item.needsDecomposition = true;
      if (!item.decompositionReason) {
        item.decompositionReason = `Story estimated at ${updates.estimatedStoryPoints} points; consider splitting before sprint planning.`;
      }
    } else if (updates.estimatedStoryPoints < 13 && updates.needsDecomposition === undefined) {
      item.needsDecomposition = false;
    }
    overrideFields.push('storyPoints');
  }
  if (updates.complexityLevel !== undefined) {
    item.complexityLevel = updates.complexityLevel;
    overrideFields.push('complexityLevel');
  }
  if (updates.estimationRationale !== undefined) {
    item.estimationRationale = updates.estimationRationale;
    overrideFields.push('storyPoints');
  }
  if (updates.technicalRisks !== undefined) {
    item.technicalRisks = updates.technicalRisks;
  }
  if (updates.estimationAssumptions !== undefined) {
    item.estimationAssumptions = updates.estimationAssumptions;
  }
  if (updates.needsDecomposition !== undefined) {
    item.needsDecomposition = updates.needsDecomposition;
  }
  if (updates.decompositionReason !== undefined) {
    item.decompositionReason = updates.decompositionReason;
  }
  if (updates.implementationOrder !== undefined) {
    item.implementationOrder = updates.implementationOrder;
    overrideFields.push('implementationOrder');
  }
  if (updates.mvpClassification !== undefined) {
    item.mvpClassification = updates.mvpClassification;
    overrideFields.push('mvpClassification');
  }
  if (updates.mvpRationale !== undefined) {
    item.mvpRationale = updates.mvpRationale;
    overrideFields.push('mvpClassification');
  }
  if (updates.recommendedTeamRole !== undefined) {
    item.recommendedTeamRole = updates.recommendedTeamRole;
    overrideFields.push('recommendedTeamRole');
  }
  if (updates.dependencies !== undefined) {
    item.dependencies = await validateDependenciesForItem(projectId, item, updates.dependencies);
    overrideFields.push('dependencies');
  }

  item.manualOverrides = addOverrideFields(item.manualOverrides, overrideFields);
  if (item.generationStatus === 'generated') {
    item.generationStatus = 'edited';
  }
  item.needsReview = false;
  item.needsReviewReason = '';
  item.updatedBy = userId;

  await item.save();
  await markBacklogModified(projectId, item);

  // If dependencies changed, clear stale circular dependency warning if no cycles remain
  if (updates.dependencies !== undefined) {
    await ProductBacklog.findOneAndUpdate(
      { projectId },
      {
        $set: {
          'dependencyHealth.hasCircularDependencies': false,
          'dependencyHealth.circularDependencyWarnings': [],
        },
      }
    );
  }

  return populateBacklogItemQuery(BacklogItem.findById(item._id)).lean();
}

async function reorderBacklogItems(projectId, userId, orderedItemIds) {
  const allItems = await BacklogItem.find({ projectId }).select('_id').lean();
  const validIds = new Set(allItems.map((i) => String(i._id)));

  const uniqueRequested = Array.from(new Set(orderedItemIds.map(String)));
  for (const id of uniqueRequested) {
    if (!validIds.has(id)) {
      throw new AppError(
        'One or more backlog items do not belong to this project.',
        404,
        'BACKLOG_ITEM_NOT_FOUND'
      );
    }
  }

  // Append any unmentioned project items at the end preserving relative order
  const remaining = allItems
    .map((i) => String(i._id))
    .filter((id) => !uniqueRequested.includes(id));
  const finalSequence = [...uniqueRequested, ...remaining];

  const bulkOps = finalSequence.map((id, idx) => ({
    updateOne: {
      filter: { _id: id, projectId },
      update: {
        $set: {
          implementationOrder: idx + 1,
          updatedBy: userId,
        },
        $addToSet: { manualOverrides: 'implementationOrder' },
      },
    },
  }));

  if (bulkOps.length > 0) {
    await BacklogItem.bulkWrite(bulkOps);
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.backlogUpdatedAt': new Date() },
  });

  return populateBacklogItemQuery(
    BacklogItem.find({ projectId }).sort({ implementationOrder: 1, createdAt: 1 })
  ).lean();
}

async function approveOrRejectBacklogItem(projectId, itemId, userId, action = 'approve') {
  const item = await BacklogItem.findOne({ _id: itemId, projectId });
  if (!item) {
    throw new AppError('Backlog item not found in this project.', 404, 'BACKLOG_ITEM_NOT_FOUND');
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  item.approvalStatus = nextStatus;
  item.approvedBy = nextStatus === 'approved' ? userId : null;
  item.approvedAt = nextStatus === 'approved' ? now : null;
  item.needsReview = false;
  item.needsReviewReason = '';
  item.updatedBy = userId;
  await item.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.backlogUpdatedAt': now,
      ...(nextStatus === 'rejected' ? { 'workflowMeta.sprintPlanningReady': false } : {}),
    },
  });

  if (nextStatus === 'rejected') {
    await Promise.all([
      ProductBacklog.findOneAndUpdate(
        { projectId },
        { $set: { workflowStatus: 'in_review', sprintPlanningReady: false } }
      ),
      Sprint.updateMany(
        { projectId, 'assignedStories.userStoryId': item.userStoryId },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Backlog item ${item.code} was rejected — review sprint scope.`,
          },
        }
      ),
      Task.updateMany(
        { projectId, userStoryId: item.userStoryId },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Backlog item ${item.code} was rejected — review dependent tasks.`,
          },
        }
      ),
    ]);
  }

  return populateBacklogItemQuery(BacklogItem.findById(item._id)).lean();
}

async function bulkApproveBacklogItems(
  projectId,
  userId,
  { itemIds = [], scope = 'selected', action = 'approve' } = {}
) {
  let targetIds = itemIds;

  if (scope === 'all_eligible') {
    const eligible = await BacklogItem.find({
      projectId,
      ...(action === 'approve'
        ? {
            $or: [
              { approvalStatus: { $in: ['pending_review', 'rejected'] } },
              { approvalStatus: 'approved', needsReview: true },
            ],
          }
        : { approvalStatus: { $ne: 'rejected' } }),
    })
      .select('_id')
      .lean();
    targetIds = eligible.map((i) => i._id);
  } else {
    const found = await BacklogItem.find({ _id: { $in: itemIds }, projectId })
      .select('_id')
      .lean();
    if (found.length !== itemIds.length) {
      throw new AppError(
        'One or more backlog items were not found in this project.',
        404,
        'BACKLOG_ITEM_NOT_FOUND'
      );
    }
  }

  if (targetIds.length === 0) {
    return [];
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await BacklogItem.updateMany(
    { _id: { $in: targetIds }, projectId },
    {
      $set: {
        approvalStatus: nextStatus,
        approvedBy: nextStatus === 'approved' ? userId : null,
        approvedAt: nextStatus === 'approved' ? now : null,
        needsReview: false,
        needsReviewReason: '',
        updatedBy: userId,
      },
    }
  );

  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.backlogUpdatedAt': now,
      ...(nextStatus === 'rejected' ? { 'workflowMeta.sprintPlanningReady': false } : {}),
    },
  });

  if (nextStatus === 'rejected') {
    await Promise.all([
      ProductBacklog.findOneAndUpdate(
        { projectId },
        { $set: { workflowStatus: 'in_review', sprintPlanningReady: false } }
      ),
      Sprint.updateMany(
        { projectId, 'assignedStories.userStoryId': item.userStoryId },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Backlog item ${item.code} was rejected — review sprint scope.`,
          },
        }
      ),
      Task.updateMany(
        { projectId, userStoryId: item.userStoryId },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Backlog item ${item.code} was rejected — review dependent tasks.`,
          },
        }
      ),
    ]);
  }

  return populateBacklogItemQuery(
    BacklogItem.find({ _id: { $in: targetIds }, projectId }).sort({ implementationOrder: 1 })
  ).lean();
}

async function reviewMvpScope(projectId, userId, reviewed = true) {
  const existing = await ProductBacklog.findOne({ projectId });
  if (!existing) {
    throw new AppError(
      'Generate the product backlog before reviewing MVP scope.',
      400,
      'BACKLOG_NOT_FOUND'
    );
  }

  existing.mvpScopeSummary.reviewed = Boolean(reviewed);
  existing.mvpScopeSummary.reviewedBy = reviewed ? userId : null;
  existing.mvpScopeSummary.reviewedAt = reviewed ? new Date() : null;
  if (!reviewed) {
    existing.sprintPlanningReady = false;
    existing.workflowStatus = 'in_review';
  }
  await existing.save();

  if (!reviewed) {
    await Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.sprintPlanningReady': false },
    });
  }

  return existing.toJSON();
}

async function completeBacklogPhase(project, userId) {
  const stats = await computeSummaryAndReadiness(project._id);
  if (!stats.readiness.isReadyForSprintPlanning) {
    throw new AppError(
      'Product backlog is not ready to proceed to Sprint Planning.',
      400,
      'BACKLOG_COMPLETION_BLOCKED',
      stats.readiness.blockingReasons.map((msg) => ({
        field: 'readiness',
        message: msg,
      }))
    );
  }

  const now = new Date();
  const [productBacklog] = await Promise.all([
    ProductBacklog.findOneAndUpdate(
      { projectId: project._id },
      {
        $set: {
          workflowStatus: 'completed',
          sprintPlanningReady: true,
          completedAt: now,
          completedBy: userId,
        },
      },
      { returnDocument: 'after' }
    ).lean(),
    Project.findByIdAndUpdate(project._id, {
      $set: {
        'workflowMeta.backlogUpdatedAt': now,
        'workflowMeta.backlogCompletedAt': now,
        'workflowMeta.backlogCompletedBy': userId,
        'workflowMeta.sprintPlanningReady': true,
      },
    }),
  ]);

  return {
    productBacklog,
    summary: stats.summary,
    readiness: {
      ...stats.readiness,
      completed: true,
      completedAt: now,
    },
    nextPhase: {
      key: 'sprint-planning',
      title: 'Sprint Planning',
      ready: true,
    },
  };
}

async function updateAnalysisRecommendationStatus(projectId, recId, status) {
  const pb = await ProductBacklog.findOne({ projectId });
  if (!pb || !pb.latestAnalysis?.recommendations?.length) {
    throw new AppError('Backlog analysis recommendation not found.', 404, 'RECOMMENDATION_NOT_FOUND');
  }

  const rec = pb.latestAnalysis.recommendations.id(recId);
  if (!rec) {
    throw new AppError('Backlog analysis recommendation not found.', 404, 'RECOMMENDATION_NOT_FOUND');
  }

  rec.status = status;
  await pb.save();
  return pb.latestAnalysis.toJSON ? pb.latestAnalysis.toJSON() : pb.latestAnalysis;
}

module.exports = {
  listProjectBacklog,
  getBacklogSummary,
  getBacklogWorkflowStatus,
  getBacklogItemById,
  updateBacklogItem,
  reorderBacklogItems,
  approveOrRejectBacklogItem,
  bulkApproveBacklogItems,
  reviewMvpScope,
  completeBacklogPhase,
  updateAnalysisRecommendationStatus,
};
