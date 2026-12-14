const Project = require('../models/Project');
const { Requirement } = require('../models/Requirement');
const { AiAnalysis } = require('../models/AiAnalysis');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');
const geminiService = require('./geminiService');
const { parseAndValidateGeminiJson } = require('../validators/aiValidator');

function populateRunQuery(query) {
  return query
    .populate('triggeredBy', 'name email')
    .populate('requirementId', 'code title status')
    .populate('approvalSummary.approvedBy', 'name email');
}

function populateRequirementQuery(query) {
  return query
    .populate('submittedBy', 'name email')
    .populate('reviewedBy', 'name email')
    .populate('updatedBy', 'name email')
    .populate('ambiguityFlags.resolvedBy', 'name email');
}

/**
 * Analyzes an existing Requirement or raw unstructured stakeholder input using Google Gemini.
 * Preserves original input in AiAnalysis and never auto-approves extracted requirements.
 */
async function analyzeRequirementOrInput(
  project,
  userId,
  { requirementId, title, rawText, sourceType }
) {
  let targetRequirement = null;
  let previousStatus = null;

  if (requirementId) {
    targetRequirement = await Requirement.findOne({
      _id: requirementId,
      projectId: project._id,
    });
    if (!targetRequirement) {
      throw new AppError('Requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
    }
    if (targetRequirement.status === 'analyzing') {
      throw new AppError(
        'An AI analysis is already in progress for this requirement',
        409,
        'ANALYSIS_IN_PROGRESS'
      );
    }

    previousStatus = targetRequirement.status;
    targetRequirement.status = 'analyzing';
    await targetRequirement.save();
  }

  const inputTitle = targetRequirement ? targetRequirement.title : title || '';
  const inputText = targetRequirement ? targetRequirement.rawText : rawText;
  const effectiveSource = targetRequirement
    ? targetRequirement.sourceType
    : sourceType || 'stakeholder_form';

  const run = await AiAnalysis.create({
    projectId: project._id,
    requirementId: targetRequirement ? targetRequirement._id : null,
    triggeredBy: userId,
    modelName: env.geminiModel || 'gemini-2.5-flash',
    inputTitle,
    inputText,
    sourceType: effectiveSource,
    status: 'pending',
  });

  const startedAt = Date.now();

  try {
    const geminiResult = await geminiService.analyzeRequirementText({
      projectName: project.name,
      title: inputTitle,
      rawText: inputText,
      sourceType: effectiveSource,
    });

    const validated = parseAndValidateGeminiJson(geminiResult.rawText);
    const latencyMs = Date.now() - startedAt;

    const extractedWithReview = validated.requirements.map((item, idx) => ({
      ...item,
      index: idx,
      reviewStatus: 'pending',
      approvedRequirementId: null,
    }));

    const parsedOutput = {
      summary: validated.summary,
      classification: validated.classification,
      suggestedPriority: validated.suggestedPriority,
      requirements: extractedWithReview,
      ambiguities: validated.ambiguities,
      missingInformation: validated.missingInformation,
      clarificationQuestions: validated.clarificationQuestions,
      completeness: validated.completeness,
    };

    run.status = 'completed';
    run.modelName = geminiResult.modelName || run.modelName;
    run.latencyMs = latencyMs;
    run.tokenUsage = geminiResult.tokenUsage;
    run.parsedOutput = parsedOutput;
    run.markModified('parsedOutput');
    await run.save();

    if (targetRequirement) {
      const hasHighSeverity = validated.ambiguities.some((a) => a.severity === 'high');
      targetRequirement.requirementType = validated.classification.primaryType;
      targetRequirement.nfrCategories = validated.classification.nfrCategories;
      targetRequirement.suggestedPriority = validated.suggestedPriority.moscow;
      targetRequirement.completenessScore = validated.completeness.score;
      targetRequirement.completenessExplanation = validated.completeness.explanation;
      targetRequirement.latestAnalysisId = run._id;
      targetRequirement.ambiguityFlags = validated.ambiguities.map((a) => ({
        issue: a.reason,
        severity: a.severity,
        affectedExcerpt: a.statement,
        clarificationQuestion: a.clarificationQuestion,
        resolved: false,
        resolutionNote: '',
      }));
      targetRequirement.status = hasHighSeverity ? 'clarification_needed' : 'analyzed';
      targetRequirement.updatedBy = userId;
      await targetRequirement.save();
    }

    const [populatedRun, populatedReq] = await Promise.all([
      populateRunQuery(AiAnalysis.findById(run._id)).lean(),
      targetRequirement
        ? populateRequirementQuery(Requirement.findById(targetRequirement._id)).lean()
        : Promise.resolve(null),
    ]);

    return {
      analysis: populatedRun,
      requirement: populatedReq,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    run.status = 'failed';
    run.latencyMs = latencyMs;
    run.errorMessage = String(err.message || 'AI analysis failed').slice(0, 1000);
    await run.save();

    if (targetRequirement && previousStatus) {
      targetRequirement.status = previousStatus;
      await targetRequirement.save();
    }

    throw err;
  }
}

/**
 * Lists AI analysis audit runs scoped strictly to the specified project.
 */
async function listAnalysisRuns(projectId, { page = 1, limit = 10, requirementId, status }) {
  const filter = { projectId };
  if (requirementId) filter.requirementId = requirementId;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [runs, total] = await Promise.all([
    populateRunQuery(
      AiAnalysis.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
    ).lean(),
    AiAnalysis.countDocuments(filter),
  ]);

  return {
    runs,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Fetches a single AI analysis run ensuring project isolation.
 */
async function getAnalysisRunById(projectId, runId) {
  const run = await populateRunQuery(
    AiAnalysis.findOne({ _id: runId, projectId })
  ).lean();

  if (!run) {
    throw new AppError('AI analysis run not found in this project', 404, 'ANALYSIS_NOT_FOUND');
  }

  return run;
}

/**
 * Human review and approval/rejection of extracted requirement proposals.
 * Only explicitly approved items create approved Requirement documents in MongoDB.
 */
async function reviewExtractedRequirements(projectId, runId, userId, items) {
  const run = await AiAnalysis.findOne({ _id: runId, projectId });
  if (!run) {
    throw new AppError('AI analysis run not found in this project', 404, 'ANALYSIS_NOT_FOUND');
  }

  if (run.status === 'failed' || run.status === 'pending' || !run.parsedOutput?.requirements) {
    throw new AppError(
      'Cannot review extracted requirements for an incomplete or failed analysis run',
      400,
      'INVALID_ANALYSIS_STATE'
    );
  }

  const extracted = run.parsedOutput.requirements;
  const createdRequirements = [];

  for (const decision of items) {
    const target = extracted[decision.index];
    if (!target) {
      throw new AppError(
        `Extracted requirement at index ${decision.index} does not exist`,
        400,
        'INVALID_REVIEW_INDEX'
      );
    }
    if (target.reviewStatus === 'approved') {
      throw new AppError(
        `Extracted requirement "${target.title}" has already been approved`,
        409,
        'ALREADY_APPROVED'
      );
    }

    if (decision.action === 'reject') {
      target.reviewStatus = 'rejected';
      continue;
    }

    const updatedProject = await Project.findByIdAndUpdate(
      projectId,
      { $inc: { 'counters.requirement': 1 } },
      { returnDocument: 'after' }
    );

    if (!updatedProject) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const code = `${updatedProject.key}-REQ-${updatedProject.counters.requirement}`;
    const finalType = decision.type || target.type;
    const finalPriority = decision.priority || target.priority;
    const finalTitle = decision.title || target.title;
    const finalDescription = decision.description || target.description;

    const created = await Requirement.create({
      projectId,
      code,
      title: finalTitle,
      rawText: finalDescription,
      sourceType: run.sourceType || 'stakeholder_form',
      requirementType: finalType,
      nfrCategories:
        finalType === 'non_functional' && target.nfrCategory ? [target.nfrCategory] : [],
      suggestedPriority: finalPriority,
      status: 'approved',
      latestAnalysisId: run._id,
      parentRequirementId: run.requirementId || null,
      submittedBy: run.triggeredBy,
      reviewedBy: userId,
      updatedBy: userId,
    });

    target.title = finalTitle;
    target.description = finalDescription;
    target.type = finalType;
    target.priority = finalPriority;
    target.reviewStatus = 'approved';
    target.approvedRequirementId = created._id;

    run.approvalSummary.createdRequirementIds.push(created._id);
    createdRequirements.push(created.toJSON());
  }

  const approvedCount = extracted.filter((r) => r.reviewStatus === 'approved').length;
  const pendingCount = extracted.filter((r) => r.reviewStatus === 'pending').length;

  if (approvedCount > 0) {
    run.approvalSummary.approvedAt = new Date();
    run.approvalSummary.approvedBy = userId;
    run.status = pendingCount === 0 ? 'approved' : 'partially_approved';
  }

  run.markModified('parsedOutput');
  await run.save();

  const populatedRun = await populateRunQuery(AiAnalysis.findById(run._id)).lean();

  return {
    analysis: populatedRun,
    createdRequirements,
  };
}

/**
 * Records a clarification answer and resolves an ambiguity flag on a Requirement.
 */
async function resolveAmbiguityFlag(projectId, reqId, flagId, userId, resolutionNote) {
  const requirement = await Requirement.findOne({ _id: reqId, projectId });
  if (!requirement) {
    throw new AppError('Requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
  }

  const flag = requirement.ambiguityFlags.id(flagId);
  if (!flag) {
    throw new AppError('Ambiguity flag not found on this requirement', 404, 'AMBIGUITY_NOT_FOUND');
  }

  flag.resolved = true;
  flag.resolutionNote = resolutionNote;
  flag.resolvedBy = userId;
  flag.resolvedAt = new Date();

  const unresolvedHighCount = requirement.ambiguityFlags.filter(
    (item) => item.severity === 'high' && !item.resolved
  ).length;

  if (unresolvedHighCount === 0 && requirement.status === 'clarification_needed') {
    requirement.status = 'analyzed';
  }

  requirement.updatedBy = userId;
  await requirement.save();

  const populated = await populateRequirementQuery(
    Requirement.findById(requirement._id)
  ).lean();

  return {
    requirement: populated,
    unresolvedHighSeverityCount: unresolvedHighCount,
  };
}

module.exports = {
  analyzeRequirementOrInput,
  listAnalysisRuns,
  getAnalysisRunById,
  reviewExtractedRequirements,
  resolveAmbiguityFlag,
};
