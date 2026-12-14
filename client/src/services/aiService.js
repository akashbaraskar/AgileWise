import apiClient from './apiClient';

export async function analyzeInput(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/ai/analyze`, payload);
  return data.data;
}

export async function analyzeRequirementById(projectId, reqId) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/ai/requirements/${reqId}/analyze`
  );
  return data.data;
}

export async function listProjectRuns(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/ai/runs`, { params });
  return {
    runs: data.data.runs,
    meta: data.meta,
  };
}

export async function listRequirementRuns(projectId, reqId) {
  const { data } = await apiClient.get(`/projects/${projectId}/ai/requirements/${reqId}/runs`);
  return data.data.runs;
}

export async function getRunById(projectId, runId) {
  const { data } = await apiClient.get(`/projects/${projectId}/ai/runs/${runId}`);
  return data.data.analysis;
}

export async function reviewExtractedRequirements(projectId, runId, items) {
  const { data } = await apiClient.post(`/projects/${projectId}/ai/runs/${runId}/review`, {
    items,
  });
  return data.data;
}

export async function resolveAmbiguityFlag(projectId, reqId, flagId, resolutionNote) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/ai/requirements/${reqId}/ambiguities/${flagId}/resolve`,
    { resolutionNote }
  );
  return data.data;
}
