import api from './apiClient';

export async function getKanbanBoard(projectId, sprintId) {
  const response = await api.get(`/projects/${projectId}/sprints/${sprintId}/board`);
  return response.data.data;
}

export async function moveTaskOnBoard(projectId, taskId, payload) {
  const response = await api.patch(`/projects/${projectId}/tasks/${taskId}/move`, payload);
  return response.data.data;
}

export async function getTaskDetails(projectId, taskId) {
  const response = await api.get(`/projects/${projectId}/tasks/${taskId}/details`);
  return response.data.data;
}

export async function updateTaskExecution(projectId, taskId, payload) {
  const response = await api.patch(`/projects/${projectId}/tasks/${taskId}/execution`, payload);
  return response.data.data;
}

export async function logTaskEffort(projectId, taskId, payload) {
  const response = await api.post(`/projects/${projectId}/tasks/${taskId}/effort`, payload);
  return response.data.data;
}

export async function addTaskComment(projectId, taskId, payload) {
  const response = await api.post(`/projects/${projectId}/tasks/${taskId}/comments`, payload);
  return response.data.data;
}

export async function reportTaskBlocker(projectId, taskId, payload) {
  const response = await api.post(`/projects/${projectId}/tasks/${taskId}/blockers`, payload);
  return response.data.data;
}

export async function resolveTaskBlocker(projectId, taskId, blockerId, payload) {
  const response = await api.post(
    `/projects/${projectId}/tasks/${taskId}/blockers/${blockerId}/resolve`,
    payload
  );
  return response.data.data;
}

export async function verifyAcceptanceCriterion(projectId, criteriaId, payload) {
  const response = await api.post(`/projects/${projectId}/acceptance-criteria/${criteriaId}/verify`, payload);
  return response.data.data;
}

export async function analyzeSprintProgress(projectId, sprintId) {
  const response = await api.post(`/projects/${projectId}/sprints/${sprintId}/analyze-progress`);
  return response.data.data;
}

export async function generateTaskReallocations(projectId, sprintId) {
  const response = await api.post(`/projects/${projectId}/sprints/${sprintId}/reallocate`);
  return response.data.data;
}

export async function decideTaskReallocation(
  projectId,
  sprintId,
  recommendationId,
  itemId,
  payload
) {
  const response = await api.post(
    `/projects/${projectId}/sprints/${sprintId}/reallocate/${recommendationId}/items/${itemId}/decide`,
    payload
  );
  return response.data.data;
}

export async function completeSprint(projectId, sprintId, payload) {
  const response = await api.post(`/projects/${projectId}/sprints/${sprintId}/complete`, payload);
  return response.data.data;
}

export async function generateSprintReview(projectId, sprintId) {
  const response = await api.post(`/projects/${projectId}/sprints/${sprintId}/review`);
  return response.data.data;
}

export async function submitSprintReviewFeedback(projectId, sprintId, payload) {
  const response = await api.post(
    `/projects/${projectId}/sprints/${sprintId}/review/feedback`,
    payload
  );
  return response.data.data;
}

export async function getTaskDevelopmentGuide(projectId, taskId) {
  const response = await api.get(`/projects/${projectId}/tasks/${taskId}/development-guide`);
  return response.data.data;
}

export async function generateTaskDevelopmentGuide(projectId, taskId) {
  const response = await api.post(`/projects/${projectId}/tasks/${taskId}/development-guide`, {});
  return response.data.data;
}

export async function generateTaskImplementationPrompt(projectId, taskId) {
  const response = await api.post(`/projects/${projectId}/tasks/${taskId}/implementation-prompt`, {});
  return response.data.data;
}

// Unified Project Story Kanban Board
export async function getStoryKanbanBoard(projectId, sprintId = null) {
  const response = await api.get(`/projects/${projectId}/kanban/board`, {
    params: sprintId ? { sprintId } : undefined,
  });
  return response.data.data;
}

export async function getStoryKanbanDetails(projectId, storyId) {
  const response = await api.get(`/projects/${projectId}/kanban/stories/${storyId}`);
  return response.data.data;
}

export async function moveStoryOnKanbanBoard(projectId, storyId, payload) {
  const response = await api.patch(`/projects/${projectId}/kanban/stories/${storyId}/move`, payload);
  return response.data.data;
}
