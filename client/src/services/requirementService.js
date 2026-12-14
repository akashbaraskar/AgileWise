import apiClient from './apiClient';

export async function listRequirements(projectId, params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '' && value !== 'all')
  );
  const { data } = await apiClient.get(`/projects/${projectId}/requirements`, {
    params: cleanParams,
  });
  return {
    requirements: data.data.requirements,
    meta: data.meta,
  };
}

export async function createRequirement(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/requirements`, payload);
  return data.data.requirement;
}

export async function getRequirementById(projectId, reqId) {
  const { data } = await apiClient.get(`/projects/${projectId}/requirements/${reqId}`);
  return data.data.requirement;
}

export async function updateRequirement(projectId, reqId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/requirements/${reqId}`, payload);
  return data.data.requirement;
}

export async function deleteRequirement(projectId, reqId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/requirements/${reqId}`);
  return data.data;
}
