import apiClient from './apiClient';

export async function listProjects() {
  const { data } = await apiClient.get('/projects');
  return data.data.projects;
}

export async function createProject(payload) {
  const { data } = await apiClient.post('/projects', payload);
  return data.data.project;
}

export async function createProjectWithAiPlan(payload) {
  const { data } = await apiClient.post('/projects/generate-plan', payload);
  return data.data;
}

export async function createProjectWithVision(payload) {
  const { data } = await apiClient.post('/projects/with-vision', payload);
  return data.data.project;
}

export async function updateProjectVision(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/vision`, payload);
  return data.data.project;
}

export async function getProjectDetails(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}`);
  return data.data.project;
}

export async function updateProject(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}`, payload);
  return data.data.project;
}

export async function deleteProject(projectId) {
  const { data } = await apiClient.delete(`/projects/${projectId}`);
  return data.data;
}

export async function listProjectMembers(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/members`);
  return data.data.members;
}

export async function addProjectMember(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/members`, payload);
  return data.data.member;
}

export async function updateProjectMemberRole(projectId, memberId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/members/${memberId}`,
    payload
  );
  return data.data.member;
}

export async function removeProjectMember(projectId, memberId) {
  const { data } = await apiClient.delete(
    `/projects/${projectId}/members/${memberId}`
  );
  return data.data;
}
