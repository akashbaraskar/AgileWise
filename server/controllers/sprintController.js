const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const sprintService = require('../services/sprintService');
const sprintPlanGenerationService = require('../services/ai/sprintPlanGenerationService');
const taskDecompositionService = require('../services/ai/taskDecompositionService');
const taskAllocationService = require('../services/ai/taskAllocationService');
const sprintAnalysisService = require('../services/ai/sprintAnalysisService');

const getProjectSprints = asyncHandler(async (req, res) => {
  const data = await sprintService.getProjectSprintOverview(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint plan overview fetched successfully',
    data,
  });
});

const getSprint = asyncHandler(async (req, res) => {
  const data = await sprintService.getSprintById(req.project._id, req.params.sprintId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint details fetched successfully',
    data,
  });
});

const generateSprintPlan = asyncHandler(async (req, res) => {
  const data = await sprintPlanGenerationService.generateSprintPlan(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'AI Sprint Plan generated successfully',
    data,
  });
});

const regenerateSprintPlan = asyncHandler(async (req, res) => {
  const data = await sprintPlanGenerationService.generateSprintPlan(
    req.project,
    req.user._id,
    {
      sprintIds: req.body?.sprintIds || [],
      mode: req.body?.mode || 'preserve_approved_and_edited',
      confirmOverwrite: Boolean(req.body?.confirmOverwrite),
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint plan regenerated successfully',
    data,
  });
});

const updateSprintPlanConfig = asyncHandler(async (req, res) => {
  const sprintPlan = await sprintService.updateSprintPlanConfig(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint plan configuration updated successfully',
    data: { sprintPlan },
  });
});

const updateSprint = asyncHandler(async (req, res) => {
  const sprint = await sprintService.updateSprint(
    req.project._id,
    req.params.sprintId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint updated successfully',
    data: { sprint },
  });
});

const moveStory = asyncHandler(async (req, res) => {
  const data = await sprintService.moveStoryBetweenSprints(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User story moved successfully',
    data,
  });
});

const generateTasks = asyncHandler(async (req, res) => {
  const data = await taskDecompositionService.generateSprintTasks(
    req.project,
    req.user._id,
    {
      ...req.body,
      sprintId: req.params.sprintId || req.body?.sprintId || null,
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint tasks decomposed successfully',
    data,
  });
});

const generateAllocations = asyncHandler(async (req, res) => {
  const data = await taskAllocationService.generateTaskAllocations(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task allocations generated successfully',
    data,
  });
});

const getTeamCapacity = asyncHandler(async (req, res) => {
  const teamCapacity = await sprintService.getTeamCapacity(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team capacity fetched successfully',
    data: { teamCapacity },
  });
});

const updateTeamCapacity = asyncHandler(async (req, res) => {
  const teamCapacity = await sprintService.updateTeamCapacity(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team capacity assumptions updated successfully',
    data: { teamCapacity },
  });
});

const getWorkload = asyncHandler(async (req, res) => {
  const workload = await sprintService.getWorkload(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Workload summary calculated successfully',
    data: { workload },
  });
});

const analyzeSprintPlan = asyncHandler(async (req, res) => {
  const data = await sprintAnalysisService.analyzeSprintPlan(req.project, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint plan analyzed successfully',
    data,
  });
});

const updateAnalysisIssueStatus = asyncHandler(async (req, res) => {
  const analysis = await sprintService.updateAnalysisIssueStatus(
    req.project._id,
    req.params.issueId,
    req.body.status
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint analysis issue status updated',
    data: { analysis },
  });
});

const approveSprint = asyncHandler(async (req, res) => {
  const sprint = await sprintService.approveOrRejectSprint(
    req.project._id,
    req.params.sprintId,
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Sprint ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { sprint },
  });
});

const approveCompleteSprintPlan = asyncHandler(async (req, res) => {
  const sprintPlan = await sprintService.approveCompleteSprintPlan(
    req.project._id,
    req.user._id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Complete sprint plan approved successfully',
    data: { sprintPlan },
  });
});

const createSprint = asyncHandler(async (req, res) => {
  const sprint = await sprintService.createManualSprint(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Sprint created successfully',
    data: { sprint },
  });
});

const startSprint = asyncHandler(async (req, res) => {
  const data = await sprintService.startApprovedSprint(
    req.project._id,
    req.params.sprintId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sprint started and prepared for Kanban Board',
    data,
  });
});

module.exports = {
  getProjectSprints,
  getSprint,
  createSprint,
  generateSprintPlan,
  regenerateSprintPlan,
  updateSprintPlanConfig,
  updateSprint,
  moveStory,
  generateTasks,
  generateAllocations,
  getTeamCapacity,
  updateTeamCapacity,
  getWorkload,
  analyzeSprintPlan,
  updateAnalysisIssueStatus,
  approveSprint,
  approveCompleteSprintPlan,
  startSprint,
};
