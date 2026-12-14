const Project = require('../models/Project');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria, formatGwtStatement } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');

function populateCriteriaQuery(query) {
  return query
    .populate('userStoryId', 'code title approvalStatus')
    .populate('epicId', 'code title')
    .populate('relatedRequirementIds', 'code title')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function listProjectCriteria(projectId, { userStoryId, epicId, approvalStatus } = {}) {
  const filter = { projectId };
  if (userStoryId) filter.userStoryId = userStoryId;
  if (epicId) filter.epicId = epicId;
  if (approvalStatus) filter.approvalStatus = approvalStatus;

  const [criteria, recentLogs] = await Promise.all([
    populateCriteriaQuery(
      AcceptanceCriteria.find(filter).sort({ userStoryId: 1, order: 1, createdAt: 1 })
    ).lean(),
    AIGenerationLog.find({ projectId, stage: 'acceptance_criteria_generation' })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return { criteria, recentLogs };
}

async function listCriteriaByStory(projectId, storyId) {
  const story = await UserStory.findOne({ _id: storyId, projectId }).lean();
  if (!story) {
    throw new AppError('User story not found in this project', 404, 'STORY_NOT_FOUND');
  }
  const criteria = await populateCriteriaQuery(
    AcceptanceCriteria.find({ projectId, userStoryId: storyId }).sort({ order: 1, createdAt: 1 })
  ).lean();
  return { story, criteria };
}

async function createManualCriteria(projectId, userId, payload) {
  const story = await UserStory.findOne({ _id: payload.userStoryId, projectId });
  if (!story) {
    throw new AppError('User story not found in this project', 404, 'STORY_NOT_FOUND');
  }
  if (story.approvalStatus !== 'approved') {
    throw new AppError(
      'Acceptance criteria can only be created for approved user stories.',
      400,
      'UNAPPROVED_STORY_FORBIDDEN'
    );
  }

  const existingCount = await AcceptanceCriteria.countDocuments({
    projectId,
    userStoryId: story._id,
  });

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.acceptanceCriteria': 1 },
      $set: { 'workflowMeta.criteriaUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const code = `${updatedProject.key}-AC-${updatedProject.counters.acceptanceCriteria}`;
  const criterion = await AcceptanceCriteria.create({
    projectId,
    userStoryId: story._id,
    epicId: story.epicId,
    relatedRequirementIds: story.relatedRequirementIds || [],
    code,
    title: payload.title || '',
    given: payload.given,
    when: payload.when,
    then: payload.then,
    statement: formatGwtStatement(payload.given, payload.when, payload.then),
    order: payload.order || existingCount + 1,
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    createdBy: userId,
    updatedBy: userId,
  });

  return populateCriteriaQuery(AcceptanceCriteria.findById(criterion._id)).lean();
}

async function updateCriterion(projectId, criteriaId, userId, updates) {
  const criterion = await AcceptanceCriteria.findOne({ _id: criteriaId, projectId });
  if (!criterion) {
    throw new AppError('Acceptance criterion not found in this project', 404, 'CRITERIA_NOT_FOUND');
  }

  const contentChanged =
    (updates.given !== undefined && updates.given !== criterion.given) ||
    (updates.when !== undefined && updates.when !== criterion.when) ||
    (updates.then !== undefined && updates.then !== criterion.then) ||
    (updates.title !== undefined && updates.title !== criterion.title);

  if (updates.title !== undefined) criterion.title = updates.title;
  if (updates.given !== undefined) criterion.given = updates.given;
  if (updates.when !== undefined) criterion.when = updates.when;
  if (updates.then !== undefined) criterion.then = updates.then;
  if (updates.order !== undefined) criterion.order = updates.order;

  criterion.statement = formatGwtStatement(criterion.given, criterion.when, criterion.then);

  if (criterion.generationStatus === 'generated' && contentChanged) {
    criterion.generationStatus = 'edited';
  }
  criterion.needsReview = false;
  criterion.needsReviewReason = '';
  criterion.updatedBy = userId;
  await criterion.save();

  await Promise.all([
    Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.criteriaUpdatedAt': new Date() },
    }),
    BacklogItem.updateMany(
      { projectId, userStoryId: criterion.userStoryId },
      {
        $set: {
          needsReview: true,
          needsReviewReason: `Acceptance criterion ${criterion.code} was edited — review linked backlog item.`,
        },
      }
    ),
  ]);

  return populateCriteriaQuery(AcceptanceCriteria.findById(criterion._id)).lean();
}

async function approveOrRejectCriteria(projectId, criteriaIds, userId, action = 'approve') {
  const items = await AcceptanceCriteria.find({ _id: { $in: criteriaIds }, projectId });
  if (items.length !== criteriaIds.length) {
    throw new AppError(
      'One or more acceptance criteria were not found in this project',
      404,
      'CRITERIA_NOT_FOUND'
    );
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await AcceptanceCriteria.updateMany(
    { _id: { $in: criteriaIds }, projectId },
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

  if (nextStatus === 'rejected') {
    const affectedStoryIds = Array.from(new Set(items.map((c) => c.userStoryId)));
    await BacklogItem.updateMany(
      { projectId, userStoryId: { $in: affectedStoryIds } },
      {
        $set: {
          needsReview: true,
          needsReviewReason: 'Linked acceptance criteria were rejected — review affected backlog item.',
        },
      }
    );
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.criteriaUpdatedAt': now },
  });

  return populateCriteriaQuery(
    AcceptanceCriteria.find({ _id: { $in: criteriaIds }, projectId }).sort({ order: 1 })
  ).lean();
}

async function deleteCriterion(projectId, criteriaId) {
  const criterion = await AcceptanceCriteria.findOne({ _id: criteriaId, projectId });
  if (!criterion) {
    throw new AppError('Acceptance criterion not found in this project', 404, 'CRITERIA_NOT_FOUND');
  }

  await AcceptanceCriteria.findByIdAndDelete(criterion._id);
  await Promise.all([
    Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.criteriaUpdatedAt': new Date() },
    }),
    BacklogItem.updateMany(
      { projectId, userStoryId: criterion.userStoryId },
      {
        $pull: { relatedAcceptanceCriteriaIds: criterion._id },
        $set: {
          needsReview: true,
          needsReviewReason: `Acceptance criterion ${criterion.code} was deleted — review linked backlog item.`,
        },
      }
    ),
  ]);

  return { deletedCriteriaId: criteriaId };
}

module.exports = {
  listProjectCriteria,
  listCriteriaByStory,
  createManualCriteria,
  updateCriterion,
  approveOrRejectCriteria,
  deleteCriterion,
};
