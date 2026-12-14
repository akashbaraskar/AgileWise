import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AddInputModal from '../components/AddInputModal';
import ProtectedRoute from '../components/ProtectedRoute';
import WorkflowStepper from '../components/WorkflowStepper';
import PreviousNextNavigation from '../components/workflow/PreviousNextNavigation';
import StageStatusIndicator from '../components/workflow/StageStatusIndicator';
import WorkflowSidebar from '../components/workflow/WorkflowSidebar';
import AnalyticsSummaryAndHealth from '../components/analytics/AnalyticsSummaryAndHealth';
import ChartCard from '../components/analytics/ChartCard';
import CompleteSprintModal from '../components/kanban/CompleteSprintModal';
import DevelopmentWorkspaceSection from '../components/kanban/DevelopmentWorkspaceSection';
import TaskDetailPanel from '../components/kanban/TaskDetailPanel';
import ThemeToggle from '../components/ThemeToggle';
import { ThemeProvider } from '../context/ThemeContext';
import DevelopmentStagePage from '../pages/workflow/DevelopmentStagePage';
import KanbanBoardPage from '../pages/workflow/KanbanBoardPage';
import SprintPlanningStagePage from '../pages/workflow/SprintPlanningStagePage';
import * as lifecycleService from '../services/lifecycleService';
import * as kanbanService from '../services/kanbanService';
import * as sprintService from '../services/sprintService';
import * as workflowService from '../services/workflowService';

vi.mock('../hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../hooks/useProject', () => ({
  useProject: vi.fn(() => ({
    activeProject: {
      _id: 'proj123',
      name: 'FinLedger Core API',
      permissions: ['sprint:start', 'sprint:approve', 'task:move', 'task:update', 'development:read', 'development:manage'],
    },
    selectProject: vi.fn(),
  })),
}));

vi.mock('../services/lifecycleService', async () => {
  const actual = await vi.importActual('../services/lifecycleService');
  return {
    ...actual,
    getDevelopmentWorkspace: vi.fn(),
    getDevelopmentStories: vi.fn(),
    getStoryDevelopmentDetails: vi.fn(),
    startStoryDevelopment: vi.fn(),
    startDevelopment: vi.fn(),
    resumeDevelopment: vi.fn(),
  };
});

vi.mock('../services/kanbanService', async () => {
  const actual = await vi.importActual('../services/kanbanService');
  return {
    ...actual,
    getStoryKanbanBoard: vi.fn(),
    getKanbanBoard: vi.fn(),
    getTaskDetails: vi.fn(),
    generateTaskDevelopmentGuide: vi.fn(),
    generateTaskImplementationPrompt: vi.fn(),
  };
});

vi.mock('../services/sprintService', async () => {
  const actual = await vi.importActual('../services/sprintService');
  return {
    ...actual,
    getSprintOverview: vi.fn(),
  };
});

vi.mock('../services/workflowService', async () => {
  const actual = await vi.importActual('../services/workflowService');
  return {
    ...actual,
    getWorkflowProgress: vi.fn(),
  };
});

import { useAuth } from '../hooks/useAuth';

