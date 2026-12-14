const Project = require('../models/Project');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { ChangeRequest } = require('../models/ChangeRequest');
const AppError = require('../utils/AppError');

function populateChangeQuery(q) {
  return q
    .populate('targetRequirementId', 'code title rawText version approvalStatus')
    .populate('appliedRequirementId', 'code title version')
    .populate('feedbackId', 'code title category')
    .populate('affectedEpicIds', 'code title approvalStatus needsReview')
    .populate('affectedStoryIds', 'code title approvalStatus needsReview')
    .populate('affectedCriteriaIds', 'code title approvalStatus needsReview')
    .populate('affectedBacklogIds', 'code title priority estimatedStoryPoints needsReview')
    .populate('requestedBy', 'name email')
    .populate('reviewedBy', 'name email');
}

async function listChangeRequests(projectId) {
  const [changeRequests, requirements] = await Promise.all([
    populateChangeQuery(ChangeRequest.find({ projectId }).sort({ createdAt: -1 })).lean(),
    Requirement.find({ projectId, status: { $ne: 'rejected' } })
      .select('code title rawText requirementType suggestedPriority approvalStatus version versionHistory updatedAt')
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const pendingCount = changeRequests.filter((c) => c.status === 'pending_review').length;
  const approvedCount = changeRequests.filter((c) => c.status === 'approved').length;
  const rejectedCount = changeRequests.filter((c) => c.status === 'rejected').length;

  return {
    changeRequests,
    requirements,
    summary: {
      total: changeRequests.length,
      pendingCount,
      approvedCount,
      rejectedCount,
    },
  };
}

async function createChangeRequest(projectId, userId, payload) {
  let targetReq = null;
  if (payload.changeType === 'modify_requirement' && payload.targetRequirementId) {
    targetReq = await Requirement.findOne({ _id: payload.targetRequirementId, projectId }).lean();
    if (!targetReq) {
      throw new AppError('Target requirement not found in project.', 404, 'REQUIREMENT_NOT_FOUND');
    }
  }

  // Deterministically pre-populate directly linked downstream artifacts
  let directEpicIds = [];
  let directStoryIds = [];
  let directCriteriaIds = [];
  let directBacklogIds = [];

  if (targetReq) {
    const [epics, stories, criteria, backlogItems] = await Promise.all([
      Epic.find({ projectId, relatedRequirementIds: targetReq._id }).select('_id code').lean(),
      UserStory.find({ projectId, relatedRequirementIds: targetReq._id }).select('_id code').lean(),
      AcceptanceCriteria.find({ projectId, relatedRequirementIds: targetReq._id }).select('_id code').lean(),
      BacklogItem.find({ projectId, relatedRequirementIds: targetReq._id }).select('_id code').lean(),
    ]);
    directEpicIds = epics.map((e) => e._id);
    directStoryIds = stories.map((s) => s._id);
    directCriteriaIds = criteria.map((c) => c._id);
    directBacklogIds = backlogItems.map((b) => b._id);
  }

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.changeRequest': 1 },
      $set: { 'workflowMeta.changesUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  const cr = await ChangeRequest.create({
    projectId,
    code: `${updatedProject.key}-CR-${updatedProject.counters.changeRequest}`,
    changeType: payload.changeType || 'modify_requirement',
    targetRequirementId: targetReq ? targetReq._id : null,
    feedbackId: payload.feedbackId || null,
    title: payload.title,
    description: payload.description,
    reason: payload.reason,
    priority: payload.priority || 'should',
    proposedRequirementType: payload.proposedRequirementType || targetReq?.requirementType || 'functional',
    proposedTitle: payload.proposedTitle || payload.title,
    proposedRawText: payload.proposedRawText || payload.description,
    previousSnapshot: targetReq
      ? {
          title: targetReq.title,
          rawText: targetReq.rawText,
          requirementType: targetReq.requirementType,
          suggestedPriority: targetReq.suggestedPriority,
          version: targetReq.version || 1,
        }
      : null,
    affectedEpicIds: directEpicIds,
    affectedStoryIds: directStoryIds,
    affectedCriteriaIds: directCriteriaIds,
    affectedBacklogIds: directBacklogIds,
    status: 'pending_review',
    requestedBy: userId,
  });

  return populateChangeQuery(ChangeRequest.findById(cr._id)).lean();
}

async function decideChangeRequest(projectId, changeId, userId, { action, decisionNote = '' }) {
  const cr = await ChangeRequest.findOne({ _id: changeId, projectId });
  if (!cr) throw new AppError('Change request not found in project.', 404, 'CHANGE_REQUEST_NOT_FOUND');

  if (cr.status !== 'pending_review') {
    throw new AppError(`Change request ${cr.code} has already been ${cr.status}.`, 409, 'CHANGE_ALREADY_DECIDED');
  }

  const now = new Date();
  cr.decisionNote = decisionNote;
  cr.reviewedBy = userId;
  cr.reviewedAt = now;

  if (action === 'reject') {
    cr.status = 'rejected';
    await cr.save();
    return populateChangeQuery(ChangeRequest.findById(cr._id)).lean();
  }

  cr.status = 'approved';

  if (cr.changeType === 'modify_requirement' && cr.targetRequirementId) {
    const req = await Requirement.findOne({ _id: cr.targetRequirementId, projectId });
    if (req) {
      // Preserve previous requirement version before applying change
      req.versionHistory = Array.isArray(req.versionHistory) ? req.versionHistory : [];
      req.versionHistory.push({
        version: req.version || 1,
        title: req.title,
        rawText: req.rawText,
        suggestedPriority: req.suggestedPriority,
        changedBy: userId,
        changeRequestCode: cr.code,
        archivedAt: now,
      });
      req.version = (req.version || 1) + 1;
      req.title = cr.proposedTitle || cr.title;
      req.rawText = cr.proposedRawText || cr.description;
      req.suggestedPriority = cr.priority || req.suggestedPriority;
      req.updatedBy = userId;
      await req.save();
      cr.appliedRequirementId = req._id;

      // Selective downstream flagging ONLY on affected artifacts without overwriting approved records
      const affectedEpicIds = Array.from(
        new Set([
          ...(cr.affectedEpicIds || []).map(String),
          ...(await Epic.find({ projectId, relatedRequirementIds: req._id }).distinct('_id')).map(String),
        ])
      );
      const affectedStoryIds = Array.from(
        new Set([
          ...(cr.affectedStoryIds || []).map(String),
          ...(await UserStory.find({ projectId, relatedRequirementIds: req._id }).distinct('_id')).map(String),
        ])
      );
      const affectedCriteriaIds = Array.from(
        new Set([
          ...(cr.affectedCriteriaIds || []).map(String),
          ...(await AcceptanceCriteria.find({ projectId, relatedRequirementIds: req._id }).distinct('_id')).map(String),
        ])
      );
      const affectedBacklogIds = Array.from(
        new Set([
          ...(cr.affectedBacklogIds || []).map(String),
          ...(await BacklogItem.find({ projectId, relatedRequirementIds: req._id }).distinct('_id')).map(String),
        ])
      );

      const reviewReason = `Requirement ${req.code} updated via approved Change Request ${cr.code} — review impact without discarding approved work.`;
      await Promise.all([
        affectedEpicIds.length > 0
          ? Epic.updateMany({ _id: { $in: affectedEpicIds }, projectId }, { $set: { needsReview: true, needsReviewReason: reviewReason } })
          : Promise.resolve(),
        affectedStoryIds.length > 0
          ? UserStory.updateMany({ _id: { $in: affectedStoryIds }, projectId }, { $set: { needsReview: true, needsReviewReason: reviewReason } })
          : Promise.resolve(),
        affectedCriteriaIds.length > 0
          ? AcceptanceCriteria.updateMany({ _id: { $in: affectedCriteriaIds }, projectId }, { $set: { needsReview: true, needsReviewReason: reviewReason } })
          : Promise.resolve(),
        affectedBacklogIds.length > 0
          ? BacklogItem.updateMany({ _id: { $in: affectedBacklogIds }, projectId }, { $set: { needsReview: true, needsReviewReason: reviewReason } })
          : Promise.resolve(),
      ]);

      cr.affectedEpicIds = affectedEpicIds;
      cr.affectedStoryIds = affectedStoryIds;
      cr.affectedCriteriaIds = affectedCriteriaIds;
      cr.affectedBacklogIds = affectedBacklogIds;
    }
  } else {
    const updatedProj = await Project.findByIdAndUpdate(
      projectId,
      { $inc: { 'counters.requirement': 1 } },
      { returnDocument: 'after' }
    );
    const createdReq = await Requirement.create({
      projectId,
      code: `${updatedProj.key}-REQ-${updatedProj.counters.requirement}`,
      title: cr.proposedTitle || cr.title,
      rawText: cr.proposedRawText || cr.description,
      requirementType: cr.proposedRequirementType || 'functional',
      suggestedPriority: cr.priority || 'should',
      rationale: cr.reason,
      generationStatus: 'manual',
      approvalStatus: 'approved',
      status: 'approved',
      approvedBy: userId,
      approvedAt: now,
      submittedBy: userId,
      updatedBy: userId,
      version: 1,
    });
    cr.appliedRequirementId = createdReq._id;
  }

  await cr.save();
  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.changesUpdatedAt': now, 'workflowMeta.requirementsUpdatedAt': now },
  });

  return populateChangeQuery(ChangeRequest.findById(cr._id)).lean();
}

module.exports = {
  listChangeRequests,
  createChangeRequest,
  decideChangeRequest,
};
