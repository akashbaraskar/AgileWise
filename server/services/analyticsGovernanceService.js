const AppError = require('../utils/AppError');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { Requirement } = require('../models/Requirement');
const { UserStory } = require('../models/UserStory');
const { Sprint } = require('../models/Sprint');
const { Task } = require('../models/Task');
const { TaskBlocker } = require('../models/TaskBlocker');
const { TaskActivity } = require('../models/TaskActivity');
const { ProjectAnalysis } = require('../models/ProjectAnalysis');
const { ProjectRisk } = require('../models/ProjectRisk');
const { StakeholderFeedback } = require('../models/StakeholderFeedback');
const { ChangeRequest } = require('../models/ChangeRequest');
const { ProjectReport } = require('../models/ProjectReport');
const { SprintReview } = require('../models/SprintReview');
const analyticsService = require('./analyticsService');
const { generateProjectAnalysisWithAi } = require('./ai/projectAnalysisAiService');
const { generateRiskRecommendationsWithAi } = require('./ai/riskRecommendationAiService');
const { analyzeStakeholderFeedbackWithAi } = require('./ai/feedbackAnalysisAiService');

function escapeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const head = headers.map(escapeCsvCell).join(',');
  const lines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(','));
  return [head, ...lines].join('\n');
}

async function runProjectAnalysis(project, actorMember) {
  const analytics = await analyticsService.getProjectDashboardAnalytics(project, actorMember, {});
  const tasks = await Task.find({ projectId: project._id, approvalStatus: 'approved' }).lean();
  const now = new Date();
  const blockedTaskCodes = tasks
    .filter((t) => t.isBlocked || t.executionStatus === 'blocked')
    .map((t) => t.code);
  const overdueTaskCodes = tasks
    .filter((t) => t.dueDate && new Date(t.dueDate) < now && t.executionStatus !== 'done')
    .map((t) => t.code);

  return generateProjectAnalysisWithAi({
    project,
    userId: actorMember.userId._id || actorMember.userId,
    summary: analytics.summary,
    progress: analytics.progress,
    health: analytics.health,
    velocity: analytics.velocity,
    coverage: analytics.requirementCoverage,
    forecast: analytics.forecast,
    roleWorkloads: analytics.teamWorkload.roleEffortDistribution || [],
    blockedTaskCodes,
    overdueTaskCodes,
  });
}

