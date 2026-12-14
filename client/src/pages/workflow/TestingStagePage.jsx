import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  FlaskConical,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { SimpleBarChartCard, SimplePieChartCard } from '../../components/workflow/StageChartsGrid';
import { useProject } from '../../hooks/useProject';
import * as lifecycleService from '../../services/lifecycleService';
import * as workflowService from '../../services/workflowService';

const EXEC_STATUS_BADGES = {
  passed: 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]',
  failed: 'border-[#E55B4D]/30 bg-[#E55B4D]/12 text-[#F4A69E]',
  blocked: 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]',
  retest_required: 'border-[#67B8E3]/30 bg-[#67B8E3]/12 text-[#8FD0F0]',
  pending: 'border-white/12 bg-white/[0.06] text-[#B7C3CA]',
  not_run: 'border-white/12 bg-white/[0.06] text-[#8796A0]',
};

const BUG_SEVERITY_BADGES = {
  critical: 'border-[#E55B4D]/40 bg-[#E55B4D]/15 text-[#F4A69E]',
  high: 'border-[#EE703F]/35 bg-[#EE703F]/15 text-[#F69B78]',
  medium: 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]',
  low: 'border-white/12 bg-white/[0.06] text-[#B7C3CA]',
};

const TEST_TYPE_OPTIONS = [
  { value: 'unit', label: 'Unit Testing' },
  { value: 'integration', label: 'Integration Testing' },
  { value: 'api', label: 'API Testing' },
  { value: 'functional', label: 'Functional Testing' },
  { value: 'regression', label: 'Regression Testing' },
  { value: 'ui', label: 'UI Testing' },
  { value: 'e2e', label: 'End-to-End Testing' },
  { value: 'database', label: 'Database Testing' },
  { value: 'security', label: 'Security Check' },
  { value: 'performance', label: 'Performance Test' },
  { value: 'negative', label: 'Negative Scenario' },
  { value: 'edge_case', label: 'Edge Case' },
];

