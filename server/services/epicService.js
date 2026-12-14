const Project = require('../models/Project');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { AIGenerationLog } = require('../models/AIGenerationLog');
const AppError = require('../utils/AppError');

function populateEpicQuery(query) {
  return query
    .populate('relatedRequirementIds', 'code title status category')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

async function listProjectEpics(projectId, { approvalStatus } = {}) {
  const filter = { projectId };
  if (approvalStatus) filter.approvalStatus = approvalStatus;

  const [epics, storyStats, recentLogs] = await Promise.all([
    populateEpicQuery(Epic.find(filter).sort({ createdAt: 1 })).lean(),
    UserStory.aggregate([
      { $match: { projectId } },
      {
        $group: {
          _id: '$epicId',
          totalStories: { $sum: 1 },
          approvedStories: {
            $sum: { $cond: [{ $eq: ['$approvalStatus', 'approved'] }, 1, 0] },
          },
        },
      },
    ]),
    AIGenerationLog.find({ projectId, stage: 'epic_generation' })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const statsMap = new Map(storyStats.map((s) => [String(s._id), s]));
  const enriched = epics.map((epic) => {
    const stat = statsMap.get(String(epic._id));
    return {
      ...epic,
      storyCount: stat?.totalStories || 0,
      approvedStoryCount: stat?.approvedStories || 0,
    };
  });

  return { epics: enriched, recentLogs };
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

async function createManualEpic(projectId, userId, payload) {
  const validReqIds = await validateProjectRequirements(projectId, payload.relatedRequirementIds);

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.epic': 1 },
      $set: { 'workflowMeta.epicsUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  if (!updatedProject) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const code = `${updatedProject.key}-EP-${updatedProject.counters.epic}`;
  const epic = await Epic.create({
    projectId,
    code,
    title: payload.title,
    description: payload.description,
    businessValue: payload.businessValue,
    relatedRequirementIds: validReqIds,
    suggestedPriority: payload.suggestedPriority || 'should',
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    createdBy: userId,
    updatedBy: userId,
  });

  return populateEpicQuery(Epic.findById(epic._id)).lean();
}

async function updateEpic(projectId, epicId, userId, updates) {
  const epic = await Epic.findOne({ _id: epicId, projectId });
  if (!epic) {
    throw new AppError('Epic not found in this project', 404, 'EPIC_NOT_FOUND');
  }

  const contentChanged =
    (updates.title !== undefined && updates.title !== epic.title) ||
    (updates.description !== undefined && updates.description !== epic.description) ||
    (updates.businessValue !== undefined && updates.businessValue !== epic.businessValue);

  if (updates.title !== undefined) epic.title = updates.title;
  if (updates.description !== undefined) epic.description = updates.description;
  if (updates.businessValue !== undefined) epic.businessValue = updates.businessValue;
  if (updates.suggestedPriority !== undefined) epic.suggestedPriority = updates.suggestedPriority;
  if (updates.relatedRequirementIds !== undefined) {
    epic.relatedRequirementIds = await validateProjectRequirements(
      projectId,
      updates.relatedRequirementIds
    );
  }

  if (epic.generationStatus === 'generated' && contentChanged) {
    epic.generationStatus = 'edited';
  }
  epic.needsReview = false;
  epic.needsReviewReason = '';
  epic.updatedBy = userId;
  await epic.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.epicsUpdatedAt': new Date() },
  });

  if (contentChanged) {
    await Promise.all([
      UserStory.updateMany(
        { projectId, epicId: epic._id },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Parent epic ${epic.code} was edited — review or regenerate child stories.`,
          },
        }
      ),
      AcceptanceCriteria.updateMany(
        { projectId, epicId: epic._id },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Parent epic ${epic.code} was edited — review or regenerate acceptance criteria.`,
          },
        }
      ),
      BacklogItem.updateMany(
        { projectId, epicId: epic._id },
        {
          $set: {
            needsReview: true,
            needsReviewReason: `Parent epic ${epic.code} was edited — review affected backlog items.`,
          },
        }
      ),
    ]);
  }

  return populateEpicQuery(Epic.findById(epic._id)).lean();
}

async function approveOrRejectEpics(projectId, epicIds, userId, action = 'approve') {
  const epics = await Epic.find({ _id: { $in: epicIds }, projectId });
  if (epics.length !== epicIds.length) {
    throw new AppError('One or more epics were not found in this project', 404, 'EPIC_NOT_FOUND');
  }

  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await Epic.updateMany(
    { _id: { $in: epicIds }, projectId },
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
    $set: { 'workflowMeta.epicsUpdatedAt': now },
  });

  return populateEpicQuery(
    Epic.find({ _id: { $in: epicIds }, projectId }).sort({ createdAt: 1 })
  ).lean();
}

async function deleteEpic(projectId, epicId) {
  const epic = await Epic.findOne({ _id: epicId, projectId });
  if (!epic) {
    throw new AppError('Epic not found in this project', 404, 'EPIC_NOT_FOUND');
  }

  const approvedChildStories = await UserStory.countDocuments({
    projectId,
    epicId: epic._id,
    approvalStatus: 'approved',
  });
  if (approvedChildStories > 0) {
    throw new AppError(
      'Cannot delete an epic that has approved user stories. Delete or reject its approved stories first.',
      409,
      'EPIC_DELETE_CONFLICT'
    );
  }

  await Promise.all([
    AcceptanceCriteria.deleteMany({ projectId, epicId: epic._id }),
    UserStory.deleteMany({ projectId, epicId: epic._id }),
    Epic.findByIdAndDelete(epic._id),
    Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.epicsUpdatedAt': new Date() },
    }),
  ]);

  return { deletedEpicId: epicId };
}

module.exports = {
  listProjectEpics,
  createManualEpic,
  updateEpic,
  approveOrRejectEpics,
  deleteEpic,
};
