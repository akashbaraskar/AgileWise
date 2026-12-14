import apiClient from './apiClient';

export async function getWorkflowProgress(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/workflow/progress`);
  return data.data.progress;
}

export async function getProjectTraceability(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/workflow/traceability`);
  return data.data.traceability;
}

// AI Project Plan
export async function getProjectPlan(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/plan`);
  return data.data;
}

export async function generateProjectPlan(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/plan/generate`, payload);
  return data.data;
}

export async function regenerateProjectPlanSection(projectId, payload) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/plan/regenerate-section`,
    payload
  );
  return data.data;
}

export async function updateProjectPlanSection(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/plan/section`, payload);
  return data.data;
}

export async function approveProjectPlan(projectId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/plan/approve`, { action });
  return data.data;
}

// AI Requirement Suggestions & Approval
export async function suggestRequirements(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/requirements/suggest`, payload);
  return data.data;
}

export async function regenerateRequirements(projectId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/requirements/regenerate`,
    payload
  );
  return data.data;
}

export async function approveRequirement(projectId, reqId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/requirements/${reqId}/approve`, {
    action,
  });
  return data.data.requirement;
}

export async function bulkApproveRequirements(projectId, requirementIds, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/requirements/approve-bulk`, {
    requirementIds,
    action,
  });
  return data.data.requirements;
}

// Epics
export async function listEpics(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/epics`, { params });
  return data.data;
}

export async function generateEpics(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/epics/generate`, payload);
  return data.data;
}

export async function regenerateEpics(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/epics/regenerate`, payload);
  return data.data;
}

export async function createEpic(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/epics`, payload);
  return data.data.epic;
}

export async function updateEpic(projectId, epicId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/epics/${epicId}`, payload);
  return data.data.epic;
}

export async function deleteEpic(projectId, epicId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/epics/${epicId}`);
  return data.data;
}

export async function approveEpic(projectId, epicId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/epics/${epicId}/approve`, {
    action,
  });
  return data.data.epic;
}

export async function bulkApproveEpics(projectId, epicIds, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/epics/approve-bulk`, {
    epicIds,
    action,
  });
  return data.data.epics;
}

// User Stories
export async function listStories(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/stories`, { params });
  return data.data;
}

export async function generateStories(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/stories/generate`, payload);
  return data.data;
}

export async function regenerateStories(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/stories/regenerate`, payload);
  return data.data;
}

export async function createStory(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/stories`, payload);
  return data.data.story;
}

export async function updateStory(projectId, storyId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/stories/${storyId}`, payload);
  return data.data.story;
}

export async function deleteStory(projectId, storyId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/stories/${storyId}`);
  return data.data;
}

export async function approveStory(projectId, storyId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/stories/${storyId}/approve`, {
    action,
  });
  return data.data.story;
}

export async function bulkApproveStories(projectId, storyIds, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/stories/approve-bulk`, {
    storyIds,
    action,
  });
  return data.data.stories;
}

// Acceptance Criteria
export async function listCriteria(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/acceptance-criteria`, { params });
  return data.data;
}

export async function listCriteriaByStory(projectId, storyId) {
  const { data } = await apiClient.get(
    `/projects/${projectId}/acceptance-criteria/stories/${storyId}`
  );
  return data.data;
}

export async function generateCriteria(projectId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/acceptance-criteria/generate`,
    payload
  );
  return data.data;
}

export async function regenerateCriteria(projectId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/acceptance-criteria/regenerate`,
    payload
  );
  return data.data;
}

export async function createCriterion(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/acceptance-criteria`, payload);
  return data.data.criterion;
}

export async function updateCriterion(projectId, criteriaId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/acceptance-criteria/${criteriaId}`,
    payload
  );
  return data.data.criterion;
}

export async function deleteCriterion(projectId, criteriaId) {
  const { data } = await apiClient.delete(
    `/projects/${projectId}/acceptance-criteria/${criteriaId}`
  );
  return data.data;
}

export async function approveCriterion(projectId, criteriaId, action = 'approve') {
  const { data } = await apiClient.post(
    `/projects/${projectId}/acceptance-criteria/${criteriaId}/approve`,
    { action }
  );
  return data.data.criterion;
}

export async function bulkApproveCriteria(projectId, criteriaIds, action = 'approve') {
  const { data } = await apiClient.post(
    `/projects/${projectId}/acceptance-criteria/approve-bulk`,
    { criteriaIds, action }
  );
  return data.data.criteria;
}
