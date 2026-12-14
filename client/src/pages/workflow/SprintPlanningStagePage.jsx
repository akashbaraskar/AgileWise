import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  CalendarRange,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  GitBranch,
  Layers,
  Lock,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import SprintAnalysisPanel from '../../components/sprints/SprintAnalysisPanel';
import TaskFormModal from '../../components/sprints/TaskFormModal';
import TeamCapacityModal from '../../components/sprints/TeamCapacityModal';
import { useProject } from '../../hooks/useProject';
import * as sprintService from '../../services/sprintService';
import * as workflowService from '../../services/workflowService';
import * as lifecycleService from '../../services/lifecycleService';
import {
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  SPRINT_EXECUTION_STATUS_CLASSES,
  SPRINT_EXECUTION_STATUS_LABELS,
  TASK_CATEGORY_LABELS,
  TASK_CATEGORY_OPTIONS,
  TASK_PRIORITY_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_OPTIONS,
} from '../../utils/constants';

function formatDateShort(value) {
  if (!value) return null;
  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return null;
  }
}

export default function SprintPlanningStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [sprintPlan, setSprintPlan] = useState(null);
  const [teamCapacity, setTeamCapacity] = useState(null);
  const [sprints, setSprints] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [unplannedItems, setUnplannedItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [workload, setWorkload] = useState(null);
  const [summary, setSummary] = useState({});

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(null); // 'plan' | 'tasks' | 'allocations' | 'analyze' | 'approve-plan'
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [startedInfo, setStartedInfo] = useState(null);

  const [expandedSprintIds, setExpandedSprintIds] = useState([]);
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const [planConfigModalOpen, setPlanConfigModalOpen] = useState(false);
  const [planConfigDraft, setPlanConfigDraft] = useState(null);
  const [editingSprint, setEditingSprint] = useState(null);
  const [sprintDraft, setSprintDraft] = useState(null);

  const [taskModalState, setTaskModalState] = useState({ open: false, task: null });
  const [regenPlanModalOpen, setRegenPlanModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('preserve_approved_and_edited');
  const [manualSprintModalOpen, setManualSprintModalOpen] = useState(false);
  const [manualSprintForm, setManualSprintForm] = useState({
    name: '',
    goal: '',
    durationWeeks: 2,
    estimatedCapacityPoints: 20,
  });
  const [capacityConfirmSprint, setCapacityConfirmSprint] = useState(null);

  // Task Filters & Bulk Selection
  const [taskSprintFilter, setTaskSprintFilter] = useState('');
  const [taskRoleFilter, setTaskRoleFilter] = useState('');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState('');
  const [taskCategoryFilter, setTaskCategoryFilter] = useState('');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('');
  const [taskApprovalFilter, setTaskApprovalFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);

  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setLoading(true);
      setError(null);
      try {
        const [prog, sprintData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          sprintService.getSprintOverview(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setSprintPlan(sprintData.sprintPlan || null);
        setTeamCapacity(sprintData.teamCapacity || null);
        setSprints(sprintData.sprints || []);
        setTasks(sprintData.tasks || []);
        setUnplannedItems(sprintData.unplannedBacklogItems || []);
        setMembers(sprintData.members || []);
        setWorkload(sprintData.workload || null);
        setSummary(sprintData.summary || {});
        if ((sprintData.sprints || []).length > 0) {
          setExpandedSprintIds((prev) =>
            prev.length > 0 ? prev : [sprintData.sprints[0]._id]
          );
        }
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
  }, [projectId, selectProject, reloadTick]);

  const permissions = activeProject?._id === projectId ? activeProject.permissions || [] : [];
  const canGeneratePlan = permissions.includes('sprint:generate');
  const canManageSprint = permissions.includes('sprint:manage');
  const canApproveSprint = permissions.includes('sprint:approve');
  const canStartSprint = permissions.includes('sprint:start');
  const canAnalyzeSprint = permissions.includes('sprint:analyze');
  const canUpdateCapacity = permissions.includes('capacity:update');
  const canGenerateTasks = permissions.includes('task:generate');
  const canCreateTask = permissions.includes('task:create');
  const canUpdateTask = permissions.includes('task:update');
  const canEstimateTask = permissions.includes('task:estimate');
  const canAssignTask = permissions.includes('task:assign');
  const canApproveTask = permissions.includes('task:approve');
  const canDeleteTask = permissions.includes('task:delete');

  const sprintStage = useMemo(
    () => (progress?.stages || []).find((s) => s.key === 'sprint-planning'),
    [progress]
  );
  const isLocked = sprintStage ? !sprintStage.unlocked : false;

  const roleOptions = useMemo(() => {
    const set = new Set();
    for (const rc of teamCapacity?.roleCapacities || []) set.add(rc.roleName);
    for (const t of tasks) if (t.recommendedTeamRole) set.add(t.recommendedTeamRole);
    return Array.from(set);
  }, [teamCapacity, tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskSprintFilter && String(t.sprintId?._id || t.sprintId) !== taskSprintFilter) {
        return false;
      }
      if (taskRoleFilter && t.recommendedTeamRole !== taskRoleFilter) return false;
      if (unassignedOnly && t.assigneeId) return false;
      if (taskAssigneeFilter) {
        if (taskAssigneeFilter === 'unassigned' && t.assigneeId) return false;
        if (
          taskAssigneeFilter !== 'unassigned' &&
          String(t.assigneeId?._id || t.assigneeId) !== taskAssigneeFilter
        ) {
          return false;
        }
      }
      if (taskCategoryFilter && t.category !== taskCategoryFilter) return false;
      if (taskPriorityFilter && t.priority !== taskPriorityFilter) return false;
      if (taskApprovalFilter && t.approvalStatus !== taskApprovalFilter) return false;
      return true;
    });
  }, [
    tasks,
    taskSprintFilter,
    taskRoleFilter,
    taskAssigneeFilter,
    taskCategoryFilter,
    taskPriorityFilter,
    taskApprovalFilter,
    unassignedOnly,
  ]);

  async function runBusy(key, fn) {
    setError(null);
    setNotice(null);
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  function handleGenerateSprintPlan() {
    return runBusy('plan', async () => {
      const res = await sprintService.generateSprintPlan(projectId, {
        mode: 'preserve_approved_and_edited',
      });
      setNotice({
        variant: 'success',
        message: `Generated ${res.sprints?.length || 0} sprint(s) and team capacity analysis. Next: review sprints and generate tasks.`,
      });
      reload();
    });
  }

  function handleConfirmRegeneratePlan() {
    setRegenPlanModalOpen(false);
    return runBusy('plan', async () => {
      await sprintService.regenerateSprintPlan(projectId, {
        mode: regenMode,
        confirmOverwrite: regenMode === 'replace_unapproved',
      });
      setNotice({ variant: 'success', message: 'Sprint plan regenerated cleanly.' });
      reload();
    });
  }

  function handleGenerateTasks(targetSprintId = null) {
    return runBusy('tasks', async () => {
      const res = targetSprintId
        ? await sprintService.generateTasksForSprint(projectId, targetSprintId)
        : await sprintService.generateTasks(projectId, {
            mode: 'preserve_approved_and_edited',
          });
      setNotice({
        variant: 'success',
        message: `Generated ${res.createdCount ?? res.tasks?.length ?? 0} actionable task(s) across assigned stories.`,
      });
      reload();
    });
  }

  function handleGenerateAllocations() {
    return runBusy('allocations', async () => {
      const res = await sprintService.generateAllocations(projectId, {});
      setNotice({
        variant: 'success',
        message: `Generated ${res.allocations?.length || 0} role & member task allocation recommendation(s).`,
      });
      reload();
    });
  }

  function handleAnalyzeSprintPlan() {
    return runBusy('analyze', async () => {
      const res = await sprintService.analyzeSprintPlan(projectId);
      setNotice({
        variant: 'success',
        message: `AI Sprint Plan Analysis complete (Health Score: ${res.analysis?.overallHealthScore ?? '—'}/100). Issues remain advisory until approved.`,
      });
      reload();
    });
  }

  function handleApproveCompletePlan() {
    return runBusy('approve-plan', async () => {
      await sprintService.approveCompleteSprintPlan(projectId);
      setNotice({
        variant: 'success',
        message: 'Complete Sprint Plan approved! You can now start an eligible approved sprint.',
      });
      reload();
    });
  }

  async function handleStartSprint(sprint, confirmedOverride = false) {
    setError(null);
    setNotice(null);
    const overCapacity =
      (sprint.estimatedCapacityPoints > 0 &&
        sprint.totalStoryPoints > sprint.estimatedCapacityPoints) ||
      (sprint.estimatedCapacityHours > 0 &&
        sprint.plannedWorkloadHours > sprint.estimatedCapacityHours);

    if (overCapacity && !sprint.capacityWarningsReviewed && !confirmedOverride) {
      setCapacityConfirmSprint(sprint);
      return;
    }

    try {
      const res = await sprintService.startSprint(projectId, sprint._id, {
        acknowledgeCapacityWarnings: Boolean(sprint.capacityWarningsReviewed || confirmedOverride),
      });
      setCapacityConfirmSprint(null);
      setStartedInfo(res);
      setNotice({
        variant: 'success',
        message: `${sprint.code} (${sprint.name}) is now ACTIVE in Development!`,
      });
      navigate(`/projects/${projectId}/development?sprintId=${sprint._id}`);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleStartOrResumeDevelopment(confirmedOverride = false) {
    setError(null);
    setNotice(null);
    setBusyAction('start-dev');
    try {
      const res = activeSprint
        ? await lifecycleService.resumeDevelopment(projectId)
        : await lifecycleService.startDevelopment(projectId, {
            sprintId: eligibleApprovedSprint?._id || undefined,
            acknowledgeCapacityWarnings: Boolean(confirmedOverride),
          });
      setCapacityConfirmSprint(null);
      setStartedInfo(res);
      const targetSprintId = res?.sprint?._id || activeSprint?._id || eligibleApprovedSprint?._id || '';
      navigate(`/projects/${projectId}/development${targetSprintId ? `?sprintId=${targetSprintId}` : ''}`);
    } catch (err) {
      if (err.code === 'CAPACITY_WARNING_UNREVIEWED' && eligibleApprovedSprint) {
        setCapacityConfirmSprint({ ...eligibleApprovedSprint, viaStartDevelopment: true });
      } else {
        setError({ message: err.message, details: err.details || [] });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateManualSprint(e) {
    e.preventDefault();
    setError(null);
    setBusyAction('manual-sprint');
    try {
      await lifecycleService.createManualSprint(projectId, {
        name: manualSprintForm.name.trim(),
        goal: manualSprintForm.goal.trim(),
        durationWeeks: Number(manualSprintForm.durationWeeks) || 2,
        estimatedCapacityPoints: Number(manualSprintForm.estimatedCapacityPoints) || 20,
      });
      setManualSprintModalOpen(false);
      setManualSprintForm({ name: '', goal: '', durationWeeks: 2, estimatedCapacityPoints: 20 });
      setNotice({ variant: 'success', message: 'Manual sprint created cleanly.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMoveStory(userStoryId, fromSprintId, toSprintId) {
    setError(null);
    try {
      await sprintService.moveStoryBetweenSprints(projectId, {
        userStoryId,
        fromSprintId,
        toSprintId: toSprintId || null,
      });
      setNotice({ variant: 'success', message: 'User story moved and sprint metrics recalculated.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleApproveSprint(sprintId, action) {
    setError(null);
    try {
      await sprintService.approveSprint(projectId, sprintId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message: `Sprint ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleToggleCapacityReviewed(sprint) {
    setError(null);
    try {
      await sprintService.updateSprint(projectId, sprint._id, {
        capacityWarningsReviewed: !sprint.capacityWarningsReviewed,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleSaveSprintConfig(e) {
    e.preventDefault();
    setError(null);
    try {
      await sprintService.updateSprintPlanConfig(projectId, {
        totalSprints: Number(planConfigDraft.totalSprints),
        sprintDurationWeeks: Number(planConfigDraft.sprintDurationWeeks),
        estimatedProjectDuration: planConfigDraft.estimatedProjectDuration.trim(),
        suggestedSprintCapacityPoints: Number(planConfigDraft.suggestedSprintCapacityPoints),
        projectStartDate: planConfigDraft.projectStartDate || null,
        testingStrategy: planConfigDraft.testingStrategy.trim(),
      });
      setPlanConfigModalOpen(false);
      setNotice({ variant: 'success', message: 'Sprint plan configuration updated.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleSaveSprintEdit(e) {
    e.preventDefault();
    if (!editingSprint) return;
    setError(null);
    try {
      await sprintService.updateSprint(projectId, editingSprint._id, {
        name: sprintDraft.name.trim(),
        goal: sprintDraft.goal.trim(),
        durationWeeks: Number(sprintDraft.durationWeeks),
        relativeWindow: sprintDraft.relativeWindow.trim(),
        estimatedCapacityPoints: Number(sprintDraft.estimatedCapacityPoints),
        plannedStartDate: sprintDraft.plannedStartDate || null,
        plannedEndDate: sprintDraft.plannedEndDate || null,
      });
      setEditingSprint(null);
      setNotice({ variant: 'success', message: `Updated ${editingSprint.code}.` });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleSaveTask(taskId, payload) {
    if (taskId) {
      await sprintService.updateTask(projectId, taskId, payload);
      setNotice({ variant: 'success', message: 'Task updated and workload recalculated.' });
    } else {
      await sprintService.createManualTask(projectId, payload);
      setNotice({ variant: 'success', message: 'Manual task created.' });
    }
    reload();
  }

  async function handleSaveTaskEstimateOnly(taskId, estimatedHours) {
    await sprintService.updateTaskEstimate(projectId, taskId, estimatedHours);
    setNotice({ variant: 'success', message: 'Task effort estimate updated.' });
    reload();
  }

  async function handleQuickAssignTask(taskId, assigneeId) {
    setError(null);
    try {
      await sprintService.assignTask(projectId, taskId, {
        assigneeId: assigneeId || null,
      });
      setNotice({ variant: 'success', message: 'Task assignment updated.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleApproveTask(taskId, action) {
    setError(null);
    try {
      await sprintService.approveTask(projectId, taskId, action);
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleBulkApproveTasks(scope, action = 'approve') {
    setError(null);
    try {
      const updated = await sprintService.bulkApproveTasks(projectId, {
        taskIds: scope === 'selected' ? selectedTaskIds : [],
        sprintId: taskSprintFilter || undefined,
        scope,
        action,
      });
      setSelectedTaskIds([]);
      setNotice({
        variant: 'success',
        message: `${updated.length} task(s) ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleDeleteTask(task) {
    setError(null);
    try {
      await sprintService.deleteTask(projectId, task._id);
      setNotice({ variant: 'info', message: `Deleted task ${task.code}.` });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  function toggleSprintExpand(id) {
    setExpandedSprintIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleTaskSelected(id) {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  if (loading && !progress) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Sprint Planning & Task Allocation..." />
      </div>
    );
  }

  const activeSprint = sprints.find((s) => s.executionStatus === 'active');
  const eligibleApprovedSprint = sprints.find(
    (s) => s.executionStatus === 'planned' && s.approvalStatus === 'approved'
  );
  const hasApprovedTasks = tasks.some((t) => t.approvalStatus === 'approved');
  const canStartOrResumeDev =
    !isLocked &&
    canStartSprint &&
    (Boolean(activeSprint) || (Boolean(eligibleApprovedSprint) && hasApprovedTasks));

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="sprint-planning"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGeneratePlan ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setManualSprintModalOpen(true)}
                className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Manual Sprint
              </button>
            ) : null}

            {!isLocked && canGeneratePlan ? (
              sprints.length === 0 ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleGenerateSprintPlan}
                  className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {busyAction === 'plan' ? 'Generating Sprint Plan...' : 'Generate Sprint Plan with AI'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setRegenPlanModalOpen(true)}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#5ECBB0]" />
                  Regenerate Sprints
                </button>
              )
            ) : null}

          {!isLocked && sprints.length > 0 && canGenerateTasks ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleGenerateTasks(null)}
              className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busyAction === 'tasks' ? 'Generating Tasks...' : 'Generate Tasks with AI'}
            </button>
          ) : null}

          {!isLocked && tasks.length > 0 && canAssignTask ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleGenerateAllocations}
              className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Users className="h-3.5 w-3.5 text-[#67B8E3]" />
              {busyAction === 'allocations' ? 'Allocating...' : 'Recommend Task Allocations'}
            </button>
          ) : null}

          {!isLocked && sprints.length > 0 && canAnalyzeSprint ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleAnalyzeSprintPlan}
              className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Bot className="h-3.5 w-3.5 text-[#EE703F]" />
              {busyAction === 'analyze' ? 'Analyzing...' : 'Analyze Sprint Plan with AI'}
            </button>
          ) : null}

          {canApproveSprint && sprints.length > 0 ? (
            <button
              type="button"
              disabled={busyAction !== null || sprintPlan?.approvalStatus === 'approved'}
              onClick={handleApproveCompletePlan}
              className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" />
              {sprintPlan?.approvalStatus === 'approved'
                ? 'Sprint Plan Approved'
                : 'Approve Sprint Plan'}
            </button>
          ) : null}

          {canStartOrResumeDev ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleStartOrResumeDevelopment(false)}
              className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              {busyAction === 'start-dev'
                ? activeSprint
                  ? 'Resuming Development...'
                  : 'Starting Development...'
                : activeSprint
                ? 'Resume Development'
                : 'Start Development'}
            </button>
          ) : null}
          </div>
        }
      />

      {notice ? (
        <AlertBanner
          variant={notice.variant}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {error ? (
        <AlertBanner
          variant="error"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}

      {/* Active Sprint / Kanban Preparation Banner */}
      {(activeSprint || startedInfo) ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-[#77D9C1]">
              <Play className="h-4 w-4 text-[#5ECBB0]" />
              Active Sprint Started: {activeSprint?.code || startedInfo?.sprint?.code} —{' '}
              {activeSprint?.name || startedInfo?.sprint?.name}
            </p>
            <p className="mt-0.5 text-xs text-[#B7C3CA]">
              Sprint execution state and start date persisted.{' '}
              {(startedInfo?.unassignedTasksCount ?? summary.unassignedTasksCount ?? 0) > 0
                ? `${startedInfo?.unassignedTasksCount ?? summary.unassignedTasksCount} task(s) remain role-allocated without a registered member — assign them before or during Kanban execution.`
                : 'All active sprint tasks are assigned.'}{' '}
              Track column transitions, blockers, AC QA sign-off, and AI sprint health on the Kanban Board.
            </p>
          </div>
          <Link
            to={`/projects/${projectId}/development?sprintId=${activeSprint?._id || startedInfo?.sprint?._id || ''}`}
            className="tw-btn-mint inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Resume Development
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {isLocked ? (
        <EmptyState
          icon={Lock}
          title="Sprint Planning Stage Locked"
          description="Review and approve your Product Backlog first before generating AI Sprint Plans and Task Allocations."
          action={
            <Link
              to={`/projects/${projectId}/workflow/backlog`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Product Backlog
            </Link>
          }
        />
      ) : busyAction === 'plan' ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner
            size="lg"
            label="Generating AI Sprint Configuration, Team Capacity & Story Distribution..."
          />
        </div>
      ) : sprints.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No Sprint Plan Generated Yet"
          description="Automatically generate realistic Sprints, Team Capacity assumptions, and User Story distributions from your approved Product Backlog."
          action={
            canGeneratePlan ? (
              <button
                type="button"
                onClick={handleGenerateSprintPlan}
                className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                Generate Sprint Plan with AI
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* 7 Summary Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Planned Sprints
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F2F5F7]">
                {summary.totalPlannedSprints || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Est. Duration
              </p>
              <p className="tw-tabular mt-1.5 text-sm font-bold text-[#F69B78]">
                {summary.estimatedProjectDuration || '—'}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Backlog Points
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F2F5F7]">
                {summary.totalBacklogPoints || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Planned Stories
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#77D9C1]">
                {summary.plannedStoriesCount || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Generated Tasks
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#8FD0F0]">
                {summary.totalGeneratedTasks || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Team Size
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F2F5F7]">
                {summary.recommendedTeamSize || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Unplanned Backlog
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F4D078]">
                {summary.unplannedBacklogCount || 0}
              </p>
            </div>
          </div>

          {/* Oversized Stories Warning */}
          {(sprintPlan?.oversizedStoriesFlagged || []).length > 0 ? (
            <AlertBanner
              variant="warning"
              title="Oversized User Stories Flagged"
              message="Stories at 13+ points should be decomposed before committing to a sprint:"
              details={sprintPlan.oversizedStoriesFlagged.map((s) => ({
                field: `${s.code} (${s.storyPoints} pts)`,
                message: s.recommendation,
              }))}
            />
          ) : null}

          {/* Sprint Timeline / Roadmap Visualization */}
          <section className="tw-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F2F5F7]">
                  Sprint Roadmap &amp; Configuration
                </h2>
                <p className="mt-0.5 text-xs text-[#8796A0]">
                  {sprintPlan?.configurationRationale}
                </p>
              </div>
              {canManageSprint ? (
                <button
                  type="button"
                  onClick={() => {
                    setPlanConfigDraft({
                      totalSprints: sprintPlan?.totalSprints || sprints.length,
                      sprintDurationWeeks: sprintPlan?.sprintDurationWeeks || 2,
                      estimatedProjectDuration: sprintPlan?.estimatedProjectDuration || '',
                      suggestedSprintCapacityPoints:
                        sprintPlan?.suggestedSprintCapacityPoints || 20,
                      projectStartDate: sprintPlan?.projectStartDate
                        ? String(sprintPlan.projectStartDate).slice(0, 10)
                        : '',
                      testingStrategy: sprintPlan?.testingStrategy || '',
                    });
                    setPlanConfigModalOpen(true);
                  }}
                  className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Edit Configuration &amp; Start Date
                </button>
              ) : null}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sprints.map((sp) => {
                const startFmt = formatDateShort(sp.plannedStartDate);
                const endFmt = formatDateShort(sp.plannedEndDate);
                return (
                  <div
                    key={sp._id}
                    className={`rounded-xl border p-3.5 ${
                      sp.executionStatus === 'active'
                        ? 'border-[#5ECBB0]/40 bg-[#5ECBB0]/10'
                        : 'border-white/[0.08] bg-[#11171B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#77D9C1]">
                        {sp.code}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          SPRINT_EXECUTION_STATUS_CLASSES[sp.executionStatus] || ''
                        }`}
                      >
                        {SPRINT_EXECUTION_STATUS_LABELS[sp.executionStatus] || sp.executionStatus}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-[#F2F5F7]">{sp.name}</p>
                    <p className="tw-tabular mt-0.5 text-[11px] text-[#8796A0]">
                      {startFmt && endFmt ? `${startFmt} – ${endFmt}` : sp.relativeWindow || `${sp.durationWeeks} weeks`}
                    </p>
                    <div className="tw-tabular mt-2 flex items-center justify-between text-[11px] font-medium text-[#B7C3CA]">
                      <span>{(sp.assignedStories || []).length} stories</span>
                      <span>
                        {sp.totalStoryPoints}/{sp.estimatedCapacityPoints} pts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Team Capacity & Workload Balancing */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="tw-card p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2F5F7]">
                    <Users className="h-4 w-4 text-[#EE703F]" />
                    Team Capacity Analysis
                    {teamCapacity?.isProvisionalVelocity ? (
                      <span className="rounded-full border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                        Provisional Velocity
                      </span>
                    ) : null}
                  </h2>
                  <p className="tw-tabular mt-0.5 text-xs text-[#8796A0]">
                    {teamCapacity?.workingDaysPerSprint || 10} days/sprint &bull;{' '}
                    {teamCapacity?.workingHoursPerDay || 6}h/day &bull;{' '}
                    {teamCapacity?.ceremonyAndBufferPercent ?? 20}% reserved buffer
                  </p>
                </div>
                {canUpdateCapacity ? (
                  <button
                    type="button"
                    onClick={() => setCapacityModalOpen(true)}
                    className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Capacity
                  </button>
                ) : null}
              </div>

              <div className="tw-tabular mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="tw-card-inset p-2.5">
                  <p className="text-[11px] text-[#8796A0]">Net Dev Hours / Sprint</p>
                  <p className="mt-0.5 font-bold text-[#F69B78]">
                    {teamCapacity?.totalAvailableDevHoursPerSprint || 0}h
                  </p>
                </div>
                <div className="tw-card-inset p-2.5">
                  <p className="text-[11px] text-[#8796A0]">Ceremony Buffer</p>
                  <p className="mt-0.5 font-bold text-[#F2F5F7]">
                    {teamCapacity?.totalReservedBufferHours || 0}h
                  </p>
                </div>
                <div className="tw-card-inset p-2.5">
                  <p className="text-[11px] text-[#8796A0]">Story Point Cap</p>
                  <p className="mt-0.5 font-bold text-[#77D9C1]">
                    {teamCapacity?.assumedStoryPointsPerSprint || 0} pts
                  </p>
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 text-xs">
                {(teamCapacity?.roleCapacities || []).map((rc, i) => (
                  <li
                    key={i}
                    className="tw-card-inset flex items-center justify-between px-3 py-1.5"
                  >
                    <span className="font-medium text-[#E3EAEE]">
                      {rc.roleName} &times;{rc.headcount}{' '}
                      <span className="tw-tabular text-[11px] text-[#8796A0]">({rc.allocationPercent}%)</span>
                    </span>
                    <span className="tw-tabular font-mono font-semibold text-[#77D9C1]">
                      {rc.availableDevHoursPerSprint}h / sprint
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="tw-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2F5F7]">
                  <BarChart3 className="h-4 w-4 text-[#5ECBB0]" />
                  Workload Balancing
                </h2>
                <span className="tw-tabular text-xs font-semibold text-[#B7C3CA]">
                  Utilization:{' '}
                  {workload?.overall?.utilizationPercent !== null &&
                  workload?.overall?.utilizationPercent !== undefined
                    ? `${workload.overall.utilizationPercent}%`
                    : '—'}
                </span>
              </div>

              <div className="tw-tabular mt-3 grid grid-cols-4 gap-2 text-xs">
                <div className="tw-card-inset p-2.5">
                  <p className="text-[10px] text-[#8796A0]">Available</p>
                  <p className="font-bold text-[#F2F5F7]">
                    {workload?.overall?.totalAvailableHours || 0}h
                  </p>
                </div>
                <div className="tw-card-inset p-2.5">
                  <p className="text-[10px] text-[#8796A0]">Assigned</p>
                  <p className="font-bold text-[#8FD0F0]">
                    {workload?.overall?.totalAssignedHours || 0}h
                  </p>
                </div>
                <div className="tw-card-inset p-2.5">
                  <p className="text-[10px] text-[#8796A0]">Remaining</p>
                  <p className="font-bold text-[#77D9C1]">
                    {workload?.overall?.remainingHours || 0}h
                  </p>
                </div>
                <div className="tw-card-inset p-2.5">
                  <p className="text-[10px] text-[#8796A0]">Unassigned</p>
                  <p className="font-bold text-[#F4D078]">
                    {workload?.overall?.unassignedTasksCount || 0} tasks
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                {(workload?.roleWorkload || []).map((rw) => (
                  <div key={rw.roleName} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#E3EAEE]">{rw.roleName}</span>
                      <span
                        className={`tw-tabular font-mono text-[11px] font-semibold ${
                          rw.status === 'overloaded'
                            ? 'text-[#F4A69E]'
                            : rw.status === 'underutilized'
                              ? 'text-[#F4D078]'
                              : 'text-[#77D9C1]'
                        }`}
                      >
                        {rw.assignedHours}h / {rw.availableHours}h (
                        {rw.utilizationPercent !== null ? `${rw.utilizationPercent}%` : 'No cap'})
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full ${
                          rw.status === 'overloaded'
                            ? 'bg-[#E55B4D]'
                            : rw.status === 'underutilized'
                              ? 'bg-[#E8B84B]'
                              : 'bg-[#5ECBB0]'
                        }`}
                        style={{
                          width: `${Math.min(100, rw.utilizationPercent ?? 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {(workload?.recommendations || []).length > 0 ? (
                <div className="mt-3 rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-2.5 text-[11px] text-[#F4D078]">
                  <p className="font-semibold">Advisory Rebalancing Suggestions:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#F4D078]/90">
                    {workload.recommendations.slice(0, 3).map((r, i) => (
                      <li key={i}>{r.message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          </div>

          {/* AI Sprint Plan Analysis Panel */}
          <SprintAnalysisPanel
            analysis={sprintPlan?.latestAnalysis}
            canManage={canManageSprint}
            onUpdateIssueStatus={async (issueId, status) => {
              await sprintService.updateAnalysisIssueStatus(projectId, issueId, status);
              reload();
            }}
          />

          {/* Expandable Sprint Cards */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#F2F5F7]">
              Planned Sprints ({sprints.length})
            </h2>

            {sprints.map((sprint) => {
              const isExpanded = expandedSprintIds.includes(sprint._id);
              const sprintTasks = tasks.filter(
                (t) => String(t.sprintId?._id || t.sprintId) === String(sprint._id)
              );
              const sprintWork = (workload?.sprints || []).find(
                (w) => String(w.sprintId) === String(sprint._id)
              );
              const isOverCap =
                sprint.totalStoryPoints > sprint.estimatedCapacityPoints ||
                (sprint.estimatedCapacityHours > 0 &&
                  sprint.plannedWorkloadHours > sprint.estimatedCapacityHours);

              return (
                <div
                  key={sprint._id}
                  className="tw-card p-5"
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSprintExpand(sprint._id)}
                          className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                          {sprint.code}
                        </button>
                        <h3 className="text-base font-semibold text-[#F2F5F7]">{sprint.name}</h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            APPROVAL_STATUS_CLASSES[sprint.approvalStatus] || ''
                          }`}
                        >
                          {APPROVAL_STATUS_LABELS[sprint.approvalStatus] || sprint.approvalStatus}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            SPRINT_EXECUTION_STATUS_CLASSES[sprint.executionStatus] || ''
                          }`}
                        >
                          {SPRINT_EXECUTION_STATUS_LABELS[sprint.executionStatus] ||
                            sprint.executionStatus}
                        </span>
                        {isOverCap ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                            <AlertTriangle className="h-3 w-3" />
                            Capacity Warning
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1.5 text-xs text-[#8796A0]">{sprint.goal}</p>

                      <div className="tw-tabular mt-2 flex flex-wrap gap-3 text-[11px] font-medium text-[#8796A0]">
                        <span>
                          Window:{' '}
                          <strong className="text-[#E3EAEE]">
                            {sprint.plannedStartDate && sprint.plannedEndDate
                              ? `${formatDateShort(sprint.plannedStartDate)} – ${formatDateShort(sprint.plannedEndDate)}`
                              : sprint.relativeWindow || `${sprint.durationWeeks} weeks`}
                          </strong>
                        </span>
                        <span>
                          Points:{' '}
                          <strong className="text-[#F69B78]">
                            {sprint.totalStoryPoints}/{sprint.estimatedCapacityPoints}
                          </strong>
                        </span>
                        <span>
                          Tasks: <strong className="text-[#F2F5F7]">{sprintTasks.length}</strong>
                        </span>
                        <span>
                          Effort:{' '}
                          <strong className="text-[#77D9C1]">
                            {sprint.plannedWorkloadHours}h / {sprint.estimatedCapacityHours}h
                          </strong>{' '}
                          (
                          {sprintWork?.utilizationPercent !== null &&
                          sprintWork?.utilizationPercent !== undefined
                            ? `${sprintWork.utilizationPercent}%`
                            : '—'}
                          )
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canManageSprint ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSprint(sprint);
                            setSprintDraft({
                              name: sprint.name,
                              goal: sprint.goal,
                              durationWeeks: sprint.durationWeeks,
                              relativeWindow: sprint.relativeWindow || '',
                              estimatedCapacityPoints: sprint.estimatedCapacityPoints,
                              plannedStartDate: sprint.plannedStartDate
                                ? String(sprint.plannedStartDate).slice(0, 10)
                                : '',
                              plannedEndDate: sprint.plannedEndDate
                                ? String(sprint.plannedEndDate).slice(0, 10)
                                : '',
                            });
                          }}
                          className="tw-btn-secondary rounded-lg p-1.5"
                          title="Edit Sprint"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      {canGenerateTasks ? (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleGenerateTasks(sprint._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2.5 py-1.5 text-xs font-semibold text-[#F69B78] transition hover:bg-[#EE703F]/22"
                        >
                          <Sparkles className="h-3 w-3" />
                          Tasks
                        </button>
                      ) : null}

                      {canApproveSprint && sprint.approvalStatus !== 'approved' ? (
                        <button
                          type="button"
                          onClick={() => handleApproveSprint(sprint._id, 'approve')}
                          className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve Sprint
                        </button>
                      ) : null}

                      {canApproveSprint &&
                      sprint.approvalStatus === 'approved' &&
                      sprint.executionStatus === 'planned' ? (
                        <button
                          type="button"
                          onClick={() => handleApproveSprint(sprint._id, 'reject')}
                          className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                        >
                          <X className="h-3.5 w-3.5" />
                          Unapprove
                        </button>
                      ) : null}

                      {canStartSprint &&
                      sprint.approvalStatus === 'approved' &&
                      sprint.executionStatus === 'planned' ? (
                        <button
                          type="button"
                          onClick={() => handleStartSprint(sprint)}
                          className="tw-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start Sprint &amp; Open Kanban Board
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {isOverCap && canManageSprint && sprint.executionStatus === 'planned' ? (
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-3 py-1.5 text-xs text-[#F4D078]">
                      <input
                        type="checkbox"
                        checked={Boolean(sprint.capacityWarningsReviewed)}
                        onChange={() => handleToggleCapacityReviewed(sprint)}
                        className="accent-[#E8B84B]"
                      />
                      Acknowledge capacity warning for this sprint before starting
                    </label>
                  ) : null}

                  {isExpanded ? (
                    <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-4">
                      {sprint.planningRationale ? (
                        <p className="tw-card-inset p-2.5 text-xs text-[#B7C3CA]">
                          <strong className="text-[#F2F5F7]">Planning Rationale:</strong> {sprint.planningRationale}
                        </p>
                      ) : null}

                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
                        Assigned User Stories ({(sprint.assignedStories || []).length})
                      </h4>

                      {(sprint.assignedStories || []).map((assign) => {
                        const st = assign.userStoryId;
                        const stId = st?._id || st;
                        const stTasks = sprintTasks.filter(
                          (t) => String(t.userStoryId?._id || t.userStoryId) === String(stId)
                        );
                        return (
                          <div
                            key={stId}
                            className="tw-card-inset p-3"
                          >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <div>
                                <span className="font-mono text-xs font-bold text-[#77D9C1]">
                                  {st?.code}
                                </span>{' '}
                                <span className="text-xs font-semibold text-[#F2F5F7]">
                                  {st?.title}
                                </span>
                                <span className="tw-tabular ml-2 rounded border border-white/10 bg-[#171E23] px-1.5 py-0.5 text-[10px] font-bold text-[#B7C3CA]">
                                  {assign.storyPoints} pts
                                </span>
                                {assign.assignmentRationale ? (
                                  <p className="mt-1 text-[11px] text-[#8796A0]">
                                    {assign.assignmentRationale}
                                  </p>
                                ) : null}
                              </div>

                              {canManageSprint && sprint.executionStatus === 'planned' ? (
                                <select
                                  aria-label={`Move ${st?.code}`}
                                  value={sprint._id}
                                  onChange={(e) =>
                                    handleMoveStory(stId, sprint._id, e.target.value)
                                  }
                                  className="tw-input px-2 py-1 text-[11px] font-medium"
                                >
                                  {sprints
                                    .filter((spOpt) => spOpt.executionStatus === 'planned')
                                    .map((spOpt) => (
                                      <option key={spOpt._id} value={spOpt._id}>
                                        In {spOpt.code}
                                      </option>
                                    ))}
                                  <option value="">Move to Unplanned</option>
                                </select>
                              ) : null}
                            </div>

                            {stTasks.length > 0 ? (
                              <ul className="mt-2 space-y-1 border-l-2 border-[#EE703F]/35 pl-3 text-[11px]">
                                {stTasks.map((tk) => (
                                  <li
                                    key={tk._id}
                                    className="flex flex-wrap items-center justify-between gap-2 text-[#B7C3CA]"
                                  >
                                    <span>
                                      <strong className="font-mono text-[#F69B78]">
                                        {tk.code}
                                      </strong>{' '}
                                      {tk.title}
                                    </span>
                                    <span className="tw-tabular text-[#8796A0]">
                                      {tk.recommendedTeamRole} &bull;{' '}
                                      {tk.assigneeId?.name || 'Unassigned'} &bull;{' '}
                                      {tk.estimatedHours}h
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-2 text-[11px] text-[#F4D078]">
                                No tasks decomposed for this story yet.
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>

          {/* Unplanned / Deferred Backlog Items */}
          {unplannedItems.length > 0 ? (
            <section className="tw-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2F5F7]">
                <Layers className="h-4 w-4 text-[#E8B84B]" />
                Unplanned &amp; Deferred Backlog Items ({unplannedItems.length})
              </h2>
              <div className="mt-3 divide-y divide-white/[0.06]">
                {unplannedItems.map((item) => (
                  <div
                    key={item._id}
                    className="flex flex-col justify-between gap-2 py-2.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#77D9C1]">
                        {item.userStoryId?.code}
                      </span>{' '}
                      <span className="font-medium text-[#F2F5F7]">{item.title}</span>{' '}
                      <span className="tw-tabular ml-1 rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                        {item.priority} / {item.mvpClassification} / {item.estimatedStoryPoints} pts
                      </span>
                    </div>
                    {canManageSprint && sprints.some((s) => s.executionStatus === 'planned') ? (
                      <select
                        aria-label={`Assign ${item.userStoryId?.code} to sprint`}
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleMoveStory(item.userStoryId._id, null, e.target.value);
                          }
                        }}
                        className="tw-input px-2.5 py-1 text-xs"
                      >
                        <option value="">Assign to Sprint...</option>
                        {sprints
                          .filter((s) => s.executionStatus === 'planned')
                          .map((sp) => (
                            <option key={sp._id} value={sp._id}>
                              [{sp.code}] {sp.name}
                            </option>
                          ))}
                      </select>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Task Allocation Section */}
          <section className="tw-card space-y-4 p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="tw-tabular flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
                  <Clock className="h-5 w-5 text-[#67B8E3]" />
                  Task Allocation &amp; Breakdown ({filteredTasks.length})
                </h2>
                <p className="mt-0.5 text-xs text-[#8796A0]">
                  Role-based allocations remain &ldquo;Unassigned – Recommended Role&rdquo; until
                  mapped to registered project members.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canCreateTask ? (
                  <button
                    type="button"
                    onClick={() => setTaskModalState({ open: true, task: null })}
                    className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Task
                  </button>
                ) : null}
                {canApproveTask && selectedTaskIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApproveTasks('selected', 'approve')}
                    className="tw-btn-mint inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve Selected ({selectedTaskIds.length})
                  </button>
                ) : null}
                {canApproveTask &&
                tasks.some((t) => t.approvalStatus !== 'approved' || t.needsReview) ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApproveTasks('all_eligible', 'approve')}
                    className="tw-btn-mint inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve All Tasks
                  </button>
                ) : null}
              </div>
            </div>

            {/* Task Filters */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
              <select
                value={taskSprintFilter}
                onChange={(e) => setTaskSprintFilter(e.target.value)}
                aria-label="Filter tasks by Sprint"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Sprints</option>
                {sprints.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code}: {sp.name}
                  </option>
                ))}
              </select>

              <select
                value={taskRoleFilter}
                onChange={(e) => setTaskRoleFilter(e.target.value)}
                aria-label="Filter tasks by Role"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Roles</option>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <select
                value={taskAssigneeFilter}
                onChange={(e) => setTaskAssigneeFilter(e.target.value)}
                aria-label="Filter tasks by Assignee"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Assignees</option>
                <option value="unassigned">Unassigned Only</option>
                {members.map((m) => (
                  <option key={m.userId?._id || m._id} value={m.userId?._id || m.userId}>
                    {m.userId?.name}
                  </option>
                ))}
              </select>

              <select
                value={taskCategoryFilter}
                onChange={(e) => setTaskCategoryFilter(e.target.value)}
                aria-label="Filter tasks by Category"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Categories</option>
                {TASK_CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={taskPriorityFilter}
                onChange={(e) => setTaskPriorityFilter(e.target.value)}
                aria-label="Filter tasks by Priority"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Priorities</option>
                {TASK_PRIORITY_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>

              <select
                value={taskApprovalFilter}
                onChange={(e) => setTaskApprovalFilter(e.target.value)}
                aria-label="Filter tasks by Approval Status"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Approvals</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#11171B] px-3 py-1.5 text-xs font-medium text-[#B7C3CA] transition hover:border-white/20">
                <input
                  type="checkbox"
                  checked={unassignedOnly}
                  onChange={(e) => setUnassignedOnly(e.target.checked)}
                  className="accent-[#EE703F]"
                />
                Unassigned only
              </label>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="min-w-full divide-y divide-white/[0.08] text-left text-xs">
                <thead className="bg-[#11171B] text-[#8796A0]">
                  <tr>
                    {canApproveTask ? <th className="w-8 px-2.5 py-2.5" /> : null}
                    <th className="px-2.5 py-2.5 font-semibold">Task ID</th>
                    <th className="px-2.5 py-2.5 font-semibold">Task Title</th>
                    <th className="px-2.5 py-2.5 font-semibold">Sprint</th>
                    <th className="px-2.5 py-2.5 font-semibold">Story</th>
                    <th className="px-2.5 py-2.5 font-semibold">Category</th>
                    <th className="px-2.5 py-2.5 font-semibold">Recommended Role</th>
                    <th className="px-2.5 py-2.5 font-semibold">Actual Assignee</th>
                    <th className="px-2.5 py-2.5 font-semibold">Hours</th>
                    <th className="px-2.5 py-2.5 font-semibold">Priority</th>
                    <th className="px-2.5 py-2.5 font-semibold">Deps</th>
                    <th className="px-2.5 py-2.5 font-semibold">Status</th>
                    <th className="px-2.5 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] bg-[#171E23]">
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-8 text-center text-xs text-[#8796A0]">
                        {tasks.length === 0
                          ? 'Click "Generate Tasks with AI" to decompose sprint stories into tasks.'
                          : 'No tasks match the selected filters.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((task) => {
                      const assigneeId = task.assigneeId?._id || task.assigneeId || '';
                      return (
                        <tr key={task._id} className="align-top transition hover:bg-white/[0.02]">
                          {canApproveTask ? (
                            <td className="px-2.5 py-2.5">
                              <input
                                type="checkbox"
                                checked={selectedTaskIds.includes(task._id)}
                                onChange={() => toggleTaskSelected(task._id)}
                                aria-label={`Select ${task.code}`}
                                className="accent-[#EE703F]"
                              />
                            </td>
                          ) : null}
                          <td className="px-2.5 py-2.5 font-mono font-bold text-[#F2F5F7] whitespace-nowrap">
                            {task.code}
                          </td>
                          <td className="max-w-xs px-2.5 py-2.5">
                            <p className="font-semibold text-[#F2F5F7]">{task.title}</p>
                            {task.allocation?.assignmentRationale ? (
                              <p className="mt-0.5 text-[10px] text-[#8796A0]">
                                {task.allocation.assignmentRationale}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[#77D9C1] whitespace-nowrap">
                            {task.sprintId?.code || '—'}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[#B7C3CA] whitespace-nowrap">
                            {task.userStoryId?.code || '—'}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            <span className="rounded border border-white/10 bg-[#11171B] px-2 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                              {TASK_CATEGORY_LABELS[task.category] || task.category}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5 text-[#B7C3CA] whitespace-nowrap">
                            {task.recommendedTeamRole}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            {canAssignTask ? (
                              <select
                                aria-label={`Assign ${task.code}`}
                                value={assigneeId}
                                onChange={(e) => handleQuickAssignTask(task._id, e.target.value)}
                                className="tw-input px-2 py-1 text-[11px]"
                              >
                                <option value="">
                                  Unassigned – {task.recommendedTeamRole}
                                </option>
                                {members.map((m) => (
                                  <option
                                    key={m.userId?._id || m._id}
                                    value={m.userId?._id || m.userId}
                                  >
                                    {m.userId?.name}
                                  </option>
                                ))}
                              </select>
                            ) : task.assigneeId?.name ? (
                              <span className="font-medium text-[#F2F5F7]">
                                {task.assigneeId.name}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                                <UserPlus className="h-3 w-3" />
                                Unassigned – {task.recommendedTeamRole}
                              </span>
                            )}
                          </td>
                          <td className="tw-tabular px-2.5 py-2.5 font-mono font-bold text-[#F69B78] whitespace-nowrap">
                            {task.estimatedHours}h
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                TASK_PRIORITY_CLASSES[task.priority] || ''
                              }`}
                            >
                              {TASK_PRIORITY_LABELS[task.priority] || task.priority}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5">
                            {(task.dependencies || []).length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {task.dependencies.map((d, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono text-[10px] text-[#B7C3CA]"
                                  >
                                    <GitBranch className="h-2.5 w-2.5 text-[#66757F]" />
                                    {d.prerequisiteTaskId?.code || 'Task'}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[#66757F]">None</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <span
                                className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  APPROVAL_STATUS_CLASSES[task.approvalStatus] || ''
                                }`}
                              >
                                {APPROVAL_STATUS_LABELS[task.approvalStatus] || task.approvalStatus}
                              </span>
                              <span className="text-[10px] font-medium uppercase text-[#8796A0]">
                                {task.executionStatus === 'todo' ? 'To Do' : task.executionStatus}
                              </span>
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canUpdateTask || canEstimateTask ? (
                                <button
                                  type="button"
                                  onClick={() => setTaskModalState({ open: true, task })}
                                  className="tw-btn-secondary rounded-lg p-1"
                                  aria-label={`Edit ${task.code}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              {canApproveTask && task.approvalStatus !== 'approved' ? (
                                <button
                                  type="button"
                                  onClick={() => handleApproveTask(task._id, 'approve')}
                                  className="tw-btn-mint rounded-lg p-1"
                                  aria-label={`Approve ${task.code}`}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              {canDeleteTask ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task)}
                                  className="rounded-lg border border-white/10 bg-[#11171B] p-1 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                                  aria-label={`Delete ${task.code}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Modals */}
      {capacityModalOpen ? (
        <TeamCapacityModal
          key={teamCapacity?._id || 'cap'}
          isOpen={capacityModalOpen}
          onClose={() => setCapacityModalOpen(false)}
          teamCapacity={teamCapacity}
          onSave={async (payload) => {
            await sprintService.updateTeamCapacity(projectId, payload);
            setNotice({ variant: 'success', message: 'Team capacity assumptions saved.' });
            reload();
          }}
        />
      ) : null}

      {taskModalState.open ? (
        <TaskFormModal
          key={taskModalState.task?._id || 'new-task'}
          isOpen={taskModalState.open}
          onClose={() => setTaskModalState({ open: false, task: null })}
          task={taskModalState.task}
          sprints={sprints}
          allTasks={tasks}
          members={members}
          roleOptions={roleOptions}
          canFullEdit={canUpdateTask}
          canEstimateOnly={canEstimateTask}
          onSave={handleSaveTask}
          onSaveEstimateOnly={handleSaveTaskEstimateOnly}
        />
      ) : null}

      {planConfigModalOpen && planConfigDraft ? (
        <Modal
          isOpen={planConfigModalOpen}
          onClose={() => setPlanConfigModalOpen(false)}
          title="Edit Sprint Plan Configuration"
        >
          <form onSubmit={handleSaveSprintConfig} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Sprint Duration (Weeks)
                </label>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={planConfigDraft.sprintDurationWeeks}
                  onChange={(e) =>
                    setPlanConfigDraft((p) => ({ ...p, sprintDurationWeeks: e.target.value }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Suggested Capacity (Story Points)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={planConfigDraft.suggestedSprintCapacityPoints}
                  onChange={(e) =>
                    setPlanConfigDraft((p) => ({
                      ...p,
                      suggestedSprintCapacityPoints: e.target.value,
                    }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Estimated Project Duration
                </label>
                <input
                  type="text"
                  value={planConfigDraft.estimatedProjectDuration}
                  onChange={(e) =>
                    setPlanConfigDraft((p) => ({ ...p, estimatedProjectDuration: e.target.value }))
                  }
                  className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Confirmed Project Start Date (optional)
                </label>
                <input
                  type="date"
                  value={planConfigDraft.projectStartDate}
                  onChange={(e) =>
                    setPlanConfigDraft((p) => ({ ...p, projectStartDate: e.target.value }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Testing Strategy</label>
              <textarea
                rows={3}
                value={planConfigDraft.testingStrategy}
                onChange={(e) =>
                  setPlanConfigDraft((p) => ({ ...p, testingStrategy: e.target.value }))
                }
                className="tw-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setPlanConfigModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tw-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Save Configuration
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {editingSprint && sprintDraft ? (
        <Modal
          isOpen={Boolean(editingSprint)}
          onClose={() => setEditingSprint(null)}
          title={`Edit ${editingSprint.code}`}
        >
          <form onSubmit={handleSaveSprintEdit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Sprint Name</label>
              <input
                type="text"
                required
                value={sprintDraft.name}
                onChange={(e) => setSprintDraft((p) => ({ ...p, name: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Sprint Goal</label>
              <textarea
                rows={2}
                required
                value={sprintDraft.goal}
                onChange={(e) => setSprintDraft((p) => ({ ...p, goal: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Capacity (Story Points)
                </label>
                <input
                  type="number"
                  min={1}
                  value={sprintDraft.estimatedCapacityPoints}
                  onChange={(e) =>
                    setSprintDraft((p) => ({ ...p, estimatedCapacityPoints: e.target.value }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">
                  Relative Window
                </label>
                <input
                  type="text"
                  value={sprintDraft.relativeWindow}
                  onChange={(e) =>
                    setSprintDraft((p) => ({ ...p, relativeWindow: e.target.value }))
                  }
                  className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setEditingSprint(null)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tw-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Save Sprint
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="sprint-planning"
        nextLabel="Continue to Stage 9: Development"
      />

      {manualSprintModalOpen ? (
        <Modal
          isOpen={manualSprintModalOpen}
          onClose={() => setManualSprintModalOpen(false)}
          title="Create Manual Sprint"
          subtitle="Create a custom sprint manually without AI plan regeneration."
        >
          <form onSubmit={handleCreateManualSprint} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Sprint Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={manualSprintForm.name}
                onChange={(e) => setManualSprintForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Sprint 2: Payments & Notifications"
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Sprint Goal *</label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={manualSprintForm.goal}
                onChange={(e) => setManualSprintForm((p) => ({ ...p, goal: e.target.value }))}
                placeholder="Define the measurable iteration objective..."
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Duration (Weeks)</label>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={manualSprintForm.durationWeeks}
                  onChange={(e) =>
                    setManualSprintForm((p) => ({ ...p, durationWeeks: e.target.value }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Capacity (Points)</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={manualSprintForm.estimatedCapacityPoints}
                  onChange={(e) =>
                    setManualSprintForm((p) => ({ ...p, estimatedCapacityPoints: e.target.value }))
                  }
                  className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setManualSprintModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'manual-sprint'}
                className="tw-btn-primary rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {busyAction === 'manual-sprint' ? 'Creating...' : 'Create Sprint'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {capacityConfirmSprint ? (
        <ConfirmModal
          isOpen={Boolean(capacityConfirmSprint)}
          onClose={() => setCapacityConfirmSprint(null)}
          onConfirm={() =>
            capacityConfirmSprint.viaStartDevelopment
              ? handleStartOrResumeDevelopment(true)
              : handleStartSprint(capacityConfirmSprint, true)
          }
          variant="warning"
          title="Sprint Exceeds Recommended Capacity"
          message={`${capacityConfirmSprint.code} (${capacityConfirmSprint.totalStoryPoints} pts / ${capacityConfirmSprint.plannedWorkloadHours} hrs) exceeds recommended capacity (${capacityConfirmSprint.estimatedCapacityPoints} pts / ${capacityConfirmSprint.estimatedCapacityHours} hrs). Explicitly confirm capacity override to start this sprint anyway.`}
          confirmLabel="Acknowledge Override & Start Sprint"
        />
      ) : null}

      {regenPlanModalOpen ? (
        <ConfirmModal
          isOpen={regenPlanModalOpen}
          onClose={() => setRegenPlanModalOpen(false)}
          onConfirm={handleConfirmRegeneratePlan}
          title="Regenerate AI Sprint Plan"
          message="Approved and active sprints are always preserved. Choose how to handle unapproved sprints:"
          confirmLabel="Regenerate Sprint Plan"
        >
          <div className="space-y-2 text-left text-xs">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-[#B7C3CA]">
              <input
                type="radio"
                name="sprint-regen-mode"
                checked={regenMode === 'preserve_approved_and_edited'}
                onChange={() => setRegenMode('preserve_approved_and_edited')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Preserve approved &amp; manually edited sprints</strong> and regenerate only
                unedited draft sprints (Recommended)
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-2.5 text-[#F4D078]">
              <input
                type="radio"
                name="sprint-regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#E8B84B]"
              />
              <span>
                <strong>Replace unapproved sprints</strong> (keeps approved &amp; active sprints
                intact)
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}
    </div>
  );
}
