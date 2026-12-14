const Project = require('../models/Project');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory, formatUserStoryDescription } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');

function populateStoryQuery(query) {
  return query
    .populate('epicId', 'code title approvalStatus')
    .populate('relatedRequirementIds', 'code title status')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function listProjectStories(projectId, { epicId, approvalStatus } = {}) {
  const filter = { projectId };
  if (epicId) filter.epicId = epicId;
  if (approvalStatus) filter.approvalStatus = approvalStatus;

  const [stories, criteriaStats, recentLogs] = await Promise.all([
    populateStoryQuery(UserStory.find(filter).sort({ createdAt: 1 })).lean(),
    AcceptanceCriteria.aggregate([
      { $match: { projectId } },
      {
        $group: {
          _id: '$userStoryId',
          totalCriteria: { $sum: 1 },
          approvedCriteria: {
            $sum: { $cond: [{ $eq: ['$approvalStatus', 'approved'] }, 1, 0] },
          },
        },
      },
    ]),
    AIGenerationLog.find({ projectId, stage: 'user_story_generation' })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const statsMap = new Map(criteriaStats.map((s) => [String(s._id), s]));
  const enriched = stories.map((story) => {
    const stat = statsMap.get(String(story._id));
    return {
      ...story,
      criteriaCount: stat?.totalCriteria || 0,
      approvedCriteriaCount: stat?.approvedCriteria || 0,
    };
  });

  return { stories: enriched, recentLogs };
}

async function validateProjectRequirements(projectId, requirementIds = []) {
  if (!requirementIds || requirementIds.length === 0) return [];
  const found = await Requirement.find({
    _id: { $in: requirementIds },
    projectId,
  })
    .select('_id')
    .lean();
  if (found.length !== requirementIds.length) {
    throw new AppError(
      'One or more related requirements do not belong to this project.',
      400,
      'INVALID_REQUIREMENT_REFERENCE'
    );
  }
  return found.map((r) => r._id);
}

async function createManualStory(projectId, userId, payload) {
  const parentEpic = await Epic.findOne({ _id: payload.epicId, projectId });
  if (!parentEpic) {
    throw new AppError('Parent epic not found in this project', 404, 'EPIC_NOT_FOUND');
  }
  if (parentEpic.approvalStatus !== 'approved') {
    throw new AppError(
      'User stories can only be created under approved epics.',
      400,
      'UNAPPROVED_EPIC_FORBIDDEN'
    );
  }

  const validReqIds =
    payload.relatedRequirementIds && payload.relatedRequirementIds.length > 0
      ? await validateProjectRequirements(projectId, payload.relatedRequirementIds)
      : parentEpic.relatedRequirementIds;

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.story': 1 },
      $set: { 'workflowMeta.storiesUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const code = `${updatedProject.key}-US-${updatedProject.counters.story}`;
  const story = await UserStory.create({
    projectId,
    epicId: parentEpic._id,
    relatedRequirementIds: validReqIds,
    code,
    title: payload.title,
    userRole: payload.userRole,
    goal: payload.goal,
    businessBenefit: payload.businessBenefit,
    description: formatUserStoryDescription(
      payload.userRole,
      payload.goal,
      payload.businessBenefit
    ),
    suggestedPriority: payload.suggestedPriority || 'should',
    estimatedStoryPoints: payload.estimatedStoryPoints ?? null,
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    createdBy: userId,
    updatedBy: userId,
  });

  return populateStoryQuery(UserStory.findById(story._id)).lean();
}

async function updateStory(projectId, storyId, userId, updates) {
  const story = await UserStory.findOne({ _id: storyId, projectId });
  if (!story) {
    throw new AppError('User story not found in this project', 404, 'STORY_NOT_FOUND');
  }

  const contentChanged =
    (updates.title !== undefined && updates.title !== story.title) ||
    (updates.userRole !== undefined && updates.userRole !== story.userRole) ||
    (updates.goal !== undefined && updates.goal !== story.goal) ||
    (updates.businessBenefit !== undefined && updates.businessBenefit !== story.businessBenefit);

  if (updates.title !== undefined) story.title = updates.title;
  if (updates.userRole !== undefined) story.userRole = updates.userRole;
  if (updates.goal !== undefined) story.goal = updates.goal;
  if (updates.businessBenefit !== undefined) story.businessBenefit = updates.businessBenefit;
  if (updates.suggestedPriority !== undefined) story.suggestedPriority = updates.suggestedPriority;
  if (updates.estimatedStoryPoints !== undefined) {
    story.estimatedStoryPoints = updates.estimatedStoryPoints;
  }
  if (updates.relatedRequirementIds !== undefined) {
    story.relatedRequirementIds = await validateProjectRequirements(
      projectId,
      updates.relatedRequirementIds
    );
  }

  story.description = formatUserStoryDescription(
    story.userRole,
    story.goal,
    story.businessBenefit
  );

  if (story.generationStatus === 'generated' && contentChanged) {
    story.generationStatus = 'edited';
  }
  story.needsReview = false;
  story.needsReviewReason = '';
  story.updatedBy = userId;
  await story.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.storiesUpdatedAt': new Date() },
  });

  if (contentChanged) {
    await Promise.all([
      AcceptanceCriteria.updateMany(
        { projectId, userStoryId: story._id },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Parent user story ${story.code} was edited — review or regenerate acceptance criteria.`,
          },
        }
      ),
      BacklogItem.updateMany(
        { projectId, userStoryId: story._id },
        {
          $set: {
            title: story.title,
            description: story.description,
            needsReview: true,
            needsReviewReason: `Parent user story ${story.code} was edited — review backlog item priority, estimate, and scope.`,
          },
        }
      ),
    ]);
  }

  return populateStoryQuery(UserStory.findById(story._id)).lean();
}

async function approveOrRejectStories(projectId, storyIds, userId, action = 'approve') {
  const stories = await UserStory.find({ _id: { $in: storyIds }, projectId });
  if (stories.length !== storyIds.length) {
    throw new AppError(
      'One or more user stories were not found in this project',
      404,
      'STORY_NOT_FOUND'
    );
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await UserStory.updateMany(
    { _id: { $in: storyIds }, projectId },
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
    await BacklogItem.updateMany(
      { projectId, userStoryId: { $in: storyIds } },
      {
        $set: {
          needsReview: true,
          needsReviewReason: 'Source user story approval was revoked — review affected backlog item.',
        },
      }
    );
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.storiesUpdatedAt': now },
  });

  return populateStoryQuery(
    UserStory.find({ _id: { $in: storyIds }, projectId }).sort({ createdAt: 1 })
  ).lean();
}

async function deleteStory(projectId, storyId) {
  const story = await UserStory.findOne({ _id: storyId, projectId });
  if (!story) {
    throw new AppError('User story not found in this project', 404, 'STORY_NOT_FOUND');
  }

  const approvedCriteria = await AcceptanceCriteria.countDocuments({
    projectId,
    userStoryId: story._id,
    approvalStatus: 'approved',
  });
  if (approvedCriteria > 0) {
    throw new AppError(
      'Cannot delete a user story with approved acceptance criteria. Delete or reject its criteria first.',
      409,
      'STORY_DELETE_CONFLICT'
    );
  }

  const approvedBacklog = await BacklogItem.countDocuments({
    projectId,
    userStoryId: story._id,
    approvalStatus: 'approved',
  });
  if (approvedBacklog > 0) {
    throw new AppError(
      'Cannot delete a user story with an approved product backlog item. Reject the backlog item first.',
      409,
      'STORY_DELETE_CONFLICT'
    );
  }

  await Promise.all([
    AcceptanceCriteria.deleteMany({ projectId, userStoryId: story._id }),
    BacklogItem.deleteMany({ projectId, userStoryId: story._id }),
    UserStory.findByIdAndDelete(story._id),
    Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.storiesUpdatedAt': new Date() },
    }),
  ]);

  return { deletedStoryId: storyId };
}

module.exports = {
  listProjectStories,
  createManualStory,
  updateStory,
  approveOrRejectStories,
  deleteStory,
};
