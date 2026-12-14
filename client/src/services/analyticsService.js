import api from './apiClient';

export async function getDashboardOverview(projectId, params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const response = await api.get(`/projects/${projectId}/analytics/overview`, { params: cleanParams });
  return response.data.data;
}

export async function captureSnapshot(projectId, sprintId = null) {
  const response = await api.post(`/projects/${projectId}/analytics/snapshots`, { sprintId });
  return response.data.data;
}

export async function analyzeProject(projectId) {
  const response = await api.post(`/projects/${projectId}/analytics/analyze`);
  return response.data.data;
}

export async function decideRecommendation(projectId, analysisId, recId, payload) {
  const response = await api.post(
    `/projects/${projectId}/analytics/analyses/${analysisId}/recommendations/${recId}/decide`,
    payload
  );
  return response.data.data;
}

export async function listRisks(projectId) {
  const response = await api.get(`/projects/${projectId}/analytics/risks`);
  return response.data.data;
}

export async function createRisk(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/analytics/risks`, payload);
  return response.data.data;
}

export async function updateRisk(projectId, riskId, payload) {
  const response = await api.patch(`/projects/${projectId}/analytics/risks/${riskId}`, payload);
  return response.data.data;
}

export async function deleteRisk(projectId, riskId) {
  const response = await api.delete(`/projects/${projectId}/analytics/risks/${riskId}`);
  return response.data.data;
}

export async function generateAiRisks(projectId) {
  const response = await api.post(`/projects/${projectId}/analytics/risks/generate`);
  return response.data.data;
}

export async function listFeedback(projectId) {
  const response = await api.get(`/projects/${projectId}/analytics/feedback`);
  return response.data.data;
}

export async function createFeedback(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/analytics/feedback`, payload);
  return response.data.data;
}

export async function triageFeedback(projectId, feedbackId, payload) {
  const response = await api.patch(`/projects/${projectId}/analytics/feedback/${feedbackId}`, payload);
  return response.data.data;
}

export async function analyzeFeedback(projectId, feedbackId) {
  const response = await api.post(`/projects/${projectId}/analytics/feedback/${feedbackId}/analyze`);
  return response.data.data;
}

export async function listReports(projectId) {
  const response = await api.get(`/projects/${projectId}/analytics/reports`);
  return response.data.data;
}

export async function generateReport(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/analytics/reports`, payload);
  return response.data.data;
}

export async function exportAnalyticsCsv(projectId, params = {}) {
  const response = await api.get(`/projects/${projectId}/analytics/export`, {
    params,
    responseType: 'blob',
  });
  return response.data;
}
