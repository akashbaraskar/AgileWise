const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const productBacklogService = require('../services/productBacklogService');
const backlogGenerationService = require('../services/ai/backlogGenerationService');
const backlogAnalysisService = require('../services/ai/backlogAnalysisService');

const listBacklog = asyncHandler(async (req, res) => {
  const result = await productBacklogService.listProjectBacklog(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog fetched successfully',
    data: result,
    meta: { total: result.items.length },
  });
});

const getBacklogSummary = asyncHandler(async (req, res) => {
  const result = await productBacklogService.getBacklogSummary(req.project._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog summary fetched successfully',
    data: result,
  });
});

const getWorkflowStatus = asyncHandler(async (req, res) => {
  const result = await productBacklogService.getBacklogWorkflowStatus(req.project);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog workflow status fetched successfully',
    data: result,
  });
});

const getBacklogItem = asyncHandler(async (req, res) => {
  const item = await productBacklogService.getBacklogItemById(
    req.project._id,
    req.params.itemId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog item fetched successfully',
    data: { item },
  });
});

const generateBacklog = asyncHandler(async (req, res) => {
  const result = await backlogGenerationService.generateProductBacklog(
    req.project,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog generated successfully',
    data: result,
  });
});

const regenerateBacklog = asyncHandler(async (req, res) => {
  const result = await backlogGenerationService.generateProductBacklog(
    req.project,
    req.user._id,
    {
      storyIds: req.body?.storyIds || [],
      mode: req.body?.mode || 'preserve_approved_and_edited',
      confirmOverwriteEdited: Boolean(req.body?.confirmOverwriteEdited),
    }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog recommendations regenerated successfully',
    data: result,
  });
});

const regenerateBacklogItem = asyncHandler(async (req, res) => {
  const result = await backlogGenerationService.regenerateSingleBacklogItem(
    req.project,
    req.params.itemId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog item AI recommendation regenerated successfully',
    data: result,
  });
});

const analyzeBacklog = asyncHandler(async (req, res) => {
  const result = await backlogAnalysisService.analyzeProductBacklog(
    req.project,
    req.user._id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog analyzed successfully',
    data: result,
  });
});

const updateBacklogItem = asyncHandler(async (req, res) => {
  const item = await productBacklogService.updateBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog item updated successfully',
    data: { item },
  });
});

const updateBacklogPriority = asyncHandler(async (req, res) => {
  const item = await productBacklogService.updateBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog priority updated successfully',
    data: { item },
  });
});

const updateBacklogEstimate = asyncHandler(async (req, res) => {
  const item = await productBacklogService.updateBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Story point estimate updated successfully',
    data: { item },
  });
});

const updateBacklogDependencies = asyncHandler(async (req, res) => {
  const item = await productBacklogService.updateBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    { dependencies: req.body.dependencies }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog dependencies updated successfully',
    data: { item },
  });
});

const reorderBacklog = asyncHandler(async (req, res) => {
  const items = await productBacklogService.reorderBacklogItems(
    req.project._id,
    req.user._id,
    req.body.orderedItemIds
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog reordered successfully',
    data: { items },
  });
});

const approveBacklogItem = asyncHandler(async (req, res) => {
  const item = await productBacklogService.approveOrRejectBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Backlog item ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { item },
  });
});

const rejectBacklogItem = asyncHandler(async (req, res) => {
  const item = await productBacklogService.approveOrRejectBacklogItem(
    req.project._id,
    req.params.itemId,
    req.user._id,
    'reject'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog item rejected successfully',
    data: { item },
  });
});

const bulkApproveBacklog = asyncHandler(async (req, res) => {
  const items = await productBacklogService.bulkApproveBacklogItems(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Backlog items ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { items },
  });
});

const reviewMvpScope = asyncHandler(async (req, res) => {
  const productBacklog = await productBacklogService.reviewMvpScope(
    req.project._id,
    req.user._id,
    req.body?.reviewed ?? true
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'MVP scope review status updated successfully',
    data: { productBacklog },
  });
});

const completeBacklogPhase = asyncHandler(async (req, res) => {
  const result = await productBacklogService.completeBacklogPhase(req.project, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Product backlog approved and prepared for Sprint Planning',
    data: result,
  });
});

const updateRecommendationStatus = asyncHandler(async (req, res) => {
  const analysis = await productBacklogService.updateAnalysisRecommendationStatus(
    req.project._id,
    req.params.recId,
    req.body.status
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Backlog analysis recommendation status updated',
    data: { analysis },
  });
});

module.exports = {
  listBacklog,
  getBacklogSummary,
  getWorkflowStatus,
  getBacklogItem,
  generateBacklog,
  regenerateBacklog,
  regenerateBacklogItem,
  analyzeBacklog,
  updateBacklogItem,
  updateBacklogPriority,
  updateBacklogEstimate,
  updateBacklogDependencies,
  reorderBacklog,
  approveBacklogItem,
  rejectBacklogItem,
  bulkApproveBacklog,
  reviewMvpScope,
  completeBacklogPhase,
  updateRecommendationStatus,
};