export default function TestingStagePage() {
  const { projectId } = useParams();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [data, setData] = useState(null);
  const [sprintFilter, setSprintFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [autoSuite, setAutoSuite] = useState('workspace_checks');
  const [tcModalOpen, setTcModalOpen] = useState(false);
  const [tcForm, setTcForm] = useState({
    userStoryId: '',
    acceptanceCriteriaId: '',
    taskId: '',
    sprintId: '',
    title: '',
    description: '',
    testType: 'functional',
    preconditions: '',
    stepsText: '',
    expectedResult: '',
  });

  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugForm, setBugForm] = useState({
    userStoryId: '',
    testCaseId: '',
    taskId: '',
    sprintId: '',
    title: '',
    description: '',
    severity: 'medium',
    priority: 'p2',
  });

  const [executeModalTc, setExecuteModalTc] = useState(null);
  const [execDraft, setExecDraft] = useState({ executionStatus: 'passed', actualResult: '' });

  const [returnModalState, setReturnModalState] = useState(null);
  const [returnTaskId, setReturnTaskId] = useState('');
  const [returnReason, setReturnReason] = useState('');

  const permissions = useMemo(
    () => (activeProject?._id === projectId ? activeProject.permissions || [] : []),
    [activeProject, projectId]
  );
  const canGenerate = permissions.includes('test:generate');
  const canManageTests = permissions.includes('test:manage');
  const canExecuteTests = permissions.includes('test:execute');
  const canManageBugs = permissions.includes('bug:manage');
  const canMoveTasks = permissions.includes('task:move');

  const [reloadTick, setReloadTick] = useState(0);
  const loadAll = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setError(null);
      try {
        const params = {};
        if (sprintFilter) params.sprintId = sprintFilter;
        if (statusFilter) params.executionStatus = statusFilter;
        const [prog, testing] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          lifecycleService.getTestingOverview(projectId, params),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setData(testing);
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      active = false;
    };
  }, [projectId, sprintFilter, statusFilter, selectProject, reloadTick]);

  async function handleGenerateTestCases() {
    setBusyAction('generate');
    setError(null);
    setNotice(null);
    try {
      const res = await lifecycleService.generateTestCases(projectId, {
        sprintId: sprintFilter || null,
      });
      setNotice({
        variant: 'success',
        message: `Generated ${res.testCases?.length || 0} structured test case(s) mapped to user stories & acceptance criteria.`,
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunAutomatedSuite() {
    setBusyAction('auto');
    setError(null);
    setNotice(null);
    try {
      const res = await lifecycleService.runAutomatedQaSuite(projectId, { suite: autoSuite });
      setNotice({
        variant: res.run?.passed ? 'success' : 'error',
        message: res.run?.passed
          ? `Automated verification (${autoSuite}) PASSED in ${res.run?.durationMs ?? 0}ms.`
          : `Automated verification (${autoSuite}) detected failures — review output below.`,
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStoryQaSignOff(story, qaStatus) {
    const qaNotes =
      qaStatus === 'failed'
        ? 'QA verification failed; returned to Development.'
        : 'QA verification passed in Testing / QA stage.';
    setBusyAction(`story-qa-${story._id}`);
    setError(null);
    setNotice(null);
    try {
      await lifecycleService.verifyStoryQa(projectId, story._id, {
        qaStatus,
        qaNotes,
        expectedVersion: story.devVersion,
      });
      setNotice({
        variant: qaStatus === 'passed' ? 'success' : 'info',
        message:
          qaStatus === 'passed'
            ? `${story.code} passed QA and moved to Done on the Kanban Board.`
            : `${story.code} failed QA and returned to In Progress in Development.`,
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCompleteQa() {
    setBusyAction('complete-qa');
    setError(null);
    setNotice(null);
    try {
      await lifecycleService.completeQaStage(projectId);
      setNotice({
        variant: 'success',
        message: 'QA Exit Criteria verified and Testing / QA completed. Ready for Stage 11: Sprint Review.',
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateTestCase(e) {
    e.preventDefault();
    setBusyAction('create-tc');
    setError(null);
    try {
      const steps = tcForm.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await lifecycleService.createTestCase(projectId, {
        userStoryId: tcForm.userStoryId,
        acceptanceCriteriaId: tcForm.acceptanceCriteriaId || null,
        taskId: tcForm.taskId || null,
        sprintId: tcForm.sprintId || sprintFilter || null,
        title: tcForm.title.trim(),
        description: tcForm.description.trim(),
        testType: tcForm.testType,
        preconditions: tcForm.preconditions.trim(),
        steps: steps.length > 0 ? steps : ['Execute test flow'],
        expectedResult: tcForm.expectedResult.trim(),
      });
      setTcModalOpen(false);
      setTcForm({
        userStoryId: '',
        acceptanceCriteriaId: '',
        taskId: '',
        sprintId: '',
        title: '',
        description: '',
        testType: 'functional',
        preconditions: '',
        stepsText: '',
        expectedResult: '',
      });
      setNotice({ variant: 'success', message: 'Test case saved.' });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExecuteTestCase(e) {
    e.preventDefault();
    if (!executeModalTc) return;
    setBusyAction('execute');
    setError(null);
    try {
      await lifecycleService.executeTestCase(projectId, executeModalTc._id, execDraft);
      setExecuteModalTc(null);
      setNotice({
        variant: 'success',
        message: `Test case ${executeModalTc.code} recorded as ${execDraft.executionStatus.toUpperCase()}.`,
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReturnToDevelopment(e) {
    e.preventDefault();
    if (!returnTaskId || !returnModalState) return;
    setBusyAction('return-dev');
    setError(null);
    try {
      await lifecycleService.returnFailedTaskToDev(projectId, {
        taskId: returnTaskId,
        testCaseId: returnModalState.testCaseId || null,
        bugId: returnModalState.bugId || null,
        reason: returnReason.trim(),
      });
      setReturnModalState(null);
      setReturnTaskId('');
      setReturnReason('');
      setNotice({
        variant: 'success',
        message: 'Task returned to Development (Kanban In Progress) and flagged for retest.',
      });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteTestCase(tc) {
    setError(null);
    try {
      await lifecycleService.deleteTestCase(projectId, tc._id);
      setNotice({ variant: 'info', message: `Deleted test case ${tc.code}.` });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleCreateBug(e) {
    e.preventDefault();
    setBusyAction('create-bug');
    setError(null);
    try {
      await lifecycleService.createBug(projectId, {
        sprintId: bugForm.sprintId || sprintFilter || null,
        userStoryId: bugForm.userStoryId || null,
        testCaseId: bugForm.testCaseId || null,
        taskId: bugForm.taskId || null,
        title: bugForm.title.trim(),
        description: bugForm.description.trim(),
        severity: bugForm.severity,
        priority: bugForm.priority,
      });
      setBugModalOpen(false);
      setBugForm({
        userStoryId: '',
        testCaseId: '',
        taskId: '',
        sprintId: '',
        title: '',
        description: '',
        severity: 'medium',
        priority: 'p2',
      });
      setNotice({ variant: 'success', message: 'Defect logged cleanly.' });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleBugStatusChange(bugId, nextStatus) {
    setError(null);
    try {
      await lifecycleService.updateBug(projectId, bugId, { status: nextStatus });
      setNotice({ variant: 'success', message: `Defect updated to ${nextStatus.replace('_', ' ')}.` });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleDeleteBug(bug) {
    setError(null);
    try {
      await lifecycleService.deleteBug(projectId, bug._id);
      setNotice({ variant: 'info', message: `Deleted bug ${bug.code}.` });
      loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  if (loading && !data) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading QA Testing & Defect Tracking..." />
      </div>
    );
  }

  const testCases = data?.testCases || [];
  const bugs = data?.bugs || [];
  const stories = data?.stories || [];
  const criteria = data?.criteria || [];
  const sprints = data?.sprints || [];
  const tasks = data?.tasks || [];
  const summary = data?.summary || {};
  const lastQaRun = data?.lastQaRun || null;

  const tcChartData = [
    { name: 'Passed', value: summary.passedTests || 0, color: '#5ECBB0' },
    { name: 'Failed', value: summary.failedTests || 0, color: '#E55B4D' },
    { name: 'Retest Req', value: summary.retestTests || 0, color: '#67B8E3' },
    { name: 'Blocked', value: summary.blockedTests || 0, color: '#E8B84B' },
    { name: 'Not Run / Pending', value: summary.pendingTests || 0, color: '#66757F' },
  ];

  const bugSeverityChart = ['critical', 'high', 'medium', 'low'].map((sev) => ({
    name: sev.toUpperCase(),
    open: bugs.filter((b) => b.severity === sev && !['resolved', 'closed', 'verified'].includes(b.status)).length,
    resolved: bugs.filter((b) => b.severity === sev && ['resolved', 'closed', 'verified'].includes(b.status)).length,
  }));

  const acCoverageChart = [
    {
      name: 'Acceptance Criteria',
      passed: criteria.filter((c) => c.verificationStatus === 'passed').length,
      failed: criteria.filter((c) => c.verificationStatus === 'failed').length,
      pending: criteria.filter((c) => !['passed', 'failed'].includes(c.verificationStatus)).length,
    },
  ];

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="testing"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canGenerate ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleGenerateTestCases}
                className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {busyAction === 'generate' ? 'Generating Tests...' : 'Generate AI Test Cases'}
              </button>
            ) : null}
            {canManageTests ? (
              <button
                type="button"
                onClick={() => setTcModalOpen(true)}
                className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
              >
                <Plus className="h-4 w-4" />
                Add Test Case
              </button>
            ) : null}
            {canManageBugs ? (
              <button
                type="button"
                onClick={() => setBugModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E55B4D]/35 bg-[#E55B4D]/12 px-3.5 py-2.5 text-sm font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
              >
                <Bug className="h-4 w-4" />
                Log Defect
              </button>
            ) : null}
          </div>
        }
      />

      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} onDismiss={() => setError(null)} />
      ) : null}

      {/* Automated Code Testing & Verification Runner */}
      <section className="tw-card p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#F2F5F7]">
              <Terminal className="h-5 w-5 text-[#5ECBB0]" />
              Automated Code &amp; Build Verification
            </h2>
            <p className="mt-0.5 text-sm text-[#8796A0]">
              Execute real test suites, lint checks, and build verification against the codebase{data?.stackSummary?.testing ? ` (${data.stackSummary.testing})` : ''}.
            </p>
          </div>
          {canExecuteTests ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={autoSuite}
                onChange={(e) => setAutoSuite(e.target.value)}
                className="tw-input px-3 py-2 text-xs font-semibold"
              >
                <option value="workspace_checks">Project Workspace &amp; Config Checks</option>
                <option value="client_tests">Frontend Unit &amp; UI Tests (Vitest)</option>
                <option value="client_lint">Code Quality &amp; Linting (ESLint)</option>
                <option value="client_build">Production Build Validation (Vite)</option>
              </select>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRunAutomatedSuite}
                className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 text-[#EE703F]" />
                {busyAction === 'auto' ? 'Running Suite...' : 'Execute Automated Suite'}
              </button>
            </div>
          ) : null}
        </div>

        {lastQaRun ? (
          <div className="tw-card-inset mt-4 space-y-2 p-4">
            <div className="tw-tabular flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F2F5F7]">
                Last Run: {lastQaRun.suite} · {new Date(lastQaRun.executedAt).toLocaleString()} ({lastQaRun.durationMs}ms)
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-bold ${
                  lastQaRun.passed
                    ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/15 text-[#77D9C1]'
                    : 'border-[#E55B4D]/30 bg-[#E55B4D]/15 text-[#F4A69E]'
                }`}
              >
                {lastQaRun.passed ? 'PASSED' : 'FAILED'}
              </span>
            </div>
            <pre className="max-h-40 overflow-y-auto rounded-lg border border-white/[0.06] bg-[#0B0F12] p-3 font-mono text-xs text-[#E3EAEE]">
              {lastQaRun.output || 'No output recorded.'}
            </pre>
          </div>
        ) : null}
      </section>

      {/* QA Dashboard KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="tw-card p-4">
          <p className="text-[13px] font-medium text-[#8796A0]">Test Cases Executed</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
            {summary.executedTests ?? 0} / {summary.totalTests || 0}
          </p>
          <p className="tw-tabular mt-1 text-xs font-medium text-[#77D9C1]">
            {summary.passRatePercent ?? 0}% Pass Rate ({summary.storyCoveragePercent ?? 0}% Story Coverage)
          </p>
        </div>
        <div className="tw-card p-4">
          <p className="text-[13px] font-medium text-[#8796A0]">Failed / Retest / Blocked</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#E55B4D]">
            {(summary.failedTests || 0) + (summary.retestTests || 0) + (summary.blockedTests || 0)}
          </p>
          <p className="mt-1 text-xs text-[#8796A0]">Return failed tasks to Development for fixes</p>
        </div>
        <div className="tw-card p-4">
          <p className="text-[13px] font-medium text-[#8796A0]">Open vs Resolved Bugs</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#F4D078]">
            {summary.openBugs || 0} <span className="text-sm font-normal text-[#8796A0]">open / {summary.resolvedBugs || 0} closed</span>
          </p>
          <p className="tw-tabular mt-1 text-xs font-medium text-[#F4A69E]">
            {summary.openCriticalOrHighBugs || 0} Critical / High open
          </p>
        </div>
        <div className="tw-card p-4">
          <p className="text-[13px] font-medium text-[#8796A0]">QA Exit Gate</p>
          <div className="mt-1 flex items-center gap-2">
            {summary.qaExitReady ? (
              <>
                <CheckCircle2 className="h-6 w-6 text-[#5ECBB0]" />
                <span className="text-lg font-bold text-[#77D9C1]">Ready</span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-6 w-6 text-[#E8B84B]" />
                <span className="text-lg font-bold text-[#F4D078]">Pending</span>
              </>
            )}
          </div>
          {canExecuteTests ? (
            <button
              type="button"
              disabled={busyAction === 'complete-qa'}
              onClick={handleCompleteQa}
              className="tw-btn-mint mt-2 w-full rounded-lg px-3 py-1 text-xs font-semibold disabled:opacity-50"
            >
              {data?.qaCompletedAt ? 'QA Verified Complete' : 'Complete Testing / QA'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Story-level QA Verification Sign-Off */}
      {(data?.stories || []).some((s) => s.workflowStatus === 'testing' || s.developmentStatus === 'development_completed') ? (
        <section className="tw-card space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F2F5F7]">
                User Stories in Testing / QA &amp; Done Sign-Off
              </h2>
              <p className="text-xs text-[#8796A0]">
                Stories that completed Development &amp; Code Review move to Done only after QA verification passes.
              </p>
            </div>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {(data?.stories || [])
              .filter((s) => s.workflowStatus === 'testing' || s.workflowStatus === 'done')
              .map((st) => (
                <div
                  key={st._id}
                  className="tw-card-inset flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[#77D9C1]">{st.code}</span>
                      <span className="font-semibold text-[#F2F5F7]">{st.title}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#8796A0]">
                      Board: <strong className="text-[#F2F5F7]">{st.workflowStatus === 'done' ? 'Done' : 'Testing / QA'}</strong> · QA: {st.qaStatus || 'in_testing'}
                    </p>
                  </div>
                  {canExecuteTests && st.workflowStatus === 'testing' ? (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction === `story-qa-${st._id}`}
                        onClick={() => handleStoryQaSignOff(st, 'passed')}
                        className="tw-btn-mint rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        Pass QA → Done
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `story-qa-${st._id}`}
                        onClick={() => handleStoryQaSignOff(st, 'failed')}
                        className="rounded-lg border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F4A69E]"
                      >
                        Fail → Dev
                      </button>
                    </div>
                  ) : st.workflowStatus === 'done' ? (
                    <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#77D9C1]">
                      QA Passed · Done
                    </span>
                  ) : null}
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {/* Filters */}
      <div className="tw-card flex flex-wrap items-center gap-3 px-4 py-3">
        <select
          value={sprintFilter}
          onChange={(e) => setSprintFilter(e.target.value)}
          className="tw-input px-3 py-1.5 text-sm"
        >
          <option value="">All Sprints</option>
          {sprints.map((sp) => (
            <option key={sp._id} value={sp._id}>
              {sp.code}: {sp.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="tw-input px-3 py-1.5 text-sm"
        >
          <option value="">All Execution States</option>
          <option value="not_run">Not Run</option>
          <option value="pending">Pending</option>
          <option value="passed">Passed</option>
          <option value="failed">Failed</option>
          <option value="blocked">Blocked</option>
          <option value="retest_required">Retest Required</option>
        </select>
      </div>

      {/* Test Cases List */}
      <section className="space-y-4">
        <h2 className="tw-tabular text-xl font-bold text-[#F2F5F7]">Test Cases ({testCases.length})</h2>

        {testCases.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="No Test Cases Yet"
            description="Generate structured test cases automatically from your approved User Stories and Acceptance Criteria or create them manually."
          />
        ) : (
          <div className="space-y-3">
            {testCases.map((tc) => (
              <div
                key={tc._id}
                className="tw-card p-5"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                        {tc.code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          EXEC_STATUS_BADGES[tc.executionStatus] || EXEC_STATUS_BADGES.pending
                        }`}
                      >
                        {tc.executionStatus.replace('_', ' ')}
                      </span>
                      <span className="rounded-full border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2.5 py-0.5 text-xs font-medium text-[#8FD0F0]">
                        {tc.testType.replace('_', ' ')}
                      </span>
                      {tc.userStoryId ? (
                        <span className="text-xs font-medium text-[#8796A0]">
                          Story: {tc.userStoryId.code}
                        </span>
                      ) : null}
                      {tc.taskId ? (
                        <span className="text-xs font-medium text-[#8796A0]">
                          Task: {tc.taskId.code}
                        </span>
                      ) : null}
                      {tc.retestCount > 0 ? (
                        <span className="tw-tabular text-xs text-[#8796A0]">Retests: {tc.retestCount}</span>
                      ) : null}
                    </div>
                    <h3 className="text-base font-semibold text-[#F2F5F7]">{tc.title}</h3>
                    <p className="text-sm text-[#B7C3CA]">{tc.description}</p>
                    <p className="text-xs text-[#B7C3CA]">
                      <strong className="text-[#F2F5F7]">Expected:</strong> {tc.expectedResult}
                    </p>
                    {tc.actualResult ? (
                      <p className="text-xs text-[#8796A0]">
                        <strong className="text-[#B7C3CA]">Actual:</strong> {tc.actualResult}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canExecuteTests ? (
                      <button
                        type="button"
                        onClick={() => {
                          setExecuteModalTc(tc);
                          setExecDraft({
                            executionStatus: tc.executionStatus === 'pending' || tc.executionStatus === 'not_run' ? 'passed' : tc.executionStatus,
                            actualResult: tc.actualResult || '',
                          });
                        }}
                        className="tw-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        {tc.executedAt ? 'Retest / Update' : 'Execute QA Run'}
                      </button>
                    ) : null}
                    {canMoveTasks && ['failed', 'blocked', 'retest_required'].includes(tc.executionStatus) && tasks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnModalState({ testCaseId: tc._id, title: tc.code });
                          setReturnTaskId(tc.taskId?._id || tasks[0]?._id || '');
                          setReturnReason(`Test ${tc.code} failed: ${tc.actualResult || tc.title}`);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-3 py-1.5 text-xs font-semibold text-[#F4D078] transition hover:bg-[#E8B84B]/22"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Return Task to Dev
                      </button>
                    ) : null}
                    {canManageBugs ? (
                      <button
                        type="button"
                        onClick={() => {
                          setBugForm((p) => ({
                            ...p,
                            userStoryId: tc.userStoryId?._id || '',
                            testCaseId: tc._id,
                            taskId: tc.taskId?._id || '',
                            sprintId: tc.sprintId?._id || sprintFilter || '',
                            title: `Defect from ${tc.code}: `,
                          }));
                          setBugModalOpen(true);
                        }}
                        className="inline-flex items-center rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
                      >
                        Report Bug
                      </button>
                    ) : null}
                    {canManageTests ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteTestCase(tc)}
                        className="rounded-xl border border-white/10 bg-[#11171B] p-1.5 text-[#8796A0] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15 hover:text-[#F4A69E]"
                        title="Delete test case"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bug Tracker */}
      <section className="space-y-4">
        <h2 className="tw-tabular text-xl font-bold text-[#F2F5F7]">Defect &amp; Bug Tracker ({bugs.length})</h2>
        {bugs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#171E23] p-8 text-center text-sm text-[#8796A0]">
            No defects reported yet.
          </div>
        ) : (
          <div className="space-y-3">
            {bugs.map((bug) => (
              <div
                key={bug._id}
                className="tw-card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                      {bug.code}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        BUG_SEVERITY_BADGES[bug.severity] || BUG_SEVERITY_BADGES.medium
                      }`}
                    >
                      {bug.severity}
                    </span>
                    <span className="rounded-full border border-white/10 bg-[#11171B] px-2.5 py-0.5 text-xs font-semibold uppercase text-[#B7C3CA]">
                      {bug.priority}
                    </span>
                    {bug.taskId ? (
                      <span className="text-xs text-[#8796A0]">Task: {bug.taskId.code}</span>
                    ) : null}
                  </div>
                  <h3 className="text-base font-semibold text-[#F2F5F7]">{bug.title}</h3>
                  <p className="text-sm text-[#B7C3CA]">{bug.description}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <select
                    disabled={!canManageBugs}
                    value={bug.status}
                    onChange={(e) => handleBugStatusChange(bug._id, e.target.value)}
                    className="tw-input px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="open">Open</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="fixed">Fixed</option>
                    <option value="retest">Retest</option>
                    <option value="resolved">Resolved</option>
                    <option value="verified">Verified</option>
                    <option value="closed">Closed</option>
                  </select>
                  {canMoveTasks && !['resolved', 'closed', 'verified'].includes(bug.status) && tasks.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReturnModalState({ bugId: bug._id, title: bug.code });
                        setReturnTaskId(bug.taskId?._id || tasks[0]?._id || '');
                        setReturnReason(`Bug ${bug.code}: ${bug.title}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-2.5 py-1.5 text-xs font-semibold text-[#F4D078] transition hover:bg-[#E8B84B]/22"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Send to Dev
                    </button>
                  ) : null}
                  {canManageBugs ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteBug(bug)}
                      className="rounded-xl border border-white/10 bg-[#11171B] p-1.5 text-[#8796A0] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15 hover:text-[#F4A69E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Real-Data QA Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SimplePieChartCard
          title="Test Execution Breakdown"
          subtitle="Pass vs Fail vs Retest vs Blocked"
          data={tcChartData}
        />
        <SimpleBarChartCard
          title="Defects by Severity"
          subtitle="Open vs resolved defects across severity levels"
          data={bugSeverityChart}
          series={[
            { key: 'open', label: 'Open', color: '#E55B4D' },
            { key: 'resolved', label: 'Resolved', color: '#5ECBB0' },
          ]}
        />
        <SimpleBarChartCard
          title="Acceptance Criteria QA Status"
          subtitle="Passed, failed, and pending AC verification"
          data={acCoverageChart}
          series={[
            { key: 'passed', label: 'Passed', color: '#5ECBB0' },
            { key: 'failed', label: 'Failed', color: '#E55B4D' },
            { key: 'pending', label: 'Pending', color: '#E8B84B' },
          ]}
        />
      </div>

      <PreviousNextNavigation projectId={projectId} currentStage="testing" />

      {/* Return Failed Task to Development Modal */}
      {returnModalState ? (
        <Modal
          isOpen={Boolean(returnModalState)}
          onClose={() => setReturnModalState(null)}
          title={`Return Task to Development (${returnModalState.title})`}
          subtitle="Moves the task back to Kanban In Progress so developers can resolve the defect and re-submit for QA."
        >
          <form onSubmit={handleReturnToDevelopment} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Development Task *</label>
              <select
                required
                value={returnTaskId}
                onChange={(e) => setReturnTaskId(e.target.value)}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.code}: {t.title} ({t.executionStatus})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Failure / Rework Reason *</label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setReturnModalState(null)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'return-dev'}
                className="rounded-xl border border-[#E8B84B]/40 bg-[#E8B84B]/20 px-4 py-2 text-sm font-semibold text-[#F4D078] transition hover:bg-[#E8B84B]/30"
              >
                Confirm Return to Development
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Manual Test Case Modal */}
      {tcModalOpen ? (
        <Modal isOpen={tcModalOpen} onClose={() => setTcModalOpen(false)} title="Create Test Case">
          <form onSubmit={handleCreateTestCase} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">User Story *</label>
                <select
                  required
                  value={tcForm.userStoryId}
                  onChange={(e) => setTcForm((p) => ({ ...p, userStoryId: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="">Select Story...</option>
                  {stories.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.code}: {st.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Testing Type</label>
                <select
                  value={tcForm.testType}
                  onChange={(e) => setTcForm((p) => ({ ...p, testType: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  {TEST_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Linked Development Task</label>
              <select
                value={tcForm.taskId}
                onChange={(e) => setTcForm((p) => ({ ...p, taskId: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="">Optional...</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.code}: {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={tcForm.title}
                onChange={(e) => setTcForm((p) => ({ ...p, title: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Description *</label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={tcForm.description}
                onChange={(e) => setTcForm((p) => ({ ...p, description: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Test Steps (one per line) *</label>
              <textarea
                rows={3}
                required
                value={tcForm.stepsText}
                onChange={(e) => setTcForm((p) => ({ ...p, stepsText: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Expected Result *</label>
              <input
                type="text"
                required
                minLength={3}
                value={tcForm.expectedResult}
                onChange={(e) => setTcForm((p) => ({ ...p, expectedResult: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setTcModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create-tc'}
                className="tw-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Save Test Case
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Execute Test Case Modal */}
      {executeModalTc ? (
        <Modal
          isOpen={Boolean(executeModalTc)}
          onClose={() => setExecuteModalTc(null)}
          title={`Execute ${executeModalTc.code}`}
          subtitle={executeModalTc.title}
        >
          <form onSubmit={handleExecuteTestCase} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {['passed', 'failed', 'blocked', 'retest_required', 'not_run'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setExecDraft((p) => ({ ...p, executionStatus: st }))}
                  className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold uppercase transition ${
                    execDraft.executionStatus === st
                      ? 'border-[#EE703F]/50 bg-[#EE703F]/15 text-[#F69B78]'
                      : 'border-white/10 bg-[#11171B] text-[#B7C3CA] hover:border-white/20'
                  }`}
                >
                  {st === 'passed' ? <CheckCircle2 className="h-3.5 w-3.5 text-[#5ECBB0]" /> : null}
                  {st === 'failed' ? <XCircle className="h-3.5 w-3.5 text-[#E55B4D]" /> : null}
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Actual Observed Result</label>
              <textarea
                rows={3}
                value={execDraft.actualResult}
                onChange={(e) => setExecDraft((p) => ({ ...p, actualResult: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setExecuteModalTc(null)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'execute'}
                className="tw-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Save Execution Result
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Log Bug Modal */}
      {bugModalOpen ? (
        <Modal isOpen={bugModalOpen} onClose={() => setBugModalOpen(false)} title="Log New Defect">
          <form onSubmit={handleCreateBug} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Bug Title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={bugForm.title}
                onChange={(e) => setBugForm((p) => ({ ...p, title: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Severity</label>
                <select
                  value={bugForm.severity}
                  onChange={(e) => setBugForm((p) => ({ ...p, severity: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Priority</label>
                <select
                  value={bugForm.priority}
                  onChange={(e) => setBugForm((p) => ({ ...p, priority: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="p0">P0 (Blocker)</option>
                  <option value="p1">P1 (High)</option>
                  <option value="p2">P2 (Normal)</option>
                  <option value="p3">P3 (Low)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Linked User Story</label>
                <select
                  value={bugForm.userStoryId}
                  onChange={(e) => setBugForm((p) => ({ ...p, userStoryId: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="">None / General</option>
                  {stories.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.code}: {st.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Linked Task</label>
                <select
                  value={bugForm.taskId}
                  onChange={(e) => setBugForm((p) => ({ ...p, taskId: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  {tasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.code}: {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Description &amp; Reproduction *</label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={bugForm.description}
                onChange={(e) => setBugForm((p) => ({ ...p, description: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setBugModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create-bug'}
                className="rounded-xl border border-[#E55B4D]/40 bg-[#E55B4D]/20 px-4 py-2 text-sm font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/30"
              >
                Submit Defect
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