describe('AgileWise Frontend UI & Guard Verification', () => {
  it('ProtectedRoute redirects unauthenticated users to /login and renders children when authenticated', () => {
    useAuth.mockReturnValue({ loading: false, isAuthenticated: false });
    const { unmount } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Secret Workspace</div>} />
          </Route>
          <Route path="/login" element={<div>Sign In Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign In Page')).toBeInTheDocument();
    unmount();

    useAuth.mockReturnValue({ loading: false, isAuthenticated: true });
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Secret Workspace</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Secret Workspace')).toBeInTheDocument();
  });

  it('WorkflowSidebar renders all 14 stages and WorkflowStepper renders compact progress bar cleanly', () => {
    const progress = {
      project: { name: 'DemoApp', key: 'DA', description: 'Demo workspace' },
      planSummary: { exists: true, approvalStatus: 'approved', recommendedTeamSize: 4 },
      currentSprint: { name: 'Sprint 1', executionStatus: 'active' },
      stages: [
        { key: 'vision', order: 1, title: 'Product Vision', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'plan', order: 2, title: 'Project Planning', status: 'completed', statusLabel: 'Approved', unlocked: true },
        { key: 'requirements', order: 3, title: 'Requirements', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'epics', order: 4, title: 'Epic Creation', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'stories', order: 5, title: 'User Stories', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'acceptance-criteria', order: 6, title: 'Acceptance Criteria', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'backlog', order: 7, title: 'Product Backlog', status: 'completed', statusLabel: 'Completed', unlocked: true },
        { key: 'sprint-planning', order: 8, title: 'Sprint Planning', status: 'completed', statusLabel: 'Approved', unlocked: true },
        { key: 'development', order: 9, title: 'Development', status: 'in_progress', statusLabel: 'In Execution', unlocked: true },
        { key: 'testing', order: 10, title: 'Testing / QA', status: 'pending_review', statusLabel: 'Ready for QA', unlocked: true },
        { key: 'sprint-review', order: 11, title: 'Sprint Review', status: 'not_started', statusLabel: 'Not Started', unlocked: false },
        { key: 'feedback', order: 12, title: 'Stakeholder Feedback', status: 'not_started', statusLabel: 'Not Started', unlocked: false },
        { key: 'changes', order: 13, title: 'Requirement Changes', status: 'not_started', statusLabel: 'Not Started', unlocked: true },
        { key: 'next-sprint', order: 14, title: 'Next Sprint', status: 'not_started', statusLabel: 'Not Started', unlocked: false },
      ],
    };

    render(
      <MemoryRouter>
        <WorkflowSidebar projectId="proj123" progress={progress} />
        <WorkflowStepper projectId="proj123" currentStage="testing" progress={progress} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Product Vision/i)).toBeInTheDocument();
    expect(screen.getByText(/Development/i)).toBeInTheDocument();
    expect(screen.getByText(/Testing \/ QA/i)).toBeInTheDocument();
    expect(screen.getByText(/Next Sprint/i)).toBeInTheDocument();
    expect(screen.getByText(/Stage 10 of 14/i)).toBeInTheDocument();
  });

  it('AnalyticsSummaryAndHealth displays 5 separate progress bars, deterministic health, and provisional forecast notice', () => {
    const summary = {
      overallExecutionProgress: 62,
      projectHealth: 'at_risk',
      projectHealthLabel: 'At Risk',
      requirementEngineeringComplete: true,
      totalRequirements: 4,
      approvedRequirements: 4,
      totalEpics: 2,
      completedEpics: 1,
      totalUserStories: 4,
      completedUserStories: 2,
      totalAcceptanceCriteria: 8,
      passedAcceptanceCriteria: 5,
      totalBacklogItems: 4,
      totalSprints: 2,
      completedSprints: 1,
      activeSprint: { code: 'SPR-2' },
      totalTasks: 6,
      completedTasks: 3,
      blockedTasks: 1,
      overdueTasks: 0,
      actualTeamSize: 3,
      recommendedTeamSize: 4,
      estimatedProjectDuration: '4 weeks',
    };
    const progress = {
      primaryProgressMethod: 'Story Point Completion',
      tasks: { completed: 3, total: 6, percent: 50 },
      stories: { completed: 2, total: 4, percent: 50 },
      storyPoints: { completed: 8, total: 13, percent: 62 },
      sprints: { completed: 1, total: 2, percent: 50 },
      acceptanceCriteria: { passed: 5, total: 8, percent: 63 },
    };
    const health = {
      status: 'at_risk',
      label: 'At Risk',
      score: 76,
      reasons: [{ indicator: 'Blocked Tasks', state: 'warning', metric: '1 blocked', detail: 'Needs triage.' }],
    };
    const forecast = {
      remainingStoryPoints: 5,
      estimatedRemainingSprints: 1,
      originalEstimatedCompletionDate: '2026-12-20',
      currentForecastCompletionDate: '2026-12-20',
      isProvisional: false,
      assumptions: ['Average velocity of 8 pts/sprint continues'],
    };

    render(
      <AnalyticsSummaryAndHealth
        summary={summary}
        progress={progress}
        health={health}
        forecast={forecast}
      />
    );

    expect(screen.getByText('62%')).toBeInTheDocument();
    expect(screen.getByText(/Advisory — Not Guaranteed Deadlines/i)).toBeInTheDocument();
    expect(screen.getByText('Blocked Tasks')).toBeInTheDocument();
  });

  it('ChartCard and CompleteSprintModal render accessible empty states and carryover controls', () => {
    render(<ChartCard title="Velocity Chart" isEmpty emptyMessage="No sprints completed yet." />);
    expect(screen.getByText('No sprints completed yet.')).toBeInTheDocument();

    render(
      <CompleteSprintModal
        open
        sprint={{ _id: 'sp1', code: 'SPR-1', name: 'Sprint 1' }}
        progress={{ completedTasks: 2, totalTasks: 4, remainingTasks: 2, completedStoryPoints: 5, totalStoryPoints: 10 }}
        plannedSprints={[{ _id: 'sp2', code: 'SPR-2', name: 'Sprint 2' }]}
        onClose={() => {}}
        onConfirm={async () => {}}
      />
    );
    expect(screen.getByText(/How should 2 incomplete task\(s\) be handled/i)).toBeInTheDocument();
  });

  it('AddInputModal validates empty input, disables submit when empty, and submits trimmed additional input', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <AddInputModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        title="Add Input to Refine Epics"
        subtitle="Provide missing requirements."
        label="Additional Requirements"
        placeholder="Enter details..."
        helperText="Preserves existing epics."
      />
    );

    const submitBtn = screen.getByRole('button', { name: /Submit Additional Input/i });
    expect(submitBtn).toBeDisabled();

    const textarea = screen.getByLabelText(/Additional Requirements/i);
    fireEvent.change(textarea, { target: { value: '  Add MFA authentication support  ' } });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith('Add MFA authentication support');
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('PreviousNextNavigation and StageStatusIndicator render 14-stage controls cleanly', () => {
    render(
      <MemoryRouter>
        <StageStatusIndicator status="pending_review" needsReviewCount={2} />
        <PreviousNextNavigation projectId="proj123" currentStage="testing" />
      </MemoryRouter>
    );

    expect(screen.getByText(/Pending Review/i)).toBeInTheDocument();
    expect(screen.getByText(/2 Need Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Stage 10 of 14/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stage 9: Development/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stage 11: Review/i })).toBeInTheDocument();
  });

  it('DevelopmentWorkspaceSection renders project context, sprint, architecture, tasks, and metrics', async () => {
    lifecycleService.getDevelopmentWorkspace.mockResolvedValue({
      project: { _id: 'proj123', name: 'FinLedger Core API', key: 'FL', status: 'active' },
      activeSprint: {
        _id: 'sp1',
        code: 'SPR-01',
        name: 'Sprint 1: Ledger Core',
        goal: 'Implement double-entry posting',
        executionStatus: 'active',
        durationWeeks: 2,
        totalStoryPoints: 5,
        plannedWorkloadHours: 12,
      },
      selectedSprint: {
        _id: 'sp1',
        code: 'SPR-01',
        name: 'Sprint 1: Ledger Core',
        goal: 'Implement double-entry posting',
        executionStatus: 'active',
        durationWeeks: 2,
        totalStoryPoints: 5,
        plannedWorkloadHours: 12,
      },
      architecture: {
        architectureStyle: 'Modular Monolith',
        majorModules: ['LedgerEngine'],
        dataFlowOverview: 'Client -> LedgerService -> MongoDB',
        securityConsiderations: ['JWT Auth'],
      },
      technologyStack: [{ category: 'backend', choice: 'Node.js + Express', rationale: 'REST APIs' }],
      tasks: [
        {
          _id: 't1',
          code: 'TASK-001',
          title: 'Build Zod validation',
          description: 'Validate debit/credit equilibrium',
          executionStatus: 'todo',
          priority: 'critical',
          recommendedTeamRole: 'Backend Engineer',
          assigneeId: null,
          userStoryId: { code: 'US-001', title: 'Post Journal Entry' },
        },
      ],
      upcomingTasks: [
        {
          _id: 't1',
          code: 'TASK-001',
          title: 'Build Zod validation',
          executionStatus: 'todo',
          priority: 'critical',
          recommendedTeamRole: 'Backend Engineer',
          assigneeId: null,
          userStoryId: { code: 'US-001' },
        },
      ],
      blockedTasks: [],
      stories: [],
      acceptanceCriteria: [],
      progress: {
        sprintProgress: {
          totalTasks: 1,
          completedTasks: 0,
          pendingTasks: 1,
          inProgressTasks: 0,
          blockedTasks: 0,
          completedUserStories: 0,
          totalUserStories: 1,
          completedStoryPoints: 0,
          totalCommittedStoryPoints: 5,
          passedAcceptanceCriteria: 0,
          totalAcceptanceCriteria: 1,
          sprintCompletionPercent: 0,
          storyPointProgressPercent: 0,
        },
        projectProgress: { totalTasks: 1, completedTasks: 0, projectExecutionProgress: 0 },
      },
      workspace: {
        stackSummary: { frontend: 'React', backend: 'Express', database: 'MongoDB' },
        modules: [],
        scaffoldFiles: [],
      },
      readiness: { blockingReasons: [] },
    });

    render(
      <DevelopmentWorkspaceSection
        projectId="proj123"
        permissions={['development:read', 'development:manage']}
        onOpenTask={vi.fn()}
        onSwitchToKanban={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('FinLedger Core API')).toBeInTheDocument();
    });
    expect(screen.getByText(/SPR-01: Sprint 1: Ledger Core/i)).toBeInTheDocument();
    expect(screen.getByText(/Architecture Pattern: Modular Monolith/i)).toBeInTheDocument();
    expect(screen.getByText(/Node.js \+ Express/i)).toBeInTheDocument();
    expect(screen.getAllByText('Build Zod validation').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unassigned/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Overall Project Execution: 0%/i)).toBeInTheDocument();
  });

  it('TaskDetailPanel generates AI Dev Guide & Copy-able Implementation Prompt with target repo guard', async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });

    kanbanService.getTaskDetails.mockResolvedValue({
      task: {
        _id: 't1',
        code: 'TASK-001',
        title: 'Build Zod validation',
        description: 'Validate ledger entries',
        executionStatus: 'todo',
        priority: 'high',
        recommendedTeamRole: 'Backend Engineer',
        estimatedHours: 4,
        actualHours: 0,
        testingStatus: 'not_tested',
        userStoryId: { code: 'US-001', title: 'Post Journal' },
      },
      comments: [],
      activities: [],
      blockers: [],
      acceptanceCriteria: [],
      developmentGuide: null,
    });

    kanbanService.generateTaskDevelopmentGuide.mockResolvedValue({
      developmentGuide: {
        guide: {
          taskObjective: 'Implement strict balanced ledger validation.',
          prerequisites: ['Express middleware configured'],
          requiredTechnologies: ['Zod', 'Express'],
          stepByStepInstructions: [
            { stepNumber: 1, title: 'Create validator', details: 'Check sum(debits) === sum(credits)' },
          ],
          recommendedFolderStructure: [],
          requiredFiles: [{ path: 'src/validators/journal.js', role: 'Validator', summary: 'Zod check' }],
          databaseSchemaSuggestions: [],
          apiEndpointSuggestions: [],
          frontendComponentSuggestions: [],
          exampleCodeSnippets: [],
          validationRequirements: [],
          securityConsiderations: ['Enforce JWT auth'],
          testingInstructions: ['Verify 400 on unbalanced input'],
          definitionOfDone: ['Tests pass'],
          disclaimer: 'Guidance only: generating a development guide does not implement software.',
        },
      },
    });

    kanbanService.generateTaskImplementationPrompt.mockResolvedValue({
      developmentGuide: {
        implementationPrompt: {
          summary: 'Prompt for TASK-001 in FinLedger Core API.',
          targetRepositoryNotice: 'Inspect the target FinLedger repository first; do not edit AgileWise.',
          filesExpectedToModify: ['src/validators/journal.js'],
          verificationChecklist: ['Run unit tests'],
          promptText: 'Inspect target repo first, then implement TASK-001 ledger equilibrium validator.',
        },
      },
    });

    render(
      <TaskDetailPanel
        isOpen
        projectId="proj123"
        task={{ _id: 't1', code: 'TASK-001', title: 'Build Zod validation', executionStatus: 'todo' }}
        permissions={['task:move', 'task:update', 'task:review']}
        onClose={vi.fn()}
        onBoardRefresh={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Task/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^AI Dev Guide$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Development Guide with AI/i }));
    await waitFor(() => {
      expect(screen.getByText(/Implement strict balanced ledger validation/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Implementation Prompt/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Implementation Prompt/i }));
    await waitFor(() => {
      expect(screen.getByText(/Inspect the target FinLedger repository first/i)).toBeInTheDocument();
    });

    const copyButtons = screen.getAllByRole('button', { name: /Copy Prompt/i });
    fireEvent.click(copyButtons[0]);
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        'Inspect target repo first, then implement TASK-001 ledger equilibrium validator.'
      );
    });
  });

  it('SprintPlanningStagePage displays Start Development when approved and Resume Development when active', async () => {
    workflowService.getWorkflowProgress.mockResolvedValue({
      stages: [{ key: 'sprint-planning', title: 'Sprint Planning', unlocked: true, status: 'completed' }],
    });
    sprintService.getSprintOverview.mockResolvedValue({
      sprintPlan: { approvalStatus: 'approved', totalSprints: 1, sprintDurationWeeks: 2 },
      sprints: [
        {
          _id: 'sp1',
          code: 'SPR-01',
          name: 'Sprint 1',
          executionStatus: 'planned',
          approvalStatus: 'approved',
          assignedStories: [],
          totalStoryPoints: 5,
          plannedWorkloadHours: 8,
        },
      ],
      tasks: [
        {
          _id: 't1',
          code: 'TASK-001',
          title: 'Setup validator',
          approvalStatus: 'approved',
          recommendedTeamRole: 'Backend',
          estimatedHours: 4,
          priority: 'high',
          sprintId: { _id: 'sp1', code: 'SPR-01' },
        },
      ],
      members: [],
      summary: { totalSprints: 1, plannedStoriesCount: 1, totalGeneratedTasks: 1, unassignedTasksCount: 1 },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/projects/proj123/workflow/sprint-planning']}>
        <Routes>
          <Route path="/projects/:projectId/workflow/sprint-planning" element={<SprintPlanningStagePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Development/i })).toBeInTheDocument();
    });
    unmount();

    sprintService.getSprintOverview.mockResolvedValue({
      sprintPlan: { approvalStatus: 'approved', totalSprints: 1, sprintDurationWeeks: 2 },
      sprints: [
        {
          _id: 'sp1',
          code: 'SPR-01',
          name: 'Sprint 1',
          executionStatus: 'active',
          approvalStatus: 'approved',
          assignedStories: [],
          totalStoryPoints: 5,
          plannedWorkloadHours: 8,
        },
      ],
      tasks: [
        {
          _id: 't1',
          code: 'TASK-001',
          title: 'Setup validator',
          approvalStatus: 'approved',
          recommendedTeamRole: 'Backend',
          estimatedHours: 4,
          priority: 'high',
          sprintId: { _id: 'sp1', code: 'SPR-01' },
        },
      ],
      members: [],
      summary: { totalSprints: 1, plannedStoriesCount: 1, totalGeneratedTasks: 1, unassignedTasksCount: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/projects/proj123/workflow/sprint-planning']}>
        <Routes>
          <Route path="/projects/:projectId/workflow/sprint-planning" element={<SprintPlanningStagePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Resume Development/i })).toBeInTheDocument();
    });
  });

  it('WorkflowSidebar renders Phase 7 as Product Backlog & Prioritisation', () => {
    render(
      <MemoryRouter>
        <WorkflowSidebar projectId="proj123" progress={{ stages: [] }} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Product Backlog & Prioritisation/i)).toBeInTheDocument();
  });

  it('DevelopmentStagePage highlights highest-priority pending story and allows Start Development', async () => {
    const story1 = {
      _id: 'st1',
      code: 'US-002',
      title: 'Implement OAuth Session Guard',
      description: 'As a Developer, I want OAuth validation.',
      normalizedPriority: 'critical',
      priorityLabel: 'Critical',
      moscowLabel: 'Must Have',
      storyPoints: 5,
      developmentStatus: 'ready_for_development',
      workflowStatus: 'ready_for_development',
      isHighestPriorityPending: true,
      developmentProgressPercent: 0,
      checklistStats: { completed: 0, total: 2, requiredComplete: false },
      implementationChecklist: [
        { _id: 'c1', title: 'Add JWT middleware', required: true, completed: false },
      ],
      implementationNotes: [],
      acceptanceCriteria: [],
      tasks: [],
      epic: { code: 'EP-1', title: 'Security' },
      sprint: { _id: 'sp1', code: 'SPR-01', name: 'Sprint 1', executionStatus: 'active' },
      estimatedEffort: { storyPoints: 5, totalEstimatedHours: 6, totalActualHours: 0 },
      devVersion: 0,
    };

    workflowService.getWorkflowProgress.mockResolvedValue({
      stages: [{ key: 'development', order: 9, title: 'Development', status: 'in_progress', unlocked: true }],
    });
    lifecycleService.getDevelopmentStories.mockResolvedValue({
      selectedSprint: { _id: 'sp1', code: 'SPR-01', name: 'Sprint 1', executionStatus: 'active', approvalStatus: 'approved' },
      sprints: [{ _id: 'sp1', code: 'SPR-01', name: 'Sprint 1', executionStatus: 'active', approvalStatus: 'approved' }],
      members: [],
      stories: [story1],
      highestPriorityPendingStoryId: 'st1',
      highestPriorityPendingStory: story1,
      summary: { totalStories: 1, statusCounts: { ready_for_development: 1 } },
    });
    lifecycleService.getStoryDevelopmentDetails.mockResolvedValue({
      story: story1,
      activities: [],
      members: [],
    });

    render(
      <MemoryRouter initialEntries={['/projects/proj123/development']}>
        <Routes>
          <Route path="/projects/:projectId/development" element={<DevelopmentStagePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Highest-Priority Pending Story/i)).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Start Development/i }).length).toBeGreaterThan(0);
    });
  });

  it('KanbanBoardPage renders all 7 required columns and User Story cards independently', async () => {
    sprintService.getSprintOverview.mockResolvedValue({ sprints: [] });
    kanbanService.getStoryKanbanBoard.mockResolvedValue({
      stories: [
        {
          _id: 'st1',
          code: 'US-001',
          title: 'Story on Kanban',
          description: 'Track story progress',
          normalizedPriority: 'high',
          priorityLabel: 'High',
          workflowStatus: 'in_progress',
          storyPoints: 3,
          checklistStats: { completed: 1, total: 2 },
          isBlocked: false,
          sprint: { _id: 'sp1', code: 'SPR-01' },
        },
      ],
      sprints: [{ _id: 'sp1', code: 'SPR-01', name: 'Sprint 1' }],
      members: [],
      activities: [],
      summary: { totalStories: 1, inProgressCount: 1, doneCount: 0, blockedCount: 0 },
    });

    render(
      <MemoryRouter initialEntries={['/projects/proj123/kanban']}>
        <Routes>
          <Route path="/projects/:projectId/kanban" element={<KanbanBoardPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Story on Kanban')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Product Backlog' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Ready for Development' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'In Progress' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Code Review' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Testing / QA' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Done' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Blocked' })).toBeInTheDocument();
    });
  });

  it('ThemeToggle switches between dark (black) and light (white) themes and persists preference', () => {
    window.localStorage.removeItem('agilewise_theme');
    render(
      <ThemeProvider initialTheme="dark">
        <ThemeToggle />
      </ThemeProvider>
    );

    const btn = screen.getByRole('button', { name: /Switch to light theme/i });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.click(btn);
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('agilewise_theme')).toBe('light');
    expect(screen.getByRole('button', { name: /Switch to dark theme/i })).toBeInTheDocument();
  });
});
