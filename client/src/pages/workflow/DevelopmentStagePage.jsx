import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Compass,
  Flame,
  GitBranch,
  History,
  Kanban,
  Layers,
  ListChecks,
  Lock,
  MessageSquare,
  Play,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  User,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import DevelopmentWorkspaceSection from '../../components/kanban/DevelopmentWorkspaceSection';
import TaskDetailPanel from '../../components/kanban/TaskDetailPanel';
import { useAuth } from '../../hooks/useAuth';
import { useProject } from '../../hooks/useProject';
import * as lifecycleService from '../../services/lifecycleService';
import * as workflowService from '../../services/workflowService';
import {
  AC_VERIFICATION_CLASSES,
  AC_VERIFICATION_LABELS,
  SPRINT_EXECUTION_STATUS_LABELS,
  STORY_DEVELOPMENT_STATUS_CLASSES,
  STORY_DEVELOPMENT_STATUS_LABELS,
  STORY_DEVELOPMENT_STATUS_OPTIONS,
  STORY_WORKFLOW_CLASSES,
  STORY_WORKFLOW_LABELS,
  TASK_EXECUTION_STATUS_CLASSES,
  TASK_EXECUTION_STATUS_LABELS,
  TASK_PRIORITY_CLASSES,
} from '../../utils/constants';