async function listProjectAnalyses(projectId) {
  const analyses = await ProjectAnalysis.find({ projectId })
    .populate('generatedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  return { analyses };
}

async function decideProjectRecommendation(projectId, analysisId, recId, actorId, { decision, reviewNote = '' }) {
  const analysis = await ProjectAnalysis.findOne({ _id: analysisId, projectId });
  if (!analysis) {
    throw new AppError('AI Project Analysis record not found', 404, 'ANALYSIS_NOT_FOUND');
  }
  const rec = analysis.recommendations.id(recId);
  if (!rec) {
    throw new AppError('Recommendation item not found', 404, 'RECOMMENDATION_NOT_FOUND');
  }

  rec.status = decision;
  rec.reviewedBy = actorId;
  rec.reviewedAt = new Date();
  rec.reviewNote = reviewNote;
  await analysis.save();

  const sampleTask = await Task.findOne({ projectId }).select('_id sprintId').lean();
  if (sampleTask && sampleTask.sprintId) {
    await TaskActivity.create({
      projectId,
      sprintId: sampleTask.sprintId,
      taskId: sampleTask._id,
      actorId,
      actionType: 'edited',
      summary: `${decision === 'approved' ? 'Approved' : 'Dismissed'} AI analytics recommendation: ${rec.title}`,
      reason: reviewNote,
    });
  }

  return { analysis: analysis.toJSON() };
}

async function listRisks(projectId) {
  const risks = await ProjectRisk.find({ projectId })
    .populate('ownerMemberId', 'name email')
    .populate('affectedSprintId', 'code name')
    .populate('affectedTaskId', 'code title')
    .sort({ createdAt: -1 })
    .lean();
  return { risks };
}

async function createRisk(project, actorId, body) {
  if (body.ownerMemberId) {
    const member = await ProjectMember.findOne({ projectId: project._id, userId: body.ownerMemberId }).lean();
    if (!member) throw new AppError('Risk owner must be a member of this project', 400, 'INVALID_OWNER');
  }
  if (body.affectedSprintId) {
    const sp = await Sprint.findOne({ _id: body.affectedSprintId, projectId: project._id }).lean();
    if (!sp) throw new AppError('Affected sprint not found in this project', 404, 'SPRINT_NOT_FOUND');
  }
  if (body.affectedTaskId) {
    const t = await Task.findOne({ _id: body.affectedTaskId, projectId: project._id }).lean();
    if (!t) throw new AppError('Affected task not found in this project', 404, 'TASK_NOT_FOUND');
  }

  const updatedProj = await Project.findByIdAndUpdate(
    project._id,
    { $inc: { 'counters.risk': 1 } },
    { new: true }
  );
  const seq = updatedProj?.counters?.risk || 1;

  const risk = await ProjectRisk.create({
    projectId: project._id,
    code: `${project.key}-RSK-${seq}`,
    ...body,
    sourceType: 'manual',
    isAiSuggestionPendingReview: false,
    createdBy: actorId,
  });

  const populated = await ProjectRisk.findById(risk._id)
    .populate('ownerMemberId', 'name email')
    .populate('affectedSprintId', 'code name')
    .populate('affectedTaskId', 'code title')
    .lean();
  return { risk: populated };
}

async function updateRisk(projectId, riskId, actorId, updates) {
  const risk = await ProjectRisk.findOne({ _id: riskId, projectId });
  if (!risk) {
    throw new AppError('Project risk not found', 404, 'RISK_NOT_FOUND');
  }

  if (updates.ownerMemberId) {
    const member = await ProjectMember.findOne({ projectId, userId: updates.ownerMemberId }).lean();
    if (!member) throw new AppError('Risk owner must be a member of this project', 400, 'INVALID_OWNER');
  }

  const fields = [
    'title',
    'description',
    'category',
    'severity',
    'likelihood',
    'potentialImpact',
    'affectedSprintId',
    'affectedTaskId',
    'recommendedMitigation',
    'ownerMemberId',
    'status',
  ];
  for (const f of fields) {
    if (updates[f] !== undefined) risk[f] = updates[f];
  }

  if (updates.acknowledgeAiSuggestion) {
    risk.isAiSuggestionPendingReview = false;
    risk.reviewedBy = actorId;
    risk.reviewedAt = new Date();
  }
  if (updates.status === 'resolved' && !risk.resolvedAt) {
    risk.resolvedAt = new Date();
  }
  risk.updatedBy = actorId;
  await risk.save();

  const populated = await ProjectRisk.findById(risk._id)
    .populate('ownerMemberId', 'name email')
    .populate('affectedSprintId', 'code name')
    .populate('affectedTaskId', 'code title')
    .lean();
  return { risk: populated };
}

async function deleteRisk(projectId, riskId) {
  const deleted = await ProjectRisk.findOneAndDelete({ _id: riskId, projectId });
  if (!deleted) throw new AppError('Project risk not found', 404, 'RISK_NOT_FOUND');
  return { deletedId: riskId };
}

async function generateAiRisks(project, actorMember) {
  const [analytics, sprints, tasks, existingRisks] = await Promise.all([
    analyticsService.getProjectDashboardAnalytics(project, actorMember, {}),
    Sprint.find({ projectId: project._id, executionStatus: { $ne: 'cancelled' } }).lean(),
    Task.find({ projectId: project._id, approvalStatus: 'approved' }).lean(),
    ProjectRisk.find({ projectId: project._id }).select('title').lean(),
  ]);

  return generateRiskRecommendationsWithAi({
    project,
    userId: actorMember.userId._id || actorMember.userId,
    summary: analytics.summary,
    health: analytics.health,
    sprints,
    tasks,
    existingRisks,
  });
}

async function listFeedback(projectId) {
  const feedback = await StakeholderFeedback.find({ projectId })
    .populate('authorId', 'name email')
    .populate('reviewedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();
  return { feedback };
}

async function createFeedback(
  project,
  actorMember,
  { targetType = 'project', targetId = null, category, priority = 'should', title, description }
) {
  let targetCode = project.key;
  if (targetType === 'requirement' && targetId) {
    const r = await Requirement.findOne({ _id: targetId, projectId: project._id }).select('code').lean();
    if (!r) throw new AppError('Linked requirement not found in project', 404, 'REQUIREMENT_NOT_FOUND');
    targetCode = r.code;
  } else if (targetType === 'user_story' && targetId) {
    const s = await UserStory.findOne({ _id: targetId, projectId: project._id }).select('code').lean();
    if (!s) throw new AppError('Linked user story not found in project', 404, 'STORY_NOT_FOUND');
    targetCode = s.code;
  } else if (targetType === 'sprint' && targetId) {
    const sp = await Sprint.findOne({ _id: targetId, projectId: project._id }).select('code').lean();
    if (!sp) throw new AppError('Linked sprint not found in project', 404, 'SPRINT_NOT_FOUND');
    targetCode = sp.code;
  }

  const updatedProj = await Project.findByIdAndUpdate(
    project._id,
    {
      $inc: { 'counters.feedback': 1 },
      $set: { 'workflowMeta.feedbackUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );
  const seq = updatedProj?.counters?.feedback || 1;

  const doc = await StakeholderFeedback.create({
    projectId: project._id,
    code: `${project.key}-FBK-${seq}`,
    authorId: actorMember.userId._id || actorMember.userId,
    authorRole: actorMember.role,
    targetType,
    targetId: targetId || null,
    targetCode,
    category,
    priority,
    title,
    description,
    status: 'submitted',
  });

  const populated = await StakeholderFeedback.findById(doc._id)
    .populate('authorId', 'name email')
    .lean();
  return { feedback: populated };
}

async function triageFeedback(projectId, feedbackId, actorId, { status, priority, triageNote, aiDecision }) {
  const item = await StakeholderFeedback.findOne({ _id: feedbackId, projectId });
  if (!item) {
    throw new AppError('Feedback entry not found', 404, 'FEEDBACK_NOT_FOUND');
  }

  if (status !== undefined) item.status = status;
  if (priority !== undefined) item.priority = priority;
  if (triageNote !== undefined) item.triageNote = triageNote;
  if (aiDecision && item.aiTriage) {
    item.aiTriage.decisionStatus = aiDecision;
  }
  item.reviewedBy = actorId;
  item.reviewedAt = new Date();
  await item.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.feedbackUpdatedAt': new Date() },
  });

  const populated = await StakeholderFeedback.findById(item._id)
    .populate('authorId', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();
  return { feedback: populated };
}

async function convertFeedbackToChangeRequest(project, feedbackId, actorId) {
  const item = await StakeholderFeedback.findOne({ _id: feedbackId, projectId: project._id });
  if (!item) {
    throw new AppError('Feedback entry not found', 404, 'FEEDBACK_NOT_FOUND');
  }
  if (item.convertedChangeRequestId) {
    const existing = await ChangeRequest.findById(item.convertedChangeRequestId).lean();
    if (existing) return { changeRequest: existing, feedback: item.toJSON() };
  }

  const updatedProj = await Project.findByIdAndUpdate(
    project._id,
    {
      $inc: { 'counters.changeRequest': 1 },
      $set: { 'workflowMeta.changesUpdatedAt': new Date(), 'workflowMeta.feedbackUpdatedAt': new Date() },
    },
    { returnDocument: 'after' }
  );
  const seq = updatedProj?.counters?.changeRequest || 1;
  const isModifyReq = item.targetType === 'requirement' && item.targetId;
  const targetReq = isModifyReq
    ? await Requirement.findOne({ _id: item.targetId, projectId: project._id }).lean()
    : null;

  const cr = await ChangeRequest.create({
    projectId: project._id,
    code: `${project.key}-CR-${seq}`,
    changeType: targetReq ? 'modify_requirement' : 'add_requirement',
    targetRequirementId: targetReq ? targetReq._id : null,
    feedbackId: item._id,
    title: item.title,
    description: item.description,
    reason: `Converted from Stakeholder Feedback ${item.code} (${item.category.replace('_', ' ')}).`,
    priority: item.priority || 'should',
    proposedTitle: item.title,
    proposedRawText: item.description,
    previousSnapshot: targetReq
      ? { title: targetReq.title, rawText: targetReq.rawText, version: targetReq.version || 1 }
      : null,
    status: 'pending_review',
    requestedBy: actorId,
  });

  item.convertedChangeRequestId = cr._id;
  if (item.status === 'submitted' || item.status === 'under_review') {
    item.status = 'accepted';
    item.reviewedBy = actorId;
    item.reviewedAt = new Date();
  }
  await item.save();

  return { changeRequest: cr.toJSON(), feedback: item.toJSON() };
}

async function analyzeFeedbackItem(project, feedbackId, userId) {
  const feedbackItem = await StakeholderFeedback.findOne({ _id: feedbackId, projectId: project._id }).lean();
  if (!feedbackItem) {
    throw new AppError('Feedback entry not found', 404, 'FEEDBACK_NOT_FOUND');
  }

  const [requirements, stories, existingFeedback] = await Promise.all([
    Requirement.find({ projectId: project._id, status: { $ne: 'rejected' } }).select('code title').lean(),
    UserStory.find({ projectId: project._id }).select('code title').lean(),
    StakeholderFeedback.find({ projectId: project._id, _id: { $ne: feedbackItem._id } })
      .select('code title')
      .lean(),
  ]);

  return analyzeStakeholderFeedbackWithAi({
    project,
    userId,
    feedbackItem,
    requirements,
    stories,
    existingFeedback,
  });
}

async function listReports(projectId) {
  const reports = await ProjectReport.find({ projectId })
    .populate('generatedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();
  return { reports };
}

async function generateReport(project, actorMember, body) {
  const analytics = await analyticsService.getProjectDashboardAnalytics(project, actorMember, {
    sprintId: body.sprintId || undefined,
    preset: body.preset || 'entire_project',
    startDate: body.startDate,
    endDate: body.endDate,
  });

  const [risks, blockers, reviews] = await Promise.all([
    ProjectRisk.find({ projectId: project._id }).lean(),
    TaskBlocker.find({ projectId: project._id, status: 'open' }).lean(),
    SprintReview.find({ projectId: project._id }).lean(),
  ]);

  const completedWork = analytics.filteredTasks
    .filter((t) => t.executionStatus === 'done')
    .slice(0, 25)
    .map((t) => `${t.code}: ${t.title} (${t.actualHours || t.estimatedHours}h)`);

  const pendingWork = analytics.filteredTasks
    .filter((t) => t.executionStatus !== 'done')
    .slice(0, 25)
    .map((t) => `${t.code}: ${t.title} [${t.executionStatus}]`);

  const risksAndBlockers = [
    ...risks
      .filter((r) => !['resolved', 'accepted'].includes(r.status))
      .map((r) => `[${r.severity.toUpperCase()}] ${r.code}: ${r.title} (${r.status})`),
    ...blockers.map((b) => `[BLOCKER:${b.severity.toUpperCase()}] ${b.title}`),
  ];

  const aiRecommendations = (analytics.latestAnalysis?.recommendations || []).map(
    (r) => `[${r.severity}] ${r.title}: ${r.suggestedAction}`
  );

  const reportTitles = {
    project_status: `${project.name} — Project Status Report`,
    sprint_performance: `${project.name} — Sprint Performance Report`,
    team_workload: `${project.name} — Team Workload Report`,
    requirement_coverage: `${project.name} — Requirement Coverage Report`,
    risk_assessment: `${project.name} — Risk Assessment Report`,
    sprint_review: `${project.name} — Sprint Review Summary Report`,
    ai_project_analysis: `${project.name} — AI Project Analysis & Forecast Report`,
  };

  let tabularRows = [];
  if (body.reportType === 'team_workload') {
    tabularRows = analytics.teamWorkload.members;
  } else if (body.reportType === 'sprint_performance') {
    tabularRows = analytics.velocity.series;
  } else if (body.reportType === 'risk_assessment') {
    tabularRows = risks.map((r) => ({
      code: r.code,
      title: r.title,
      category: r.category,
      severity: r.severity,
      status: r.status,
    }));
  } else if (body.reportType === 'sprint_review') {
    tabularRows = reviews.map((rv) => ({
      goalAssessment: rv.goalAssessment,
      summary: rv.summary,
      feedbackCount: (rv.developerFeedback || []).length,
    }));
  }

  const updatedProj = await Project.findByIdAndUpdate(
    project._id,
    { $inc: { 'counters.report': 1 } },
    { new: true }
  );
  const seq = updatedProj?.counters?.report || 1;

  const execSummary =
    analytics.latestAnalysis?.executiveSummary ||
    `Project health is ${analytics.summary.projectHealthLabel}. ${analytics.progress.tasks.completed}/${analytics.progress.tasks.total} tasks completed (${analytics.progress.tasks.percent}%), ${analytics.progress.storyPoints.completed}/${analytics.progress.storyPoints.total} story points finished (${analytics.progress.storyPoints.percent}%).`;

  const report = await ProjectReport.create({
    projectId: project._id,
    code: `${project.key}-RPT-${seq}`,
    reportType: body.reportType,
    title: body.title || reportTitles[body.reportType] || `${project.name} Report`,
    reportingPeriod: {
      preset: analytics.filters.preset,
      startDate: analytics.filters.startDate,
      endDate: analytics.filters.endDate,
      sprintId: analytics.filters.sprintId || null,
      label: analytics.filters.label,
    },
    executiveSummary: execSummary,
    metricsSnapshot: {
      summary: analytics.summary,
      progress: analytics.progress,
      health: analytics.health,
      forecast: analytics.forecast,
      requirementCoverage: analytics.requirementCoverage,
    },
    completedWork,
    pendingWork,
    risksAndBlockers,
    aiRecommendations,
    tabularRows,
    aiGenerationLogId: analytics.latestAnalysis?.aiGenerationLogId || null,
    generatedBy: actorMember.userId._id || actorMember.userId,
  });

  const populated = await ProjectReport.findById(report._id)
    .populate('generatedBy', 'name email')
    .lean();
  return { report: populated };
}

async function exportAnalyticsCsv(project, actorMember, { dataset = 'tasks', sprintId }) {
  const analytics = await analyticsService.getProjectDashboardAnalytics(project, actorMember, {
    sprintId,
  });

  if (dataset === 'workload') {
    const headers = ['name', 'role', 'assignedTasks', 'completedTasks', 'estimatedHours', 'actualHours', 'availableCapacityHours', 'utilizationPercent', 'workloadStatus'];
    return {
      filename: `${project.key.toLowerCase()}-workload.csv`,
      csv: toCsv(headers, analytics.teamWorkload.members),
    };
  }

  if (dataset === 'risks') {
    const risks = await ProjectRisk.find({ projectId: project._id }).lean();
    const headers = ['code', 'title', 'category', 'severity', 'likelihood', 'status', 'sourceType', 'recommendedMitigation'];
    return {
      filename: `${project.key.toLowerCase()}-risks.csv`,
      csv: toCsv(headers, risks),
    };
  }

  if (dataset === 'feedback') {
    const feedback = await StakeholderFeedback.find({ projectId: project._id }).lean();
    const headers = ['code', 'title', 'category', 'targetType', 'targetCode', 'status'];
    return {
      filename: `${project.key.toLowerCase()}-feedback.csv`,
      csv: toCsv(headers, feedback),
    };
  }

  if (dataset === 'stories') {
    const stories = await UserStory.find({ projectId: project._id }).lean();
    const headers = ['code', 'title', 'suggestedPriority', 'estimatedStoryPoints', 'approvalStatus', 'executionStatus'];
    return {
      filename: `${project.key.toLowerCase()}-stories.csv`,
      csv: toCsv(headers, stories),
    };
  }

  const rows = analytics.filteredTasks.map((t) => ({
    code: t.code,
    title: t.title,
    sprint: t.sprintId?.code || '',
    category: t.category,
    priority: t.priority,
    executionStatus: t.executionStatus,
    assignee: t.assigneeId?.name || 'Unassigned',
    estimatedHours: t.estimatedHours,
    actualHours: t.actualHours || 0,
    isBlocked: Boolean(t.isBlocked),
  }));
  const headers = ['code', 'title', 'sprint', 'category', 'priority', 'executionStatus', 'assignee', 'estimatedHours', 'actualHours', 'isBlocked'];
  return {
    filename: `${project.key.toLowerCase()}-tasks.csv`,
    csv: toCsv(headers, rows),
  };
}

module.exports = {
  runProjectAnalysis,
  listProjectAnalyses,
  decideProjectRecommendation,
  listRisks,
  createRisk,
  updateRisk,
  deleteRisk,
  generateAiRisks,
  listFeedback,
  createFeedback,
  triageFeedback,
  analyzeFeedbackItem,
  convertFeedbackToChangeRequest,
  listReports,
  generateReport,
  exportAnalyticsCsv,
};
