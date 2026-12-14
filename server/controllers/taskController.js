const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const taskService = require('../services/taskService');

const listTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasks(req.project._id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tasks fetched successfully',
    data: { tasks },
    meta: { total: tasks.length },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createManualTask(req.project._id, req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(
    req.project._id,
    req.params.taskId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task updated successfully',
    data: { task },
  });
});

const updateTaskEstimate = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(
    req.project._id,
    req.params.taskId,
    req.user._id,
    { estimatedHours: req.body.estimatedHours }
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task effort estimate updated successfully',
    data: { task },
  });
});

const assignTask = asyncHandler(async (req, res) => {
  const task = await taskService.assignTask(
    req.project._id,
    req.params.taskId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task assignment updated successfully',
    data: { task },
  });
});

const approveTask = asyncHandler(async (req, res) => {
  const task = await taskService.approveOrRejectTask(
    req.project._id,
    req.params.taskId,
    req.user._id,
    req.body?.action || 'approve'
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Task ${req.body?.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { task },
  });
});

const bulkApproveTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.bulkApproveTasks(
    req.project._id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Tasks ${req.body.action === 'reject' ? 'rejected' : 'approved'} successfully`,
    data: { tasks },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const data = await taskService.deleteTask(req.project._id, req.params.taskId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task deleted successfully',
    data,
  });
});

module.exports = {
  listTasks,
  createTask,
  updateTask,
  updateTaskEstimate,
  assignTask,
  approveTask,
  bulkApproveTasks,
  deleteTask,
};