export default function DevelopmentStagePage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { activeProject, selectProject } = useProject();

  const urlSprintId = searchParams.get('sprintId') || '';
  const urlStoryId = searchParams.get('storyId') || '';

  const [progress, setProgress] = useState(null);
  const [devData, setDevData] = useState(null);
  const [selectedSprintId, setSelectedSprintId] = useState(urlSprintId);
  const [selectedStoryId, setSelectedStoryId] = useState(urlStoryId);
  const [storyDetail, setStoryDetail] = useState(null);
  const [storyActivities, setStoryActivities] = useState([]);

  const [activeView, setActiveView] = useState('stories'); // 'stories' | 'scaffold'
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [myStoriesOnly, setMyStoriesOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Story interaction state
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [newChecklistRequired, setNewChecklistRequired] = useState(true);
  const [noteContent, setNoteContent] = useState('');
  const [noteType, setNoteType] = useState('note');
  const [confirmDevComplete, setConfirmDevComplete] = useState(false);
  const [gitBranchDraft, setGitBranchDraft] = useState('');
  const [gitCommitDraft, setGitCommitDraft] = useState('');

  // Modal state for block / request changes / task panel
  const [reasonModal, setReasonModal] = useState(null); // { mode: 'block' | 'changes', story }
  const [reasonText, setReasonText] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedTaskInitialTab, setSelectedTaskInitialTab] = useState('overview');

  const permissions = useMemo(
    () =>
      activeProject?._id === projectId
        ? activeProject.permissions || activeProject.myPermissions || []
        : activeProject?.permissions || activeProject?.myPermissions || [],
    [activeProject, projectId]
  );

  const canManageDev = permissions.includes('development:manage');
  const canStartSprint = permissions.includes('sprint:start');

  const loadStoryDetail = useCallback(
    async (storyId) => {
      if (!storyId) {
        setStoryDetail(null);
        setStoryActivities([]);
        return;
      }
      setDetailLoading(true);
      try {
        const res = await lifecycleService.getStoryDevelopmentDetails(projectId, storyId);
        setStoryDetail(res.story);
        setStoryActivities(res.activities || []);
        setGitBranchDraft(res.story?.gitBranch || '');
        setGitCommitDraft(res.story?.gitCommitRef || '');
        setConfirmDevComplete(false);
      } catch (err) {
        setError({ message: err.message, details: err.details || [] });
      } finally {
        setDetailLoading(false);
      }
    },
    [projectId]
  );

  const loadAll = useCallback(
    async (sprintOverride = selectedSprintId) => {
      setLoading(true);
      setError(null);
      try {
        selectProject(projectId);
        const [prog, storiesRes] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          lifecycleService.getDevelopmentStories(projectId, sprintOverride || undefined),
        ]);
        setProgress(prog);
        setDevData(storiesRes);

        const resolvedSprintId = storiesRes?.selectedSprint?._id || '';
        if (resolvedSprintId && resolvedSprintId !== sprintOverride) {
          setSelectedSprintId(resolvedSprintId);
        }

        const list = storiesRes?.stories || [];
        const preferredStoryId =
          (urlStoryId && list.some((s) => String(s._id) === String(urlStoryId)) && urlStoryId) ||
          (selectedStoryId && list.some((s) => String(s._id) === String(selectedStoryId)) && selectedStoryId) ||
          storiesRes?.highestPriorityPendingStoryId ||
          list[0]?._id ||
          '';

        setSelectedStoryId(preferredStoryId);
        if (preferredStoryId) {
          await loadStoryDetail(preferredStoryId);
        } else {
          setStoryDetail(null);
          setStoryActivities([]);
        }
      } catch (err) {
        setError({ message: err.message, details: err.details || [] });
      } finally {
        setLoading(false);
      }
    },
    [projectId, selectedSprintId, selectedStoryId, urlStoryId, selectProject, loadStoryDetail]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        selectProject(projectId);
        const [prog, storiesRes] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          lifecycleService.getDevelopmentStories(projectId, urlSprintId || undefined),
        ]);
        if (!active) return;
        setProgress(prog);
        setDevData(storiesRes);

        const resolvedSprintId = storiesRes?.selectedSprint?._id || '';
        if (resolvedSprintId) setSelectedSprintId(resolvedSprintId);

        const list = storiesRes?.stories || [];
        const preferredStoryId =
          (urlStoryId && list.some((s) => String(s._id) === String(urlStoryId)) && urlStoryId) ||
          storiesRes?.highestPriorityPendingStoryId ||
          list[0]?._id ||
          '';
        setSelectedStoryId(preferredStoryId);

        if (preferredStoryId) {
          const detailRes = await lifecycleService.getStoryDevelopmentDetails(
            projectId,
            preferredStoryId
          );
          if (!active) return;
          setStoryDetail(detailRes.story);
          setStoryActivities(detailRes.activities || []);
          setGitBranchDraft(detailRes.story?.gitBranch || '');
          setGitCommitDraft(detailRes.story?.gitCommitRef || '');
        }
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [projectId, urlSprintId, urlStoryId, selectProject]);

  function handleSelectSprint(nextId) {
    setSelectedSprintId(nextId);
    setSelectedStoryId('');
    setSearchParams(nextId ? { sprintId: nextId } : {});
    loadAll(nextId);
  }

  function handleSelectStory(storyId) {
    setSelectedStoryId(storyId);
    loadStoryDetail(storyId);
  }

  async function refreshAfterMutation(storyIdToLoad = selectedStoryId) {
    const [prog, storiesRes] = await Promise.all([
      workflowService.getWorkflowProgress(projectId),
      lifecycleService.getDevelopmentStories(projectId, selectedSprintId || undefined),
    ]);
    setProgress(prog);
    setDevData(storiesRes);
    if (storyIdToLoad) {
      await loadStoryDetail(storyIdToLoad);
    }
  }

  async function handleStartSprintExecution() {
    setBusyAction('start-sprint');
    setError(null);
    setNotice(null);
    try {
      const res = await lifecycleService.startDevelopment(projectId, {
        sprintId: selectedSprintId || undefined,
      });
      setNotice({
        variant: 'success',
        message: `${res.sprint?.code || 'Sprint'} is now active for development.`,
      });
      await loadAll(res.sprint?._id || selectedSprintId);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStartStoryDevelopment(story) {
    setBusyAction(`start-${story._id}`);
    setError(null);
    setNotice(null);
    try {
      await lifecycleService.startStoryDevelopment(projectId, story._id, {
        expectedVersion: story.devVersion,
      });
      setNotice({
        variant: 'success',
        message: `Started development on ${story.code}: ${story.title}`,
      });
      setSelectedStoryId(story._id);
      await refreshAfterMutation(story._id);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStatusTransition(story, targetStatus, extra = {}) {
    setBusyAction(`status-${targetStatus}`);
    setError(null);
    setNotice(null);
    try {
      await lifecycleService.updateStoryDevelopmentStatus(projectId, story._id, {
        targetStatus,
        expectedVersion: story.devVersion,
        ...extra,
      });
      const label = STORY_DEVELOPMENT_STATUS_LABELS[targetStatus] || targetStatus;
      setNotice({
        variant: 'success',
        message:
          targetStatus === 'development_completed'
            ? `${story.code} marked Development Completed and moved to Testing / QA. Next highest-priority story is ready.`
            : `${story.code} updated to ${label}.`,
      });
      await refreshAfterMutation(story._id);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAssignDeveloper(story, developerId) {
    setBusyAction('assign');
    setError(null);
    try {
      await lifecycleService.assignStoryDeveloper(projectId, story._id, {
        developerId: developerId || null,
        expectedVersion: story.devVersion,
      });
      setNotice({ variant: 'success', message: `Developer assignment updated for ${story.code}.` });
      await refreshAfterMutation(story._id);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleChecklistAction(story, payload) {
    setBusyAction('checklist');
    setError(null);
    try {
      const res = await lifecycleService.updateStoryChecklist(projectId, story._id, {
        ...payload,
        expectedVersion: story.devVersion,
      });
      setStoryDetail(res.story);
      setStoryActivities(res.activities || []);
      const storiesRes = await lifecycleService.getDevelopmentStories(
        projectId,
        selectedSprintId || undefined
      );
      setDevData(storiesRes);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddChecklistItem(e) {
    e.preventDefault();
    if (!storyDetail || !newChecklistTitle.trim()) return;
    await handleChecklistAction(storyDetail, {
      action: 'add',
      title: newChecklistTitle.trim(),
      required: newChecklistRequired,
    });
    setNewChecklistTitle('');
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!storyDetail || !noteContent.trim()) return;
    setBusyAction('note');
    setError(null);
    try {
      const res = await lifecycleService.addStoryNote(projectId, storyDetail._id, {
        content: noteContent.trim(),
        noteType,
      });
      setStoryDetail(res.story);
      setStoryActivities(res.activities || []);
      setNoteContent('');
      setNotice({ variant: 'success', message: 'Implementation note recorded.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveGitMetadata() {
    if (!storyDetail) return;
    setBusyAction('git');
    setError(null);
    try {
      const res = await lifecycleService.updateStoryProgress(projectId, storyDetail._id, {
        gitBranch: gitBranchDraft,
        gitCommitRef: gitCommitDraft,
        expectedVersion: storyDetail.devVersion,
      });
      setStoryDetail(res.story);
      setStoryActivities(res.activities || []);
      setNotice({ variant: 'success', message: 'Git branch & commit reference saved.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmReasonModal(e) {
    e.preventDefault();
    if (!reasonModal) return;
    const { mode, story } = reasonModal;
    setReasonModal(null);
    if (mode === 'block') {
      await handleStatusTransition(story, 'blocked', { reason: reasonText.trim() });
    } else if (mode === 'changes') {
      await handleStatusTransition(story, 'in_progress', { reason: reasonText.trim() });
    }
    setReasonText('');
  }

  const stories = useMemo(() => devData?.stories || [], [devData]);
  const filteredStories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return stories.filter((s) => {
      if (statusFilter !== 'all' && s.developmentStatus !== statusFilter) return false;
      if (myStoriesOnly && String(s.assignedDeveloperId?._id || '') !== String(user?._id || '')) {
        return false;
      }
      if (q) {
        const hay = `${s.code} ${s.title} ${s.description} ${s.epic?.code || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stories, statusFilter, myStoriesOnly, user, searchTerm]);

  if (loading && !devData) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Development Workspace..." />
      </div>
    );
  }

  const selectedSprint = devData?.selectedSprint || null;
  const sprints = devData?.sprints || [];
  const members = devData?.members || [];
  const summary = devData?.summary || {};
  const counts = summary.statusCounts || {};
  const highestPending = devData?.highestPriorityPendingStory || null;
  const sprintIsActive = selectedSprint?.executionStatus === 'active';
  const sprintIsCompleted = selectedSprint?.executionStatus === 'completed';

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="development"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {sprints.length > 0 ? (
              <select
                aria-label="Select Sprint"
                value={selectedSprintId}
                onChange={(e) => handleSelectSprint(e.target.value)}
                className="tw-input px-3 py-2 text-xs font-semibold"
              >
                {sprints.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code}: {sp.name} ({SPRINT_EXECUTION_STATUS_LABELS[sp.executionStatus] || sp.executionStatus})
                  </option>
                ))}
              </select>
            ) : null}

            {canStartSprint && selectedSprint?.executionStatus === 'planned' && selectedSprint?.approvalStatus === 'approved' ? (
              <button
                type="button"
                disabled={busyAction === 'start-sprint'}
                onClick={handleStartSprintExecution}
                className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                {busyAction === 'start-sprint' ? 'Activating...' : 'Activate Sprint'}
              </button>
            ) : null}

            <Link
              to={`/projects/${projectId}/kanban${selectedSprintId ? `?sprintId=${selectedSprintId}` : ''}`}
              className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Kanban className="h-4 w-4 text-[#77D9C1]" />
              Open Kanban Board
            </Link>
          </div>
        }
      />

      {/* Workspace Mode Switcher */}
      <div className="tw-pill-group w-fit print:hidden">
        <button
          type="button"
          onClick={() => setActiveView('stories')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
            activeView === 'stories'
              ? 'bg-[#EE703F] text-[#0E1316]'
              : 'text-[#8796A0] hover:text-[#F2F5F7]'
          }`}
        >
          <Code2 className="h-4 w-4" />
          Story Development Queue ({stories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveView('scaffold')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
            activeView === 'scaffold'
              ? 'bg-[#EE703F] text-[#0E1316]'
              : 'text-[#8796A0] hover:text-[#F2F5F7]'
          }`}
        >
          <Layers className="h-4 w-4" />
          Architecture, Scaffold &amp; Modules
        </button>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Development Action Blocked"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}
      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}

      {activeView === 'scaffold' ? (
        <DevelopmentWorkspaceSection
          projectId={projectId}
          sprintId={selectedSprintId}
          permissions={permissions}
          onOpenTask={(taskItem, initialTab = 'overview') => {
            setSelectedTaskInitialTab(initialTab);
            setSelectedTask(taskItem);
          }}
          onWorkspaceChange={() => {
            workflowService.getWorkflowProgress(projectId).then(setProgress).catch(() => {});
          }}
        />
      ) : !selectedSprint ? (
        <EmptyState
          icon={Lock}
          title="No Sprint Assigned Yet"
          description="Plan and approve a sprint in Stage 8: Sprint Planning so prioritized user stories flow into the Development workspace."
          action={
            <Link
              to={`/projects/${projectId}/sprint-planning`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Sprint Planning
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <>
          {/* Sprint Development Overview */}
          <section className="rounded-2xl border border-[#EE703F]/30 bg-gradient-to-br from-[#231B18] via-[#171E23] to-[#142023] p-5 shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)]">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#EE703F] px-2 py-0.5 font-mono text-xs font-bold text-[#0E1316]">
                    {selectedSprint.code}
                  </span>
                  <h2 className="text-lg font-bold text-[#F2F5F7]">{selectedSprint.name}</h2>
                  <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#77D9C1]">
                    {selectedSprint.executionStatus}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#B7C3CA]">
                  {selectedSprint.goal || 'Implement prioritized sprint user stories through Code Review and QA.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  ['Stories', `${summary.totalStories || 0}`, `${counts.ready_for_development || 0} pending`],
                  ['In Progress', `${counts.in_progress || 0}`, `${counts.code_review || 0} in review`],
                  ['Dev Completed', `${counts.development_completed || 0}`, `${summary.developmentCompletionPercent || 0}%`],
                  ['Story Points', `${summary.devCompletedStoryPoints || 0}/${summary.totalStoryPoints || 0}`, 'Dev completed'],
                  ['Checklists', `${summary.completedChecklistItems || 0}/${summary.totalChecklistItems || 0}`, `${summary.checklistPercent || 0}% done`],
                ].map(([label, val, sub]) => (
                  <div key={label} className="rounded-xl border border-white/10 bg-[#11171B]/80 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8796A0]">{label}</p>
                    <p className="tw-tabular text-base font-bold text-[#F2F5F7]">{val}</p>
                    <p className="tw-tabular text-[10px] text-[#8796A0]">{sub}</p>
                  </div>
                ))}
              </div>
            </div>

            {!sprintIsActive && !sprintIsCompleted ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-4 py-2.5 text-xs text-[#F5D687]">
                <span>
                  This sprint is currently <strong>{selectedSprint.executionStatus}</strong>. Activate the sprint to start story development.
                </span>
                {canStartSprint ? (
                  <button
                    type="button"
                    disabled={busyAction === 'start-sprint'}
                    onClick={handleStartSprintExecution}
                    className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Activate Sprint Now
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Highest-Priority Pending Story Spotlight */}
          {highestPending ? (
            <section className="rounded-2xl border border-[#5ECBB0]/35 bg-[#13201E]/80 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#5ECBB0]/40 bg-[#5ECBB0]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#77D9C1]">
                      <Flame className="h-3.5 w-3.5" />
                      Highest-Priority Pending Story
                    </span>
                    <span className="font-mono text-xs font-bold text-[#F2F5F7]">{highestPending.code}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        TASK_PRIORITY_CLASSES[highestPending.normalizedPriority] || ''
                      }`}
                    >
                      {highestPending.priorityLabel} ({highestPending.moscowLabel})
                    </span>
                    <span className="tw-tabular rounded-full border border-white/10 bg-[#11171B] px-2 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                      {highestPending.storyPoints} pts
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#F2F5F7]">{highestPending.title}</h3>
                  <p className="text-xs text-[#B7C3CA]">{highestPending.description}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectStory(highestPending._id)}
                    className="tw-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    Inspect Details
                  </button>
                  {canManageDev && sprintIsActive ? (
                    <button
                      type="button"
                      disabled={busyAction === `start-${highestPending._id}`}
                      onClick={() => handleStartStoryDevelopment(highestPending)}
                      className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {busyAction === `start-${highestPending._id}` ? 'Starting...' : 'Start Development'}
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {/* Main Split Workspace: Story Queue + Dedicated Story Details Panel */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Priority-Based Story Queue */}
            <section className="tw-card space-y-3 p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F2F5F7]">
                  Priority Development Queue ({filteredStories.length})
                </h3>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#B7C3CA]">
                  <input
                    type="checkbox"
                    checked={myStoriesOnly}
                    onChange={(e) => setMyStoriesOnly(e.target.checked)}
                    className="accent-[#EE703F]"
                  />
                  My Stories
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#66757F]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search US code or title..."
                    className="tw-input w-full py-1.5 pl-8 pr-2.5 text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter stories by development status"
                  className="tw-input px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All Statuses</option>
                  {STORY_DEVELOPMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {filteredStories.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-[#8796A0]">
                  No sprint user stories match the current filters.
                </p>
              ) : (
                <div className="max-h-[760px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredStories.map((story) => {
                    const isSelected = String(story._id) === String(selectedStoryId);
                    return (
                      <div
                        key={story._id}
                        onClick={() => handleSelectStory(story._id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleSelectStory(story._id);
                        }}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          isSelected
                            ? 'border-[#EE703F]/60 bg-[#231B18]/80 ring-1 ring-[#EE703F]/35'
                            : story.isHighestPriorityPending
                              ? 'border-[#5ECBB0]/40 bg-[#14201E]/70 hover:border-[#5ECBB0]/70'
                              : 'border-white/[0.08] bg-[#171E23] hover:border-white/20'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#77D9C1]">
                              {story.code}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                TASK_PRIORITY_CLASSES[story.normalizedPriority] || ''
                              }`}
                            >
                              {story.priorityLabel}
                            </span>
                            {story.isHighestPriorityPending ? (
                              <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/15 px-2 py-0.5 text-[10px] font-bold text-[#77D9C1]">
                                Next Up
                              </span>
                            ) : null}
                          </div>

                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              STORY_DEVELOPMENT_STATUS_CLASSES[story.developmentStatus] || ''
                            }`}
                          >
                            {STORY_DEVELOPMENT_STATUS_LABELS[story.developmentStatus] || story.developmentStatus}
                          </span>
                        </div>

                        <h4 className="mt-1.5 text-xs font-bold text-[#F2F5F7]">{story.title}</h4>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8796A0]">
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {story.assignedDeveloperId?.name || 'Unassigned'}
                          </span>
                          <span className="tw-tabular">
                            {story.storyPoints} pts · Checklist {story.checklistStats?.completed || 0}/
                            {story.checklistStats?.total || 0}
                          </span>
                        </div>

                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#5ECBB0] to-[#EE703F]"
                            style={{ width: `${story.developmentProgressPercent || 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Dedicated Story Details & Implementation Controls */}
            <section className="tw-card p-5 lg:col-span-7">
              {detailLoading ? (
                <div className="flex justify-center py-16">
                  <Spinner size="md" label="Loading story development panel..." />
                </div>
              ) : !storyDetail ? (
                <EmptyState
                  icon={Compass}
                  title="Select a User Story"
                  description="Choose a prioritized user story from the queue to inspect acceptance criteria, assign a developer, update the checklist, and track development."
                />
              ) : (
                <div className="space-y-5">
                  {/* Header + Workflow Actions */}
                  <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#EE703F]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#F7966F]">
                          {storyDetail.code}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            TASK_PRIORITY_CLASSES[storyDetail.normalizedPriority] || ''
                          }`}
                        >
                          {storyDetail.priorityLabel} ({storyDetail.moscowLabel})
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STORY_DEVELOPMENT_STATUS_CLASSES[storyDetail.developmentStatus] || ''
                          }`}
                        >
                          {STORY_DEVELOPMENT_STATUS_LABELS[storyDetail.developmentStatus]}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STORY_WORKFLOW_CLASSES[storyDetail.workflowStatus] || ''
                          }`}
                        >
                          Board: {STORY_WORKFLOW_LABELS[storyDetail.workflowStatus]}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-[#F2F5F7]">{storyDetail.title}</h2>
                      <p className="text-xs leading-relaxed text-[#B7C3CA]">{storyDetail.description}</p>
                      <div className="tw-tabular flex flex-wrap gap-3 pt-1 text-[11px] text-[#8796A0]">
                        <span>Epic: <strong className="text-[#F2F5F7]">{storyDetail.epic?.code || '—'}</strong></span>
                        <span>Sprint: <strong className="text-[#F2F5F7]">{storyDetail.sprint?.code || 'Backlog'}</strong></span>
                        <span>Effort: <strong className="text-[#F2F5F7]">{storyDetail.estimatedEffort?.storyPoints || 0} pts ({storyDetail.estimatedEffort?.totalActualHours || 0}/{storyDetail.estimatedEffort?.totalEstimatedHours || 0}h)</strong></span>
                      </div>
                    </div>

                    {canManageDev && !sprintIsCompleted ? (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {storyDetail.developmentStatus === 'ready_for_development' ? (
                          <button
                            type="button"
                            disabled={!sprintIsActive || busyAction === `start-${storyDetail._id}`}
                            onClick={() => handleStartStoryDevelopment(storyDetail)}
                            className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Start Development
                          </button>
                        ) : null}

                        {storyDetail.developmentStatus === 'in_progress' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => handleStatusTransition(storyDetail, 'code_review')}
                              className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Submit for Code Review
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => setReasonModal({ mode: 'block', story: storyDetail })}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-3 py-2 text-xs font-semibold text-[#F4A69E] hover:bg-[#E55B4D]/25"
                            >
                              <AlertOctagon className="h-3.5 w-3.5" />
                              Block
                            </button>
                          </>
                        ) : null}

                        {storyDetail.developmentStatus === 'code_review' ? (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => setReasonModal({ mode: 'changes', story: storyDetail })}
                            className="tw-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
                          >
                            Request Changes
                          </button>
                        ) : null}

                        {storyDetail.developmentStatus === 'blocked' ? (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              handleStatusTransition(storyDetail, 'in_progress', {
                                reason: 'Blocker resolved',
                              })
                            }
                            className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                          >
                            Unblock &amp; Resume
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {/* Code Review -> Development Completed Confirmation Gate */}
                  {storyDetail.developmentStatus === 'code_review' && canManageDev && !sprintIsCompleted ? (
                    <div className="rounded-xl border border-[#E8B84B]/35 bg-[#211E16] p-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-[#F2CA6B]">
                            <ShieldCheck className="h-4 w-4" />
                            Code Review &amp; Development Completion Confirmation
                          </p>
                          <p className="text-[11px] text-[#B7C3CA]">
                            {storyDetail.checklistStats?.requiredComplete
                              ? 'All required checklist items are complete. Confirm code review approval to mark Development Completed and advance to Testing / QA.'
                              : 'Complete all required development checklist items below before confirming Development Completed.'}
                          </p>
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#F2F5F7]">
                            <input
                              type="checkbox"
                              checked={confirmDevComplete}
                              onChange={(e) => setConfirmDevComplete(e.target.checked)}
                              className="accent-[#5ECBB0]"
                            />
                            I confirm implementation and code review are verified complete.
                          </label>
                        </div>

                        <button
                          type="button"
                          disabled={
                            !confirmDevComplete ||
                            !storyDetail.checklistStats?.requiredComplete ||
                            busyAction === 'status-development_completed'
                          }
                          onClick={() =>
                            handleStatusTransition(storyDetail, 'development_completed', {
                              confirmDevelopmentCompleted: true,
                            })
                          }
                          className="tw-btn-mint inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark Development Completed
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {storyDetail.developmentStatus === 'development_completed' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#5ECBB0]/35 bg-[#13201E] p-3.5 text-xs text-[#77D9C1]">
                      <span className="flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="h-4 w-4" />
                        Development Completed — Current Board Stage: {STORY_WORKFLOW_LABELS[storyDetail.workflowStatus]}
                      </span>
                      <Link
                        to={`/projects/${projectId}/testing`}
                        className="inline-flex items-center gap-1 font-bold underline hover:text-white"
                      >
                        Go to Testing / QA
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : null}

                  {/* Developer Assignment & Git Metadata */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="tw-card-inset p-3">
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#8796A0]">
                        Assigned Developer
                      </label>
                      <select
                        aria-label="Assign Developer"
                        disabled={!canManageDev || sprintIsCompleted}
                        value={storyDetail.assignedDeveloperId?._id || ''}
                        onChange={(e) => handleAssignDeveloper(storyDetail, e.target.value)}
                        className="tw-input mt-1.5 w-full px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.name} ({m.role.replace(/_/g, ' ')})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="tw-card-inset p-3 sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#8796A0]">
                        Git Branch &amp; Commit Reference
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-white/12 bg-[#11171B] px-2.5 py-1">
                          <GitBranch className="h-3.5 w-3.5 text-[#66757F]" />
                          <input
                            type="text"
                            disabled={!canManageDev}
                            value={gitBranchDraft}
                            onChange={(e) => setGitBranchDraft(e.target.value)}
                            placeholder="feat/us-001-implementation"
                            className="w-full bg-transparent font-mono text-xs text-[#F2F5F7] focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          disabled={!canManageDev}
                          value={gitCommitDraft}
                          onChange={(e) => setGitCommitDraft(e.target.value)}
                          placeholder="Commit / PR"
                          className="tw-input w-28 px-2.5 py-1 font-mono text-xs"
                        />
                        {canManageDev ? (
                          <button
                            type="button"
                            disabled={busyAction === 'git'}
                            onClick={handleSaveGitMetadata}
                            className="tw-btn-secondary rounded-lg px-2.5 py-1 text-xs font-semibold"
                          >
                            Save
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Acceptance Criteria */}
                  <div className="tw-card-inset space-y-2 p-4">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
                      <ClipboardCheck className="h-3.5 w-3.5 text-[#77D9C1]" />
                      Acceptance Criteria ({storyDetail.acceptanceCriteria?.length || 0})
                    </h3>
                    {(storyDetail.acceptanceCriteria || []).length === 0 ? (
                      <p className="text-xs text-[#8796A0]">No acceptance criteria linked.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {storyDetail.acceptanceCriteria.map((ac) => (
                          <div
                            key={ac._id}
                            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5 text-xs"
                          >
                            <div className="space-y-0.5">
                              <p className="font-semibold text-[#F2F5F7]">
                                <span className="font-mono text-[#77D9C1]">{ac.code}</span>: {ac.title}
                              </p>
                              <p className="text-[11px] text-[#8796A0]">
                                Given {ac.given} · When {ac.when} · Then {ac.then}
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                AC_VERIFICATION_CLASSES[ac.verificationStatus || 'pending'] || ''
                              }`}
                            >
                              {AC_VERIFICATION_LABELS[ac.verificationStatus || 'pending']}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Development Task Checklist */}
                  <div className="tw-card-inset space-y-2.5 p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
                        <ListChecks className="h-3.5 w-3.5 text-[#EE703F]" />
                        Development Checklist ({storyDetail.checklistStats?.completed || 0}/
                        {storyDetail.checklistStats?.total || 0})
                      </h3>
                      <span className="tw-tabular text-xs font-semibold text-[#77D9C1]">
                        {storyDetail.developmentProgressPercent || 0}%
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {(storyDetail.implementationChecklist || []).map((item, idx) => (
                        <div
                          key={item._id || idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#171E23] px-3 py-2 text-xs"
                        >
                          <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={!canManageDev || sprintIsCompleted || !item._id}
                              checked={Boolean(item.completed)}
                              onChange={() =>
                                item._id &&
                                handleChecklistAction(storyDetail, {
                                  action: 'toggle',
                                  itemId: item._id,
                                  completed: !item.completed,
                                })
                              }
                              className="accent-[#5ECBB0]"
                            />
                            <span className={item.completed ? 'line-through text-[#66757F]' : 'text-[#F2F5F7]'}>
                              {item.title}
                            </span>
                          </label>
                          <div className="flex items-center gap-1.5">
                            {item.required !== false ? (
                              <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#8796A0]">
                                Required
                              </span>
                            ) : null}
                            {canManageDev && item._id && !sprintIsCompleted ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleChecklistAction(storyDetail, {
                                    action: 'remove',
                                    itemId: item._id,
                                  })
                                }
                                className="rounded p-1 text-[#66757F] hover:bg-white/[0.06] hover:text-[#F38074]"
                                title="Remove item"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>

                    {canManageDev && !sprintIsCompleted ? (
                      <form onSubmit={handleAddChecklistItem} className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={newChecklistTitle}
                          onChange={(e) => setNewChecklistTitle(e.target.value)}
                          placeholder="Add implementation task item..."
                          className="tw-input flex-1 px-3 py-1.5 text-xs"
                        />
                        <label className="inline-flex items-center gap-1 text-[11px] text-[#B7C3CA]">
                          <input
                            type="checkbox"
                            checked={newChecklistRequired}
                            onChange={(e) => setNewChecklistRequired(e.target.checked)}
                            className="accent-[#EE703F]"
                          />
                          Required
                        </label>
                        <button
                          type="submit"
                          disabled={busyAction === 'checklist' || !newChecklistTitle.trim()}
                          className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </form>
                    ) : null}
                  </div>

                  {/* Linked Sprint Tasks & AI Dev Tools */}
                  {(storyDetail.tasks || []).length > 0 ? (
                    <div className="tw-card-inset space-y-2 p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
                        Linked Engineering Tasks ({storyDetail.tasks.length})
                      </h3>
                      <div className="space-y-2">
                        {storyDetail.tasks.map((task) => (
                          <div
                            key={task._id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5 text-xs"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-[#F7966F]">{task.code}</span>
                                <span className="font-semibold text-[#F2F5F7]">{task.title}</span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    TASK_EXECUTION_STATUS_CLASSES[task.executionStatus] || ''
                                  }`}
                                >
                                  {TASK_EXECUTION_STATUS_LABELS[task.executionStatus] || task.executionStatus}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#8796A0]">
                                Assignee: {task.assigneeId?.name || 'Unassigned'} · {task.actualHours || 0}/
                                {task.estimatedHours}h
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTaskInitialTab('guide');
                                  setSelectedTask(task);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EE703F]/35 bg-[#EE703F]/14 px-2 py-1 text-[11px] font-semibold text-[#F7966F]"
                              >
                                <Bot className="h-3 w-3" />
                                AI Guide
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTaskInitialTab('prompt');
                                  setSelectedTask(task);
                                }}
                                className="tw-btn-secondary inline-flex items-center gap-1 px-2 py-1 text-[11px]"
                              >
                                <Terminal className="h-3 w-3" />
                                Prompt
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTaskInitialTab('overview');
                                  setSelectedTask(task);
                                }}
                                className="tw-btn-primary px-2.5 py-1 text-[11px]"
                              >
                                Open
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Implementation Notes & Comments */}
                  <div className="tw-card-inset space-y-3 p-4">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
                      <MessageSquare className="h-3.5 w-3.5 text-[#67B8E3]" />
                      Implementation Notes &amp; Comments ({storyDetail.implementationNotes?.length || 0})
                    </h3>

                    {canManageDev ? (
                      <form onSubmit={handleAddNote} className="space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={noteType}
                            onChange={(e) => setNoteType(e.target.value)}
                            className="tw-input px-2.5 py-1.5 text-xs"
                          >
                            <option value="note">Implementation Note</option>
                            <option value="comment">Developer Comment</option>
                            <option value="review">Code Review Note</option>
                            <option value="blocker">Blocker Note</option>
                          </select>
                          <input
                            type="text"
                            value={noteContent}
                            onChange={(e) => setNoteContent(e.target.value)}
                            placeholder="Record implementation decisions, PR links, or notes..."
                            className="tw-input flex-1 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={busyAction === 'note' || !noteContent.trim()}
                            className="tw-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            Add Note
                          </button>
                        </div>
                      </form>
                    ) : null}

                    {(storyDetail.implementationNotes || []).length === 0 ? (
                      <p className="text-xs text-[#8796A0]">No implementation notes yet.</p>
                    ) : (
                      <div className="max-h-48 space-y-2 overflow-y-auto">
                        {[...(storyDetail.implementationNotes || [])].reverse().map((note) => (
                          <div
                            key={note._id}
                            className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] text-[#8796A0]">
                              <span className="font-semibold text-[#F2F5F7]">
                                {note.authorName || 'Developer'} · <span className="uppercase text-[#77D9C1]">{note.noteType}</span>
                              </span>
                              <span>{new Date(note.createdAt).toLocaleString()}</span>
                            </div>
                            <p className="mt-1 text-[#B7C3CA]">{note.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Story Activity History */}
                  <div className="tw-card-inset space-y-2 p-4">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
                      <History className="h-3.5 w-3.5 text-[#E8B84B]" />
                      Activity History ({storyActivities.length})
                    </h3>
                    {storyActivities.length === 0 ? (
                      <p className="text-xs text-[#8796A0]">No activity recorded yet.</p>
                    ) : (
                      <div className="max-h-44 space-y-1.5 overflow-y-auto text-xs">
                        {storyActivities.map((act) => (
                          <div
                            key={act._id}
                            className="flex items-start justify-between gap-2 rounded-lg border border-white/[0.05] bg-[#171E23] px-2.5 py-1.5"
                          >
                            <div>
                              <p className="text-[#F2F5F7]">{act.summary}</p>
                              {act.reason ? (
                                <p className="text-[11px] text-[#8796A0]">Note: {act.reason}</p>
                              ) : null}
                            </div>
                            <span className="shrink-0 text-[10px] text-[#66757F]">
                              {act.actorId?.name || 'User'} · {new Date(act.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Task Details Drawer for linked tasks */}
      {selectedTask ? (
        <TaskDetailPanel
          key={`${selectedTask._id}-${selectedTaskInitialTab}`}
          isOpen={Boolean(selectedTask)}
          projectId={projectId}
          task={selectedTask}
          members={members}
          isReadOnly={sprintIsCompleted}
          permissions={permissions}
          initialTab={selectedTaskInitialTab}
          onClose={() => {
            setSelectedTask(null);
            setSelectedTaskInitialTab('overview');
          }}
          onBoardRefresh={() => refreshAfterMutation(selectedStoryId)}
        />
      ) : null}

      {/* Reason Modal for Block / Request Changes */}
      <Modal
        isOpen={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={
          reasonModal?.mode === 'block'
            ? `Block ${reasonModal?.story?.code || ''}`
            : `Request Changes on ${reasonModal?.story?.code || ''}`
        }
        subtitle="Provide a clear reason so the team can resolve it quickly."
      >
        <form onSubmit={handleConfirmReasonModal} className="space-y-4">
          <textarea
            rows={3}
            required
            minLength={3}
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Describe the blocker or required review changes..."
            className="tw-input w-full px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReasonModal(null)}
              className="tw-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="tw-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">
              Confirm
            </button>
          </div>
        </form>
      </Modal>

      <PreviousNextNavigation projectId={projectId} currentStage="development" />
    </div>
  );
}
