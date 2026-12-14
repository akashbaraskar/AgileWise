const analyticsService = require('../services/analyticsService');
const governanceService = require('../services/analyticsGovernanceService');

async function getDashboardOverview(req, res, next) {
  try {
    const data = await analyticsService.getProjectDashboardAnalytics(
      req.project,
      req.projectMember,
      req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function captureSnapshot(req, res, next) {
  try {
    const snapshot = await analyticsService.captureAnalyticsSnapshot(req.project, {
      sprintId: req.body?.sprintId || req.query?.sprintId || null,
    });
    return res.status(200).json({
      success: true,
      message: 'Analytics snapshot recorded for today.',
      data: { snapshot },
    });
  } catch (err) {
    return next(err);
  }
}

async function analyzeProject(req, res, next) {
  try {
    const data = await governanceService.runProjectAnalysis(req.project, req.projectMember);
    return res.status(200).json({
      success: true,
      message: 'AI Project Analysis & Delivery Forecast generated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAnalysisHistory(req, res, next) {
  try {
    const data = await governanceService.listProjectAnalyses(req.project._id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function decideRecommendation(req, res, next) {
  try {
    const data = await governanceService.decideProjectRecommendation(
      req.project._id,
      req.params.analysisId,
      req.params.recId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Recommendation ${req.body.decision}.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function listRisks(req, res, next) {
  try {
    const data = await governanceService.listRisks(req.project._id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function createRisk(req, res, next) {
  try {
    const data = await governanceService.createRisk(req.project, req.user._id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Project risk created.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateRisk(req, res, next) {
  try {
    const data = await governanceService.updateRisk(
      req.project._id,
      req.params.riskId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Project risk updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteRisk(req, res, next) {
  try {
    const data = await governanceService.deleteRisk(req.project._id, req.params.riskId);
    return res.status(200).json({
      success: true,
      message: 'Project risk deleted.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function generateAiRisks(req, res, next) {
  try {
    const data = await governanceService.generateAiRisks(req.project, req.projectMember);
    return res.status(200).json({
      success: true,
      message: 'AI risk recommendations generated for review.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function listFeedback(req, res, next) {
  try {
    const data = await governanceService.listFeedback(req.project._id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function createFeedback(req, res, next) {
  try {
    const data = await governanceService.createFeedback(
      req.project,
      req.projectMember,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Stakeholder feedback submitted.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function triageFeedback(req, res, next) {
  try {
    const data = await governanceService.triageFeedback(
      req.project._id,
      req.params.feedbackId,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Stakeholder feedback updated.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function analyzeFeedback(req, res, next) {
  try {
    const data = await governanceService.analyzeFeedbackItem(
      req.project,
      req.params.feedbackId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      message: 'AI feedback analysis completed.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function convertFeedbackToChange(req, res, next) {
  try {
    const data = await governanceService.convertFeedbackToChangeRequest(
      req.project,
      req.params.feedbackId,
      req.user._id
    );
    return res.status(201).json({
      success: true,
      message: 'Feedback converted into a requirement change request.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function listReports(req, res, next) {
  try {
    const data = await governanceService.listReports(req.project._id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function generateReport(req, res, next) {
  try {
    const data = await governanceService.generateReport(
      req.project,
      req.projectMember,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: 'Project report generated and archived.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function exportCsv(req, res, next) {
  try {
    const { filename, csv } = await governanceService.exportAnalyticsCsv(
      req.project,
      req.projectMember,
      req.query
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardOverview,
  captureSnapshot,
  analyzeProject,
  getAnalysisHistory,
  decideRecommendation,
  listRisks,
  createRisk,
  updateRisk,
  deleteRisk,
  generateAiRisks,
  listFeedback,
  createFeedback,
  triageFeedback,
  analyzeFeedback,
  convertFeedbackToChange,
  listReports,
  generateReport,
  exportCsv,
};
