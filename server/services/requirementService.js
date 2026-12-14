const Project = require('../models/Project');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/permissions');

const DELETABLE_STATUSES = new Set(['submitted', 'rejected']);
const REVIEW_STATUSES = new Set([
  'analyzed',
  'clarification_needed',
  'approved',
  'rejected',
  'implemented',
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function populateRequirementQuery(query) {
  return query
    .populate('submittedBy', 'name email')
    .populate('reviewedBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('updatedBy', 'name email');
}

/**
 * Creates a new requirement and assigns a sequential project code (KEY-REQ-N).
 */
async function createRequirement(
  projectId,
  userId,
  {
    title,
    rawText,
    sourceType,
    category = '',
    stakeholderInfo = '',
    additionalNotes = '',
    businessValue = '',
    rationale = '',
    relatedObjective = '',
    requirementType = 'unclassified',
    suggestedPriority = 'unset',
  }
) {
  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      $inc: { 'counters.requirement': 1 },
      $set: { 'workflowMeta.requirementsUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );

  if (!updatedProject) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const code = `${updatedProject.key}-REQ-${updatedProject.counters.requirement}`;

  const requirement = await Requirement.create({
    projectId,
    code,
    title,
    rawText,
    sourceType,
    category,
    stakeholderInfo,
    additionalNotes,
    businessValue,
    rationale,
    relatedObjective,
    requirementType,
    suggestedPriority,
    generationStatus: 'manual',
    approvalStatus: 'pending_review',
    status: 'submitted',
    submittedBy: userId,
    updatedBy: userId,
  });

  // If epics already exist in the project, mark them for review because a new requirement was added
  await Epic.updateMany(
    { projectId },
    {
      $set: {
        needsReview: true,
        needsReviewReason: `New requirement ${code} was added — review or regenerate epics to include it.`,
      },
    }
  );

  return populateRequirementQuery(Requirement.findById(requirement._id)).lean();
}

/**
 * Lists paginated requirements scoped strictly to the specified projectId.
 */
async function listRequirements(
  projectId,
  {
    page = 1,
    limit = 10,
    search,
    status,
    approvalStatus,
    requirementType,
    suggestedPriority,
    sourceType,
    category,
  }
) {
  const filter = { projectId };

  if (status) filter.status = status;
  if (approvalStatus) filter.approvalStatus = approvalStatus;
  if (requirementType) filter.requirementType = requirementType;
  if (suggestedPriority) filter.suggestedPriority = suggestedPriority;
  if (sourceType) filter.sourceType = sourceType;
  if (category) filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: regex },
      { rawText: regex },
      { code: regex },
      { category: regex },
      { stakeholderInfo: regex },
    ];
  }

  const skip = (page - 1) * limit;

  const [requirements, total] = await Promise.all([
    populateRequirementQuery(
      Requirement.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
    ).lean(),
    Requirement.countDocuments(filter),
  ]);

  return {
    requirements,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Fetches a single requirement ensuring it belongs to the specified projectId.
 */
async function getRequirementById(projectId, reqId) {
  const requirement = await populateRequirementQuery(
    Requirement.findOne({ _id: reqId, projectId })
  ).lean();

  if (!requirement) {
    throw new AppError('Requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
  }

  return requirement;
}

/**
 * Updates requirement fields or lifecycle status according to RBAC and ownership rules.
 */
async function updateRequirement(projectId, reqId, user, membership, permissions, updates) {
  const requirement = await Requirement.findOne({ _id: reqId, projectId });
  if (!requirement) {
    throw new AppError('Requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
  }

  const hasFullUpdate = permissions.includes('requirement:update');

  if (!hasFullUpdate) {
    const isAuthor = requirement.submittedBy.toString() === user._id.toString();
    const isStakeholderOwnDraft =
      membership.role === ROLES.STAKEHOLDER &&
      isAuthor &&
      requirement.status === 'submitted';

    const triesRestrictedFields =
      updates.status !== undefined ||
      updates.requirementType !== undefined ||
      updates.nfrCategories !== undefined ||
      updates.suggestedPriority !== undefined;

    if (!isStakeholderOwnDraft || triesRestrictedFields) {
      throw new AppError(
        'You do not have permission to perform this update on the requirement',
        403,
        'FORBIDDEN'
      );
    }
  }

  if (updates.status === 'analyzing') {
    throw new AppError(
      'Status "analyzing" is managed exclusively by AI analysis runs',
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const contentChanged =
    (updates.title !== undefined && updates.title !== requirement.title) ||
    (updates.rawText !== undefined && updates.rawText !== requirement.rawText) ||
    (updates.category !== undefined && updates.category !== requirement.category) ||
    (updates.additionalNotes !== undefined && updates.additionalNotes !== requirement.additionalNotes);

  if (updates.title !== undefined) requirement.title = updates.title;
  if (updates.rawText !== undefined) requirement.rawText = updates.rawText;
  if (updates.sourceType !== undefined) requirement.sourceType = updates.sourceType;
  if (updates.category !== undefined) requirement.category = updates.category;
  if (updates.stakeholderInfo !== undefined) requirement.stakeholderInfo = updates.stakeholderInfo;
  if (updates.additionalNotes !== undefined) requirement.additionalNotes = updates.additionalNotes;
  if (updates.businessValue !== undefined) requirement.businessValue = updates.businessValue;
  if (updates.rationale !== undefined) requirement.rationale = updates.rationale;
  if (updates.relatedObjective !== undefined) requirement.relatedObjective = updates.relatedObjective;
  if (updates.requirementType !== undefined) requirement.requirementType = updates.requirementType;
  if (updates.nfrCategories !== undefined) requirement.nfrCategories = updates.nfrCategories;
  if (updates.suggestedPriority !== undefined) {
    requirement.suggestedPriority = updates.suggestedPriority;
  }
  if (updates.status !== undefined) {
    requirement.status = updates.status;
    if (REVIEW_STATUSES.has(updates.status)) {
      requirement.reviewedBy = user._id;
    }
    if (updates.status === 'approved') {
      requirement.approvalStatus = 'approved';
      requirement.approvedBy = user._id;
      requirement.approvedAt = new Date();
    } else if (updates.status === 'rejected') {
      requirement.approvalStatus = 'rejected';
      requirement.approvedBy = null;
      requirement.approvedAt = null;
    }
  }

  if (contentChanged && requirement.generationStatus === 'generated') {
    requirement.generationStatus = 'edited';
  }
  requirement.needsReview = false;
  requirement.needsReviewReason = '';
  requirement.updatedBy = user._id;
  await requirement.save();

  if (contentChanged) {
    await Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.requirementsUpdatedAt': new Date() },
    });
    const reason = `Requirement ${requirement.code} was updated — review or regenerate linked downstream artifacts.`;
    await Promise.all([
      Epic.updateMany(
        { projectId, relatedRequirementIds: requirement._id },
        { $set: { needsReview: true, needsReviewReason: reason } }
      ),
      UserStory.updateMany(
        { projectId, relatedRequirementIds: requirement._id },
        { $set: { needsReview: true, needsReviewReason: reason } }
      ),
      AcceptanceCriteria.updateMany(
        { projectId, relatedRequirementIds: requirement._id },
        { $set: { needsReview: true, needsReviewReason: reason } }
      ),
      BacklogItem.updateMany(
        { projectId, relatedRequirementIds: requirement._id },
        { $set: { needsReview: true, needsReviewReason: reason } }
      ),
    ]);
  }

  return populateRequirementQuery(Requirement.findById(requirement._id)).lean();
}

/**
 * Approves or rejects one or more requirements in a project.
 */
async function approveOrRejectRequirements(projectId, requirementIds, userId, action = 'approve') {
  const docs = await Requirement.find({ _id: { $in: requirementIds }, projectId });
  if (docs.length !== requirementIds.length) {
    throw new AppError(
      'One or more requirements were not found in this project',
      404,
      'REQUIREMENT_NOT_FOUND'
    );
  }

  const nextApproval = action === 'reject' ? 'rejected' : 'approved';
  const nextStatus = action === 'reject' ? 'rejected' : 'approved';
  const now = new Date();

  await Requirement.updateMany(
    { _id: { $in: requirementIds }, projectId },
    {
      $set: {
        approvalStatus: nextApproval,
        status: nextStatus,
        approvedBy: nextApproval === 'approved' ? userId : null,
        approvedAt: nextApproval === 'approved' ? now : null,
        reviewedBy: userId,
        needsReview: false,
        needsReviewReason: '',
        updatedBy: userId,
      },
    }
  );

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.requirementsUpdatedAt': now },
  });

  return populateRequirementQuery(
    Requirement.find({ _id: { $in: requirementIds }, projectId }).sort({ createdAt: 1 })
  ).lean();
}

/**
 * Deletes an unapproved requirement.
 * Blocks deletion of approved or implemented requirements to protect traceability.
 */
async function deleteRequirement(projectId, reqId) {
  const requirement = await Requirement.findOne({ _id: reqId, projectId });
  if (!requirement) {
    throw new AppError('Requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
  }

  const isUnapprovedAiSuggestion =
    requirement.generationStatus !== 'manual' &&
    requirement.approvalStatus !== 'approved' &&
    requirement.status !== 'approved' &&
    requirement.status !== 'implemented';

  if (!DELETABLE_STATUSES.has(requirement.status) && !isUnapprovedAiSuggestion) {
    throw new AppError(
      `Cannot delete requirement in "${requirement.status}" status. Only submitted, rejected, or unapproved AI-suggested requirements can be deleted.`,
      409,
      'REQUIREMENT_DELETE_CONFLICT'
    );
  }

  const linkedApprovedEpic = await Epic.exists({
    projectId,
    relatedRequirementIds: requirement._id,
    approvalStatus: 'approved',
  });
  if (linkedApprovedEpic) {
    throw new AppError(
      'Cannot delete a requirement linked to an approved epic. Remove or unapprove the linked epic first.',
      409,
      'REQUIREMENT_LINKED_TO_EPIC'
    );
  }

  await Requirement.findByIdAndDelete(requirement._id);
  await Promise.all([
    Project.findByIdAndUpdate(projectId, {
      $set: { 'workflowMeta.requirementsUpdatedAt': new Date() },
    }),
    Epic.updateMany(
      { projectId, relatedRequirementIds: requirement._id },
      {
        $pull: { relatedRequirementIds: requirement._id },
        $set: {
          needsReview: true,
          needsReviewReason: `Linked requirement ${requirement.code} was deleted.`,
        },
      }
    ),
  ]);

  return { deletedRequirementId: reqId };
}

module.exports = {
  createRequirement,
  listRequirements,
  getRequirementById,
  updateRequirement,
  approveOrRejectRequirements,
  deleteRequirement,
};
