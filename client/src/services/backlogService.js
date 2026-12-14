import apiClient from './apiClient';

export async function getBacklog(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/backlog`, { params });
  return data.data;
}

export async function getBacklogSummary(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/backlog/summary`);
  return data.data;
}

export async function getBacklogWorkflowStatus(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/backlog/workflow-status`);
  return data.data;
}

export async function getBacklogItem(projectId, itemId) {
  const { data } = await apiClient.get(`/projects/${projectId}/backlog/${itemId}`);
  return data.data.item;
}

export async function generateBacklog(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/generate`, payload);
  return data.data;
}

export async function regenerateBacklog(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/regenerate`, payload);
  return data.data;
}

export async function regenerateBacklogItem(projectId, itemId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/backlog/${itemId}/regenerate`,
    payload
  );
  return data.data;
}

export async function analyzeBacklog(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/analyze`);
  return data.data;
}

export async function updateBacklogItem(projectId, itemId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/backlog/${itemId}`, payload);
  return data.data.item;
}

export async function updateBacklogPriority(projectId, itemId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/backlog/${itemId}/priority`,
    payload
  );
  return data.data.item;
}

export async function updateBacklogEstimate(projectId, itemId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/backlog/${itemId}/estimate`,
    payload
  );
  return data.data.item;
}

export async function updateBacklogDependencies(projectId, itemId, dependencies) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/backlog/${itemId}/dependencies`,
    { dependencies }
  );
  return data.data.item;
}

export async function reorderBacklog(projectId, orderedItemIds) {
  const { data } = await apiClient.patch(`/projects/${projectId}/backlog/reorder`, {
    orderedItemIds,
  });
  return data.data.items;
}

export async function approveBacklogItem(projectId, itemId) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/${itemId}/approve`, {
    action: 'approve',
  });
  return data.data.item;
}

export async function rejectBacklogItem(projectId, itemId) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/${itemId}/reject`);
  return data.data.item;
}

export async function bulkApproveBacklog(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/approve-bulk`, payload);
  return data.data.items;
}

export async function reviewMvpScope(projectId, reviewed = true) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/mvp-review`, {
    reviewed,
  });
  return data.data.productBacklog;
}

export async function completeBacklogPhase(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/backlog/complete`);
  return data.data;
}

export async function updateAnalysisRecommendationStatus(projectId, recId, status) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/backlog/analysis/recommendations/${recId}`,
    { status }
  );
  return data.data.analysis;
}
