import apiClient from './apiClient';

// Stage 1: Product Vision AI & Approval
export async function generateProductVision(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/vision/generate`, payload);
  return data.data;
}

export async function approveProductVision(projectId, action = 'approve') {
  const { data } = await apiClient.post(`/projects/${projectId}/vision/approve`, { action });
  return data.data;
}

// Stage 8: Manual Sprint Creation
export async function createManualSprint(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints`, payload);
  return data.data;
}

// Stage 10: Testing & Defect Tracking
export async function getTestingOverview(projectId, params = {}) {
  const { data } = await apiClient.get(`/projects/${projectId}/testing`, { params });
  return data.data;
}

export async function generateTestCases(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/test-cases/generate`, payload);
  return data.data;
}

export async function createTestCase(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/test-cases`, payload);
  return data.data;
}

export async function updateTestCase(projectId, testCaseId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/testing/test-cases/${testCaseId}`, payload);
  return data.data;
}

export async function executeTestCase(projectId, testCaseId, payload) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/testing/test-cases/${testCaseId}/execute`,
    payload
  );
  return data.data;
}

export async function deleteTestCase(projectId, testCaseId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/testing/test-cases/${testCaseId}`);
  return data.data;
}

export async function createBug(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/bugs`, payload);
  return data.data;
}

export async function updateBug(projectId, bugId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/testing/bugs/${bugId}`, payload);
  return data.data;
}

export async function deleteBug(projectId, bugId) {
  const { data } = await apiClient.delete(`/projects/${projectId}/testing/bugs/${bugId}`);
  return data.data;
}

// Stage 11: Sprint Review Report
export async function getSprintReviewReport(projectId, sprintId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints/${sprintId}/review`);
  return data.data;
}

export async function updateSprintReviewReport(projectId, sprintId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/sprints/${sprintId}/review`, payload);
  return data.data;
}

// Stage 12: Feedback -> Change Request escalation
export async function convertFeedbackToChangeRequest(projectId, feedbackId) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/analytics/feedback/${feedbackId}/convert-to-change`,
    {}
  );
  return data.data;
}

// Stage 13: Requirement Changes & AI Impact Analysis
export async function listChangeRequests(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/changes`);
  return data.data;
}

export async function createChangeRequest(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/changes`, payload);
  return data.data;
}

export async function analyzeChangeRequestImpact(projectId, changeId) {
  const { data } = await apiClient.post(`/projects/${projectId}/changes/${changeId}/analyze`, {});
  return data.data;
}

export async function decideChangeRequest(projectId, changeId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/changes/${changeId}/decide`, payload);
  return data.data;
}

// Stage 14: Next Sprint Preparation & Iteration Loop
export async function getNextSprintSummary(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/iterations/next-sprint-summary`);
  return data.data;
}

export async function generateNextSprintRecommendations(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/iterations/recommend`, {});
  return data.data;
}

export async function startNextSprintIteration(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/iterations/start-next-sprint`, payload);
  return data.data;
}

// Stage 9: Software Development Workspace & Kanban Project Reports
export async function getDevelopmentWorkspace(projectId, sprintId = null) {
  const { data } = await apiClient.get(`/projects/${projectId}/development`, {
    params: sprintId ? { sprintId } : undefined,
  });
  return data.data;
}

export async function startDevelopment(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/start`, payload);
  return data.data;
}

export async function resumeDevelopment(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/resume`, {});
  return data.data;
}

export async function getActiveSprint(projectId) {
  const { data } = await apiClient.get(`/projects/${projectId}/development/active-sprint`);
  return data.data;
}

export async function getDevelopmentProgress(projectId, sprintId = null) {
  const { data } = await apiClient.get(`/projects/${projectId}/development/progress`, {
    params: sprintId ? { sprintId } : undefined,
  });
  return data.data;
}

export async function completeProject(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/complete-project`, payload);
  return data.data;
}

export async function initializeDevelopmentWorkspace(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/initialize`, payload);
  return data.data;
}

export async function updateDevelopmentWorkspace(projectId, payload) {
  const { data } = await apiClient.patch(`/projects/${projectId}/development/workspace`, payload);
  return data.data;
}

export async function updateDevelopmentModule(projectId, moduleId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/development/modules/${moduleId}`,
    payload
  );
  return data.data;
}

export async function validateDevelopmentBuild(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/validate-build`, {});
  return data.data;
}

export async function completeDevelopmentStage(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/development/complete`, payload);
  return data.data;
}

export async function getKanbanProjectReport(projectId, sprintId) {
  const { data } = await apiClient.get(`/projects/${projectId}/sprints/${sprintId}/report`);
  return data.data;
}

export async function generateKanbanProjectReport(projectId, sprintId) {
  const { data } = await apiClient.post(`/projects/${projectId}/sprints/${sprintId}/report`, {});
  return data.data;
}

// Stage 10 Enhancements: Return failed task & Automated QA runner & QA exit completion
export async function returnFailedTaskToDev(projectId, payload) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/return-to-development`, payload);
  return data.data;
}

export async function runAutomatedQaSuite(projectId, payload = {}) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/run-automated`, payload);
  return data.data;
}

export async function completeQaStage(projectId) {
  const { data } = await apiClient.post(`/projects/${projectId}/testing/complete`, {});
  return data.data;
}

// Story-centric Priority Development Endpoints
export async function getDevelopmentStories(projectId, sprintId = null) {
  const { data } = await apiClient.get(`/projects/${projectId}/development/stories`, {
    params: sprintId ? { sprintId } : undefined,
  });
  return data.data;
}

export async function getStoryDevelopmentDetails(projectId, storyId) {
  const { data } = await apiClient.get(`/projects/${projectId}/development/stories/${storyId}`);
  return data.data;
}

export async function startStoryDevelopment(projectId, storyId, payload = {}) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/development/stories/${storyId}/start`,
    payload
  );
  return data.data;
}

export async function updateStoryDevelopmentStatus(projectId, storyId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/development/stories/${storyId}/status`,
    payload
  );
  return data.data;
}

export async function assignStoryDeveloper(projectId, storyId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/development/stories/${storyId}/assign`,
    payload
  );
  return data.data;
}

export async function updateStoryChecklist(projectId, storyId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/development/stories/${storyId}/checklist`,
    payload
  );
  return data.data;
}

export async function addStoryNote(projectId, storyId, payload) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/development/stories/${storyId}/notes`,
    payload
  );
  return data.data;
}

export async function updateStoryProgress(projectId, storyId, payload) {
  const { data } = await apiClient.patch(
    `/projects/${projectId}/development/stories/${storyId}/progress`,
    payload
  );
  return data.data;
}

export async function verifyStoryQa(projectId, storyId, payload) {
  const { data } = await apiClient.post(
    `/projects/${projectId}/development/stories/${storyId}/qa`,
    payload
  );
  return data.data;
}
