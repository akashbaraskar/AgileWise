import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import PublicOnlyRoute from './components/PublicOnlyRoute';
import Spinner from './components/Spinner';
import { AuthProvider } from './context/AuthContext';
import { ProjectProvider } from './context/ProjectContext';
import { ThemeProvider } from './context/ThemeContext';
import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetailsPage = lazy(() => import('./pages/ProjectDetailsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const RequirementsPage = lazy(() => import('./pages/RequirementsPage'));
const RequirementDetailsPage = lazy(() => import('./pages/RequirementDetailsPage'));
const AiAnalysisPage = lazy(() => import('./pages/AiAnalysisPage'));
const ProjectCreateVisionPage = lazy(() => import('./pages/workflow/ProjectCreateVisionPage'));
const ProjectPlanReviewPage = lazy(() => import('./pages/workflow/ProjectPlanReviewPage'));
const ProjectVisionStagePage = lazy(() => import('./pages/workflow/ProjectVisionStagePage'));
const RequirementCollectionStagePage = lazy(() => import('./pages/workflow/RequirementCollectionStagePage'));
const EpicCreationStagePage = lazy(() => import('./pages/workflow/EpicCreationStagePage'));
const UserStoryGenerationStagePage = lazy(() => import('./pages/workflow/UserStoryGenerationStagePage'));
const AcceptanceCriteriaStagePage = lazy(() => import('./pages/workflow/AcceptanceCriteriaStagePage'));
const ProductBacklogStagePage = lazy(() => import('./pages/workflow/ProductBacklogStagePage'));
const SprintPlanningStagePage = lazy(() => import('./pages/workflow/SprintPlanningStagePage'));
const DevelopmentStagePage = lazy(() => import('./pages/workflow/DevelopmentStagePage'));
const KanbanBoardPage = lazy(() => import('./pages/workflow/KanbanBoardPage'));
const TestingStagePage = lazy(() => import('./pages/workflow/TestingStagePage'));
const SprintReviewStagePage = lazy(() => import('./pages/workflow/SprintReviewStagePage'));
const StakeholderFeedbackStagePage = lazy(() => import('./pages/workflow/StakeholderFeedbackStagePage'));
const RequirementChangesStagePage = lazy(() => import('./pages/workflow/RequirementChangesStagePage'));
const NextSprintStagePage = lazy(() => import('./pages/workflow/NextSprintStagePage'));
const InvalidStagePage = lazy(() => import('./pages/workflow/InvalidStagePage'));
const ProjectAnalyticsPage = lazy(() => import('./pages/workflow/ProjectAnalyticsPage'));
const WorkflowReviewPage = lazy(() => import('./pages/workflow/WorkflowReviewPage'));

function PageFallback() {
  return (
    <div className="tw-card flex min-h-[40vh] items-center justify-center">
      <Spinner size="lg" label="Loading module..." />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ProjectProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<PublicOnlyRoute />}>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/new" element={<ProjectCreateVisionPage />} />
                  <Route path="/projects/:projectId" element={<ProjectDetailsPage />} />

                  {/* Direct 14-Stage Agile Lifecycle Routes */}
                  <Route path="/projects/:projectId/vision" element={<ProjectVisionStagePage />} />
                  <Route path="/projects/:projectId/planning" element={<ProjectPlanReviewPage />} />
                  <Route path="/projects/:projectId/requirements" element={<RequirementCollectionStagePage />} />
                  <Route path="/projects/:projectId/epics" element={<EpicCreationStagePage />} />
                  <Route path="/projects/:projectId/user-stories" element={<UserStoryGenerationStagePage />} />
                  <Route path="/projects/:projectId/acceptance-criteria" element={<AcceptanceCriteriaStagePage />} />
                  <Route path="/projects/:projectId/product-backlog" element={<ProductBacklogStagePage />} />
                  <Route path="/projects/:projectId/sprint-planning" element={<SprintPlanningStagePage />} />
                  <Route path="/projects/:projectId/development" element={<DevelopmentStagePage />} />
                  <Route path="/projects/:projectId/kanban" element={<KanbanBoardPage />} />
                  <Route path="/projects/:projectId/testing" element={<TestingStagePage />} />
                  <Route path="/projects/:projectId/sprint-review" element={<SprintReviewStagePage />} />
                  <Route path="/projects/:projectId/stakeholder-feedback" element={<StakeholderFeedbackStagePage />} />
                  <Route path="/projects/:projectId/requirement-changes" element={<RequirementChangesStagePage />} />
                  <Route path="/projects/:projectId/next-sprint" element={<NextSprintStagePage />} />

                  {/* Legacy /workflow/* Aliases (Backward Compatibility) */}
                  <Route
                    path="/projects/:projectId/workflow"
                    element={<Navigate to="../vision" replace />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/vision"
                    element={<ProjectVisionStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/plan"
                    element={<ProjectPlanReviewPage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/planning"
                    element={<ProjectPlanReviewPage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/requirements"
                    element={<RequirementCollectionStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/epics"
                    element={<EpicCreationStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/stories"
                    element={<UserStoryGenerationStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/user-stories"
                    element={<UserStoryGenerationStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/acceptance-criteria"
                    element={<AcceptanceCriteriaStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/backlog"
                    element={<ProductBacklogStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/product-backlog"
                    element={<ProductBacklogStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/sprint-planning"
                    element={<SprintPlanningStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/development"
                    element={<DevelopmentStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/kanban"
                    element={<KanbanBoardPage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/testing"
                    element={<TestingStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/sprint-review"
                    element={<SprintReviewStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/feedback"
                    element={<StakeholderFeedbackStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/stakeholder-feedback"
                    element={<StakeholderFeedbackStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/changes"
                    element={<RequirementChangesStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/requirement-changes"
                    element={<RequirementChangesStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/next-sprint"
                    element={<NextSprintStagePage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/analytics"
                    element={<ProjectAnalyticsPage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/review"
                    element={<WorkflowReviewPage />}
                  />
                  <Route
                    path="/projects/:projectId/workflow/*"
                    element={<InvalidStagePage />}
                  />

                  {/* Preserved Direct Views */}
                  <Route path="/requirements" element={<RequirementsPage />} />
                  <Route path="/ai-analysis" element={<AiAnalysisPage />} />
                  <Route
                    path="/projects/:projectId/requirements/:reqId"
                    element={<RequirementDetailsPage />}
                  />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>
              </Route>

              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </ProjectProvider>
      </AuthProvider>
    </BrowserRouter>
    </ThemeProvider>
  );
}
