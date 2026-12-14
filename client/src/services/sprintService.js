import apiClient from './apiClient';

export async function getSprintOverview(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints`);
  return data.data;
}

export async function getSprintDetails(projectId, sprintId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints/${sprintId}`);
  return data.data;
}

export async function generateSprintPlan(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/generate-plan`, payload);
  return data.data;
}

export async function regenerateSprintPlan(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/regenerate-plan`, payload);
  return data.data;
}

export async function updateSprintPlanConfig(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/sprints/plan-config`, payload);
  return data.data.sprintPlan;
}

export async function updateSprint(projectId, sprintId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/sprints/${sprintId}`, payload);
  return data.data.sprint;
}

export async function moveStoryBetweenSprints(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/move-story`, payload);
  return data.data;
}

export async function generateTasks(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/generate-tasks`, payload);
  return data.data;
}

export async function generateTasksForSprint(projectId, sprintId) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/sprints/${sprintId}/generate-tasks`
  );
  return data.data;
}

export async function generateAllocations(projectId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/sprints/generate-allocations`,
    payload
  );
  return data.data;
}

export async function getTeamCapacity(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints/capacity`);
  return data.data.teamCapacity;
}

export async function updateTeamCapacity(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/sprints/capacity`, payload);
  return data.data.teamCapacity;
}

export async function getWorkload(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints/workload`);
  return data.data.workload;
}

export async function analyzeSprintPlan(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/analyze`);
  return data.data;
}

export async function updateAnalysisIssueStatus(projectId, issueId, status) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/sprints/analysis/issues/${issueId}`,
    { status }
  );
  return data.data.analysis;
}

export async function approveSprint(projectId, sprintId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/${sprintId}/approve`, {
    action,
  });
  return data.data.sprint;
}

export async function approveCompleteSprintPlan(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/approve-plan`);
  return data.data.sprintPlan;
}

export async function startSprint(projectId, sprintId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/sprints/${sprintId}/start`,
    payload
  );
  return data.data;
}

// Tasks
export async function listTasks(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/tasks`, { params });
  return data.data.tasks;
}

export async function createManualTask(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/tasks`, payload);
  return data.data.task;
}

export async function updateTask(projectId, taskId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/tasks/${taskId}`, payload);
  return data.data.task;
}

export async function updateTaskEstimate(projectId, taskId, estimatedHours) {
  const { data } = await apiClient.patch(`/projects/${projectId}/tasks/${taskId}/estimate`, {
    estimatedHours,
  });
  return data.data.task;
}

export async function assignTask(projectId, taskId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/tasks/${taskId}/assign`, payload);
  return data.data.task;
}

export async function approveTask(projectId, taskId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/tasks/${taskId}/approve`, {
    action,
  });
  return data.data.task;
}

export async function bulkApproveTasks(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/tasks/approve-bulk`, payload);
  return data.data.tasks;
}

export async function deleteTask(projectId, taskId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/tasks/${taskId}`);
  return data.data;
}
