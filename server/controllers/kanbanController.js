const kanbanService = require('../services/kanbanService');
const storyWorkflowService = require('../services/storyWorkflowService');
const developmentGuidanceService = require('../services/ai/developmentGuidanceService');

async function getKanbanBoard(req, res, next) {
  try {
    const data = await kanbanService.getSprintKanbanBoard(
      req.project._id,
      req.params.sprintId
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function moveTask(req, res, next) {
  try {
    const data = await kanbanService.moveTaskOnBoard(
      req.project._id,
      req.params.taskId,
      req.projectMember,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Task position and execution status updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getTaskDetails(req, res, next) {
  try {
    const data = await kanbanService.getTaskDetails(req.project._id, req.params.taskId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function updateTaskExecution(req, res, next) {
  try {
    const data = await kanbanService.updateTaskExecution(
      req.project._id,
      req.params.taskId,
      req.projectMember,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Task execution details updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function logEffort(req, res, next) {
  try {
    const data = await kanbanService.logTaskEffort(
      req.project._id,
      req.params.taskId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Working hours logged on task.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const data = await kanbanService.addTaskComment(
      req.project._id,
      req.params.taskId,
      req.projectMember,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Comment added to task.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function reportBlocker(req, res, next) {
  try {
    const data = await kanbanService.reportTaskBlocker(
      req.project._id,
      req.params.taskId,
      req.user._id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Blocker reported and task flagged.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function resolveBlocker(req, res, next) {
  try {
    const data = await kanbanService.resolveTaskBlocker(
      req.project._id,
      req.params.taskId,
      req.params.blockerId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Blocker resolved.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyCriteria(req, res, next) {
  try {
    const data = await kanbanService.verifyAcceptanceCriteria(
      req.project._id,
      req.params.criteriaId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Acceptance criteria verification updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function analyzeProgress(req, res, next) {
  try {
    const data = await kanbanService.runSprintProgressAnalysis(
      req.project,
      req.params.sprintId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'AI Sprint Progress Analysis completed.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function generateReallocation(req, res, next) {
  try {
    const data = await kanbanService.generateTaskReallocationPlan(
      req.project,
      req.params.sprintId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'AI Task Reallocation Recommendations generated for review.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function decideReallocation(req, res, next) {
  try {
    const data = await kanbanService.decideTaskReallocation(
      req.project._id,
      req.params.sprintId,
      req.params.recommendationId,
      req.params.itemId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Reallocation recommendation ${req.body.decision}.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function completeSprint(req, res, next) {
  try {
    const data = await kanbanService.completeSprint(
      req.project,
      req.params.sprintId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Sprint completed and snapshot saved.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getSprintReview(req, res, next) {
  try {
    const data = await kanbanService.getSprintReviewReport(req.project._id, req.params.sprintId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function updateSprintReview(req, res, next) {
  try {
    const data = await kanbanService.updateSprintReviewReport(
      req.project._id,
      req.params.sprintId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Sprint review updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function generateSprintReview(req, res, next) {
  try {
    const data = await kanbanService.generateSprintReviewReport(
      req.project,
      req.params.sprintId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'AI Sprint Review & Retrospective Report generated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function submitReviewFeedback(req, res, next) {
  try {
    const data = await kanbanService.addSprintReviewFeedback(
      req.project._id,
      req.params.sprintId,
      req.projectMember,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Retrospective feedback added.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getKanbanProjectReport(req, res, next) {
  try {
    const data = await kanbanService.buildKanbanProjectReportPayload(
      req.project._id,
      req.params.sprintId
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function generateKanbanProjectReport(req, res, next) {
  try {
    const data = await kanbanService.generateAndSaveKanbanReport(
      req.project._id,
      req.params.sprintId,
      req.user._id
    );
    return res.status(201).json({
      success: true,
      message: 'Kanban Project Report generated and saved cleanly.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getTaskDevelopmentGuide(req, res, next) {
  try {
    const data = await developmentGuidanceService.getTaskDevelopmentGuide(
      req.project._id,
      req.params.taskId
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function generateTaskDevelopmentGuide(req, res, next) {
  try {
    const data = await developmentGuidanceService.generateTaskDevelopmentGuide(
      req.project,
      req.params.taskId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'Task-specific AI development guide generated and saved.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function generateTaskImplementationPrompt(req, res, next) {
  try {
    const data = await developmentGuidanceService.generateTaskImplementationPrompt(
      req.project,
      req.params.taskId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'Task-specific coding agent implementation prompt generated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getStoryKanbanBoard(req, res, next) {
  try {
    const data = await storyWorkflowService.getProjectStoryKanbanBoard(req.project._id, {
      sprintId: req.query?.sprintId || null,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getStoryKanbanDetails(req, res, next) {
  try {
    const data = await storyWorkflowService.getStoryDevelopmentDetails(
      req.project._id,
      req.params.storyId
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function moveStoryOnKanbanBoard(req, res, next) {
  try {
    const data = await storyWorkflowService.moveStoryOnKanbanBoard(
      req.project._id,
      req.params.storyId,
      req.projectMember,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'User story status synchronized across Kanban and Development.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getKanbanBoard,
  moveTask,
  getTaskDetails,
  updateTaskExecution,
  logEffort,
  addComment,
  reportBlocker,
  resolveBlocker,
  verifyCriteria,
  analyzeProgress,
  generateReallocation,
  decideReallocation,
  completeSprint,
  getSprintReview,
  updateSprintReview,
  generateSprintReview,
  submitReviewFeedback,
  getKanbanProjectReport,
  generateKanbanProjectReport,
  getTaskDevelopmentGuide,
  generateTaskDevelopmentGuide,
  generateTaskImplementationPrompt,
  getStoryKanbanBoard,
  getStoryKanbanDetails,
  moveStoryOnKanbanBoard,
};
