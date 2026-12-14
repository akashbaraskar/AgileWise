import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bot,
  CalendarRange,
  CheckCircle2,
  Code2,
  FolderTree,
  GitBranch,
  Layers,
  ListChecks,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
} from 'lucide-react';
import AlertBanner from '../AlertBanner';
import Spinner from '../Spinner';
import TeamWorkloadSection from './TeamWorkloadSection';
import * as lifecycleService from '../../services/lifecycleService';
import {
  AC_VERIFICATION_CLASSES,
  AC_VERIFICATION_LABELS,
  TASK_CODE_STATUS_OPTIONS,
  TASK_EXECUTION_STATUS_CLASSES,
  TASK_EXECUTION_STATUS_LABELS,
  TASK_PRIORITY_CLASSES,
} from '../../utils/constants';

export default function DevelopmentWorkspaceSection({
  projectId,
  sprintId = '',
  permissions = [],
  refreshKey = 0,
  onWorkspaceChange,
  onOpenTask,
  onSwitchToKanban,
}) {
  const [workspaceData, setWorkspaceData] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [selectedFilePath, setSelectedFilePath] = useState('');
  const [fileDraft, setFileDraft] = useState('');

  const canManage = permissions.includes('development:manage');
  const canComplete = permissions.includes('development:complete');

  const onWorkspaceChangeRef = useRef(onWorkspaceChange);
  useEffect(() => {
    onWorkspaceChangeRef.current = onWorkspaceChange;
  }, [onWorkspaceChange]);

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await lifecycleService.getDevelopmentWorkspace(projectId, sprintId || undefined);
      setError(null);
      setWorkspaceData(res);
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
      if (res.workspace?.scaffoldFiles?.length > 0) {
        setSelectedFilePath((prev) => {
          if (prev) return prev;
          setFileDraft(res.workspace.scaffoldFiles[0].content || '');
          return res.workspace.scaffoldFiles[0].path;
        });
      }
      if (onWorkspaceChangeRef.current) onWorkspaceChangeRef.current(res);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setLoading(false);
    }
  }, [projectId, sprintId]);

  useEffect(() => {
    let cancelled = false;
    async function fetchOnMount() {
      try {
        const res = await lifecycleService.getDevelopmentWorkspace(
          projectId,
          sprintId || undefined
        );
        if (cancelled) return;
        setError(null);
        setWorkspaceData(res);
        setWorkspace(res.workspace);
        setReadiness(res.readiness);
        if (res.workspace?.scaffoldFiles?.length > 0) {
          setSelectedFilePath((prev) => {
            if (prev) return prev;
            setFileDraft(res.workspace.scaffoldFiles[0].content || '');
            return res.workspace.scaffoldFiles[0].path;
          });
        }
        if (onWorkspaceChangeRef.current) onWorkspaceChangeRef.current(res);
      } catch (err) {
        if (!cancelled) {
          setError({ message: err.message, details: err.details || [] });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    fetchOnMount();
    return () => {
      cancelled = true;
    };
  }, [projectId, sprintId, refreshKey]);

  function handleSelectFile(file) {
    setSelectedFilePath(file.path);
    setFileDraft(file.content || '');
  }

  async function handleInitialize(forceResync = false) {
    setBusy('init');
    setError(null);
    setNotice(null);
    try {
      const res = await lifecycleService.initializeDevelopmentWorkspace(projectId, { forceResync });
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
      if (res.workspace?.scaffoldFiles?.length > 0) {
        setSelectedFilePath(res.workspace.scaffoldFiles[0].path);
        setFileDraft(res.workspace.scaffoldFiles[0].content || '');
      }
      setNotice({
        variant: 'success',
        message: 'Project directory, starter modules, and repository config synced with Stage 2 stack.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveFile() {
    if (!selectedFilePath) return;
    setBusy('save-file');
    setError(null);
    try {
      const res = await lifecycleService.updateDevelopmentWorkspace(projectId, {
        file: { path: selectedFilePath, content: fileDraft },
      });
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
      setNotice({ variant: 'success', message: `Saved ${selectedFilePath}.` });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleFlag(field, value) {
    setBusy(field);
    setError(null);
    try {
      const res = await lifecycleService.updateDevelopmentWorkspace(projectId, { [field]: value });
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleModuleUpdate(moduleId, updates) {
    setBusy(`mod-${moduleId}`);
    setError(null);
    try {
      const res = await lifecycleService.updateDevelopmentModule(projectId, moduleId, updates);
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleValidateBuild() {
    setBusy('build');
    setError(null);
    try {
      const res = await lifecycleService.validateDevelopmentBuild(projectId);
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
      setNotice({
        variant: res.workspace?.buildStatus === 'passed' ? 'success' : 'error',
        message: res.workspace?.buildSummary || 'Build validation finished.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleCompleteDev() {
    setBusy('complete');
    setError(null);
    try {
      const res = await lifecycleService.completeDevelopmentStage(projectId, {});
      setWorkspace(res.workspace);
      setReadiness(res.readiness);
      setNotice({
        variant: 'success',
        message: 'Development stage verified complete! Ready to advance to Stage 10: Testing / QA.',
      });
      await loadWorkspace();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  async function handleCompleteProject() {
    setBusy('complete-project');
    setError(null);
    try {
      await lifecycleService.completeProject(projectId, {
        summary: 'All development tasks, stories, and acceptance criteria completed.',
      });
      setNotice({
        variant: 'success',
        message: 'Project officially marked Completed based on verified execution records.',
      });
      await loadWorkspace();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusy(null);
    }
  }

  if (loading && !workspaceData) {
    return (
      <div className="tw-card flex justify-center py-14">
        <Spinner size="lg" label="Loading Development Workspace..." />
      </div>
    );
  }

  const stack = workspace?.stackSummary || {};
  const modules = workspace?.modules || [];
  const files = workspace?.scaffoldFiles || [];

  const projectInfo = workspaceData?.project || {};
  const currentSprint = workspaceData?.selectedSprint || workspaceData?.activeSprint || null;
  const activeSprint = workspaceData?.activeSprint || null;
  const architecture = workspaceData?.architecture || {};
  const techStackList = workspaceData?.technologyStack || [];
  const sprintTasks = workspaceData?.tasks || [];
  const stories = workspaceData?.stories || [];
  const criteria = workspaceData?.acceptanceCriteria || [];
  const blockedTasks = workspaceData?.blockedTasks || [];
  const upcomingTasks = workspaceData?.upcomingTasks || [];
  const workloadData = workspaceData?.workload || null;
  const sprintProg = workspaceData?.progress?.sprintProgress || {};
  const projectProg = workspaceData?.progress?.projectProgress || {};

  return (
    <div className="space-y-6">
      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} onDismiss={() => setError(null)} />
      ) : null}

      {/* Project & Active Sprint Execution Overview */}
      <section className="rounded-2xl border border-[#EE703F]/30 bg-gradient-to-br from-[#231B18] via-[#171E23] to-[#142023] p-6 shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[#EE703F]/35 bg-[#EE703F]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#F7966F]">
                {projectInfo.key || 'PROJECT'}
              </span>
              <span className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#B7C3CA]">
                Project Status: {projectInfo.status || 'active'}
              </span>
              {projectInfo.developmentStartedAt ? (
                <span className="text-xs text-[#8796A0]">
                  Development Started: {new Date(projectInfo.developmentStartedAt).toLocaleDateString()}
                </span>
              ) : null}
            </div>
            <h2 className="mt-2 text-xl font-bold text-[#F2F5F7]">
              {projectInfo.name || 'Development Workspace'}
            </h2>
            {projectInfo.description ? (
              <p className="mt-1 max-w-3xl text-sm text-[#B7C3CA]">{projectInfo.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSwitchToKanban ? (
              <button
                type="button"
                onClick={onSwitchToKanban}
                className="tw-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                Open Kanban Board
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
            {canComplete && projectInfo.status !== 'completed' ? (
              <button
                type="button"
                disabled={busy === 'complete-project'}
                onClick={handleCompleteProject}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-3.5 py-2 text-xs font-semibold text-[#77D9C1] hover:bg-[#5ECBB0]/24 disabled:opacity-60"
              >
                <Trophy className="h-3.5 w-3.5" />
                {busy === 'complete-project' ? 'Completing...' : 'Complete Project'}
              </button>
            ) : null}
          </div>
        </div>

        {/* Active / Selected Sprint Box */}
        {currentSprint ? (
          <div className="tw-card-inset mt-4 grid gap-3 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                {activeSprint && String(activeSprint._id) === String(currentSprint._id)
                  ? 'Active Sprint'
                  : 'Selected Sprint'}
              </p>
              <p className="mt-1 text-sm font-bold text-[#F2F5F7]">
                {currentSprint.code}: {currentSprint.name}
              </p>
              <span className="mt-1 inline-block rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2 py-0.5 text-[11px] font-semibold capitalize text-[#77D9C1]">
                {currentSprint.executionStatus}
              </span>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Sprint Goal
              </p>
              <p className="mt-1 text-xs text-[#B7C3CA]">{currentSprint.goal || 'No sprint goal recorded.'}</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                <CalendarRange className="h-3.5 w-3.5" />
                Sprint Timeline
              </p>
              <p className="tw-tabular mt-1 text-xs font-medium text-[#F2F5F7]">
                {currentSprint.startDate
                  ? new Date(currentSprint.startDate).toLocaleDateString()
                  : 'TBD'}{' '}
                –{' '}
                {currentSprint.endDate
                  ? new Date(currentSprint.endDate).toLocaleDateString()
                  : `${currentSprint.durationWeeks || 2} weeks`}
              </p>
              <p className="tw-tabular mt-0.5 text-[11px] text-[#8796A0]">
                Committed: {currentSprint.totalStoryPoints || 0} pts ({currentSprint.plannedWorkloadHours || 0}h)
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 p-4 text-xs text-[#F5D687]">
            No active or selected sprint yet. Go to Sprint Planning and click <strong>Start Development</strong> to activate an approved sprint.
          </div>
        )}
      </section>

      {/* Persisted Development Progress Metrics */}
      <section className="tw-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
            <ListChecks className="h-4 w-4 text-[#EE703F]" />
            Development Execution Progress
          </h3>
          <span className="tw-tabular text-xs font-semibold text-[#77D9C1]">
            Overall Project Execution: {projectProg.projectExecutionProgress ?? 0}% ({projectProg.completedTasks ?? 0}/{projectProg.totalTasks ?? 0} tasks done)
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['Sprint Task Progress', `${sprintProg.sprintCompletionPercent ?? 0}%`, `${sprintProg.completedTasks ?? 0} / ${sprintProg.totalTasks ?? 0} Done`],
            ['Story Points', `${sprintProg.storyPointProgressPercent ?? 0}%`, `${sprintProg.completedStoryPoints ?? 0} / ${sprintProg.totalCommittedStoryPoints ?? 0} pts`],
            ['In Progress / Pending', `${sprintProg.inProgressTasks ?? 0} active`, `${sprintProg.pendingTasks ?? 0} pending`],
            ['Blocked Tasks', `${sprintProg.blockedTasks ?? 0}`, (sprintProg.blockedTasks ?? 0) > 0 ? 'Needs resolution' : 'No blockers'],
            ['Stories & Criteria', `${sprintProg.completedUserStories ?? 0} / ${sprintProg.totalUserStories ?? 0} stories`, `${sprintProg.passedAcceptanceCriteria ?? 0} / ${sprintProg.totalAcceptanceCriteria ?? 0} AC passed`],
          ].map(([label, value, sub]) => (
            <div key={label} className="tw-card-inset p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">{label}</p>
              <p className="tw-tabular mt-1 text-lg font-bold text-[#F2F5F7]">{value}</p>
              <p className="tw-tabular text-[11px] text-[#8796A0]">{sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Next Up & Blocked Tasks */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="tw-card p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
            <Play className="h-4 w-4 text-[#EE703F]" />
            What Needs to Be Developed Next ({upcomingTasks.length})
          </h3>
          {upcomingTasks.length === 0 ? (
            <p className="mt-3 text-xs text-[#8796A0]">
              No pending/in-progress tasks remaining in the current sprint.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {upcomingTasks.slice(0, 6).map((t) => (
                <div
                  key={t._id}
                  className="tw-card-inset flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[#F7966F]">{t.code}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          TASK_PRIORITY_CLASSES[t.priority] || ''
                        }`}
                      >
                        {t.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          TASK_EXECUTION_STATUS_CLASSES[t.executionStatus] || ''
                        }`}
                      >
                        {TASK_EXECUTION_STATUS_LABELS[t.executionStatus] || t.executionStatus}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-[#F2F5F7]">{t.title}</p>
                    <p className="text-[11px] text-[#8796A0]">
                      Role: {t.recommendedTeamRole || 'Developer'} · Assignee:{' '}
                      {t.assigneeId?.name || 'Unassigned'}
                      {t.userStoryId?.code ? ` · Story ${t.userStoryId.code}` : ''}
                    </p>
                  </div>
                  {onOpenTask ? (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenTask(t, 'guide')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-1 text-[11px] font-semibold text-[#F7966F] hover:bg-[#EE703F]/22"
                      >
                        <Sparkles className="h-3 w-3" />
                        AI Guide
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTask(t, 'prompt')}
                        className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                      >
                        <Terminal className="h-3 w-3" />
                        Prompt
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTask(t, 'overview')}
                        className="tw-btn-primary px-2.5 py-1 text-[11px]"
                      >
                        Open
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="tw-card p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F38074]">
            <AlertOctagon className="h-4 w-4 text-[#E55B4D]" />
            Blocked Tasks ({blockedTasks.length})
          </h3>
          {blockedTasks.length === 0 ? (
            <p className="mt-3 text-xs text-[#8796A0]">
              No tasks are currently flagged as blocked.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {blockedTasks.map((t) => (
                <div
                  key={t._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E55B4D]/35 bg-[#E55B4D]/10 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#F2F5F7]">
                      <span className="font-mono text-[#F38074]">{t.code}</span>: {t.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#F5A8A0]">
                      Role: {t.recommendedTeamRole || 'Developer'} · Assignee:{' '}
                      {t.assigneeId?.name || 'Unassigned'}
                    </p>
                  </div>
                  {onOpenTask ? (
                    <button
                      type="button"
                      onClick={() => onOpenTask(t, 'blockers')}
                      className="rounded-lg bg-[#E55B4D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#EB6E61]"
                    >
                      Inspect Blocker
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Assigned Development Tasks & Dependencies */}
      <section className="tw-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#F2F5F7]">
              Sprint Development Tasks &amp; AI Coding Guides ({sprintTasks.length})
            </h3>
            <p className="text-xs text-[#8796A0]">
              Launch task execution, generate persisted AI Development Guides, or copy Coding Agent Implementation Prompts.
            </p>
          </div>
        </div>

        {sprintTasks.length === 0 ? (
          <p className="mt-3 text-xs text-[#8796A0]">No sprint tasks loaded yet.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {sprintTasks.map((t) => (
              <div
                key={t._id}
                className="tw-card-inset flex flex-col justify-between gap-3 p-3.5 text-xs lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#F7966F]">{t.code}</span>
                    <span className="font-semibold text-[#F2F5F7]">{t.title}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        TASK_EXECUTION_STATUS_CLASSES[t.executionStatus] || ''
                      }`}
                    >
                      {TASK_EXECUTION_STATUS_LABELS[t.executionStatus] || t.executionStatus}
                    </span>
                    {t.hasDevelopmentGuide ? (
                      <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2 py-0.5 text-[10px] font-semibold text-[#77D9C1]">
                        AI Guide Saved
                      </span>
                    ) : null}
                    {t.hasImplementationPrompt ? (
                      <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                        Prompt Ready
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[#B7C3CA]">{t.description}</p>
                  <div className="tw-tabular flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8796A0]">
                    <span>
                      Story: <strong className="text-[#B7C3CA]">{t.userStoryId?.code || '—'}</strong>{' '}
                      {t.userStoryId?.title ? `(${t.userStoryId.title})` : ''}
                    </span>
                    <span>
                      Role: <strong className="text-[#B7C3CA]">{t.recommendedTeamRole || 'Developer'}</strong>
                    </span>
                    <span>
                      Assignee: <strong className="text-[#B7C3CA]">{t.assigneeId?.name || 'Unassigned'}</strong>
                    </span>
                    <span>
                      Effort: <strong className="text-[#B7C3CA]">{t.actualHours || 0}h / {t.estimatedHours || 0}h</strong>
                    </span>
                    {(t.dependencies || []).length > 0 ? (
                      <span>
                        Deps:{' '}
                        <strong className="text-[#B7C3CA]">
                          {t.dependencies
                            .map((d) => d.prerequisiteTaskId?.code || d.prerequisiteTaskCode || 'Task')
                            .join(', ')}
                        </strong>
                      </span>
                    ) : null}
                  </div>
                </div>

                {onOpenTask ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenTask(t, 'guide')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-1.5 text-[11px] font-semibold text-[#F7966F] hover:bg-[#EE703F]/22"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      {t.hasDevelopmentGuide ? 'View Dev Guide' : 'Generate Development Guide with AI'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTask(t, 'prompt')}
                      className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px]"
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      {t.hasImplementationPrompt ? 'Copy / View Prompt' : 'Generate Implementation Prompt'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTask(t, 'overview')}
                      className="tw-btn-primary px-3 py-1.5 text-[11px]"
                    >
                      Execution Details
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* System Architecture & Recommended Technology Stack */}
      <section className="tw-card p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
          <Layers className="h-4 w-4 text-[#EE703F]" />
          System Architecture &amp; Technology Stack Context
        </h3>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="tw-card-inset space-y-2 p-4 text-xs">
            <p className="font-bold text-[#F2F5F7]">
              Architecture Pattern: {architecture.architectureStyle || stack.architectureStyle || 'Modular Architecture'}
            </p>
            {architecture.dataFlowOverview ? (
              <p className="text-[#B7C3CA]">{architecture.dataFlowOverview}</p>
            ) : null}
            {(architecture.majorModules || []).length > 0 ? (
              <div>
                <p className="font-semibold text-[#B7C3CA]">Major Modules:</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {architecture.majorModules.map((m, idx) => (
                    <span
                      key={idx}
                      title={typeof m === 'object' ? m.responsibility || '' : ''}
                      className="rounded-md border border-white/10 bg-[#171E23] px-2 py-0.5 text-[11px] font-medium text-[#F2F5F7]"
                    >
                      {typeof m === 'object' ? m.name || m.responsibility : m}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {(architecture.systemComponents || []).length > 0 ? (
              <div>
                <p className="font-semibold text-[#B7C3CA]">System Components:</p>
                <div className="mt-1 space-y-1">
                  {architecture.systemComponents.map((comp, idx) => (
                    <p key={idx} className="text-[11px] text-[#8796A0]">
                      <strong className="text-[#F2F5F7]">
                        {typeof comp === 'object' ? comp.name : comp}
                      </strong>
                      {typeof comp === 'object' && comp.description ? `: ${comp.description}` : ''}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
            {(architecture.securityConsiderations || []).length > 0 ? (
              <div>
                <p className="font-semibold text-[#B7C3CA]">Security Guardrails:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#8796A0]">
                  {architecture.securityConsiderations.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="tw-card-inset space-y-2 p-4 text-xs">
            <p className="font-bold text-[#F2F5F7]">Recommended Technologies</p>
            {techStackList.length > 0 ? (
              <div className="space-y-2">
                {techStackList.map((item, idx) => (
                  <div key={idx} className="rounded-lg border border-white/[0.08] bg-[#171E23] p-2.5">
                    <p className="font-semibold text-[#F2F5F7]">
                      <span className="uppercase text-[#77D9C1]">{item.category}:</span>{' '}
                      {item.technologyName || item.choice}
                    </p>
                    {item.purpose || item.suitabilityReason || item.rationale ? (
                      <p className="mt-0.5 text-[11px] text-[#8796A0]">
                        {item.suitabilityReason || item.rationale || item.purpose}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#8796A0]">
                {stack.frontend || 'Frontend'} · {stack.backend || 'Backend'} · {stack.database || 'Database'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Parent User Stories & Acceptance Criteria */}
      {stories.length > 0 ? (
        <section className="tw-card p-5">
          <h3 className="text-base font-bold text-[#F2F5F7]">
            Parent User Stories &amp; Acceptance Criteria ({stories.length} stories · {criteria.length} AC)
          </h3>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {stories.map((story) => {
              const storyCriteria = criteria.filter(
                (ac) => String(ac.userStoryId) === String(story._id)
              );
              return (
                <div key={story._id} className="tw-card-inset p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#F2F5F7]">
                      <span className="font-mono text-[#F7966F]">{story.code}</span>: {story.title}
                    </p>
                    <span className="tw-tabular rounded-full border border-white/10 bg-[#171E23] px-2 py-0.5 text-[10px] font-semibold capitalize text-[#B7C3CA]">
                      {story.executionStatus || 'not_started'} · {story.storyPoints || 0} pts
                    </span>
                  </div>
                  {storyCriteria.length > 0 ? (
                    <div className="mt-2 space-y-1.5 border-t border-white/[0.07] pt-2">
                      {storyCriteria.map((ac) => (
                        <div key={ac._id} className="flex items-start justify-between gap-2 rounded border border-white/[0.06] bg-[#171E23] p-2">
                          <span className="text-[11px] text-[#B7C3CA]">
                            <strong className="font-mono text-[#77D9C1]">{ac.code}</strong>: {ac.title || ac.then}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              AC_VERIFICATION_CLASSES[ac.verificationStatus || 'pending'] || ''
                            }`}
                          >
                            {AC_VERIFICATION_LABELS[ac.verificationStatus || 'pending'] || ac.verificationStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Team Workload */}
      {workloadData ? <TeamWorkloadSection workload={workloadData} /> : null}

      {/* Planned Technology Stack & Environment Controls */}
      <section className="tw-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#F2F5F7]">
              <Code2 className="h-5 w-5 text-[#EE703F]" />
              Project Initialization &amp; Selected Stack
            </h2>
            <p className="mt-1 text-sm text-[#8796A0]">
              Configured directly from Stage 2 Project Planning technology selections ({stack.architectureStyle || 'Modular Architecture'}).
            </p>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleInitialize(false)}
                className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy === 'init' ? 'animate-spin' : ''}`} />
                Sync Stack Structure
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={handleValidateBuild}
                className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <Terminal className="h-3.5 w-3.5" />
                {busy === 'build' ? 'Validating...' : 'Validate Build'}
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['Frontend', stack.frontend],
            ['Backend', stack.backend],
            ['Database', stack.database],
            ['Auth & Security', stack.auth],
            ['Testing', stack.testing],
          ].map(([label, value]) => (
            <div key={label} className="tw-card-inset p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">{label}</p>
              <p className="mt-1 text-sm font-semibold text-[#F2F5F7]">{value || 'Not Configured'}</p>
            </div>
          ))}
        </div>

        {/* Readiness Toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/[0.07] pt-4 text-sm">
          <label className="inline-flex items-center gap-2 font-medium text-[#B7C3CA]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={Boolean(workspace?.gitInitialized)}
              onChange={(e) => handleToggleFlag('gitInitialized', e.target.checked)}
            />
            Git Repository Initialized ({workspace?.defaultBranch || 'main'})
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-[#B7C3CA]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={Boolean(workspace?.envConfigured)}
              onChange={(e) => handleToggleFlag('envConfigured', e.target.checked)}
            />
            Environment Variables (.env) Configured
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-[#B7C3CA]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={Boolean(workspace?.codeReviewCompleted)}
              onChange={(e) => handleToggleFlag('codeReviewCompleted', e.target.checked)}
            />
            Code Review Sign-off Completed
          </label>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
              workspace?.buildStatus === 'passed'
                ? 'border-[#5ECBB0]/35 bg-[#5ECBB0]/14 text-[#77D9C1]'
                : workspace?.buildStatus === 'failed'
                  ? 'border-[#E55B4D]/35 bg-[#E55B4D]/14 text-[#F38074]'
                  : 'border-white/12 bg-white/[0.05] text-[#8796A0]'
            }`}
          >
            Build: {(workspace?.buildStatus || 'not_run').toUpperCase()}
          </span>
        </div>
      </section>

      {/* Architecture Folder Tree + Interactive Code Scaffold Editor */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="tw-card space-y-3 p-5 lg:col-span-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
            <FolderTree className="h-4 w-4 text-[#EE703F]" />
            Project Structure &amp; Files
          </h3>
          <div className="space-y-1.5">
            {files.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => handleSelectFile(f)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs transition ${
                  selectedFilePath === f.path
                    ? 'border border-[#EE703F]/35 bg-[#EE703F]/14 font-bold text-[#F7966F]'
                    : 'text-[#B7C3CA] hover:bg-white/[0.05]'
                }`}
              >
                <span className="truncate">{f.path}</span>
                <span className="ml-2 shrink-0 text-[10px] uppercase text-[#66757F]">{f.area}</span>
              </button>
            ))}
          </div>

          <div className="border-t border-white/[0.07] pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#66757F]">
              Directory Blueprint ({workspace?.folderTree?.length || 0})
            </p>
            <div className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-[#B7C3CA]">
              {(workspace?.folderTree || []).map((dir) => (
                <div key={dir.path} className="truncate font-mono" title={dir.purpose}>
                  {dir.path} <span className="font-sans text-[#66757F]">— {dir.purpose}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="tw-card space-y-3 p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-mono text-sm font-bold text-[#F2F5F7]">
                {selectedFilePath || 'Select a file to inspect or edit'}
              </h3>
              <p className="text-xs text-[#8796A0]">
                Stack-matched source scaffold &amp; configuration template stored in project workspace.
              </p>
            </div>
            {canManage && selectedFilePath ? (
              <button
                type="button"
                disabled={busy === 'save-file'}
                onClick={handleSaveFile}
                className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {busy === 'save-file' ? 'Saving...' : 'Save File'}
              </button>
            ) : null}
          </div>
          <textarea
            rows={15}
            disabled={!canManage}
            value={fileDraft}
            onChange={(e) => setFileDraft(e.target.value)}
            className="w-full rounded-xl border border-white/12 bg-[#0B0F12] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0] focus:border-[#EE703F] focus:outline-none disabled:opacity-90"
          />
        </div>
      </section>

      {/* Module-wise Implementation & Checklists */}
      <section className="tw-card space-y-4 p-6">
        <div>
          <h2 className="text-xl font-bold text-[#F2F5F7]">
            Module-Wise Implementation Tracker ({readiness?.completedModules ?? 0} / {modules.length} Completed)
          </h2>
          <p className="mt-1 text-sm text-[#8796A0]">
            Track real implementation status across Initialization, Frontend, Backend, Database, Authentication, and API Integration.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {modules.map((mod) => (
            <div key={mod._id} className="tw-card-inset space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F7966F]">{mod.code}</span>
                  <h3 className="text-base font-semibold text-[#F2F5F7]">{mod.name}</h3>
                </div>
                <select
                  disabled={!canManage}
                  value={mod.status}
                  onChange={(e) => handleModuleUpdate(mod._id, { status: e.target.value })}
                  className="tw-input px-2.5 py-1 text-xs font-semibold"
                >
                  {TASK_CODE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-[#B7C3CA]">{mod.description}</p>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#171E23] px-2.5 py-1.5">
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#66757F]" />
                  <input
                    type="text"
                    disabled={!canManage}
                    defaultValue={mod.gitBranch || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (mod.gitBranch || '')) {
                        handleModuleUpdate(mod._id, { gitBranch: e.target.value });
                      }
                    }}
                    placeholder="Git branch..."
                    className="w-full bg-transparent text-xs text-[#F2F5F7] focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  disabled={!canManage}
                  defaultValue={mod.commitRef || ''}
                  onBlur={(e) => {
                    if (e.target.value !== (mod.commitRef || '')) {
                      handleModuleUpdate(mod._id, { commitRef: e.target.value });
                    }
                  }}
                  placeholder="Commit SHA / PR..."
                  className="tw-input px-2.5 py-1.5 text-xs"
                />
              </div>

              {mod.checklist?.length > 0 ? (
                <div className="space-y-1.5 border-t border-white/[0.07] pt-2">
                  {mod.checklist.map((item, idx) => (
                    <label key={idx} className="flex cursor-pointer items-center gap-2 text-xs text-[#B7C3CA]">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={Boolean(item.done)}
                        onChange={() => {
                          const nextList = mod.checklist.map((c, i) =>
                            i === idx ? { label: c.label, done: !c.done } : { label: c.label, done: Boolean(c.done) }
                          );
                          handleModuleUpdate(mod._id, { checklist: nextList });
                        }}
                      />
                      <span className={item.done ? 'line-through text-[#66757F]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Development Exit Validation Gate */}
      <section className="tw-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#F2F5F7]">
            <ShieldCheck className="h-5 w-5 text-[#5ECBB0]" />
            Development Completion &amp; QA Handover
          </h3>
          {workspace?.developmentCompleted ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#77D9C1]">
              <CheckCircle2 className="h-4 w-4" />
              Development stage verified complete. Ready for Stage 10: Testing / QA.
            </p>
          ) : readiness?.blockingReasons?.length > 0 ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-[#F2CA6B]">
              {readiness.blockingReasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-[#77D9C1]">
              All development exit prerequisites are met.
            </p>
          )}
        </div>

        {canComplete ? (
          <button
            type="button"
            disabled={busy === 'complete'}
            onClick={handleCompleteDev}
            className="tw-btn-mint inline-flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {busy === 'complete'
              ? 'Verifying...'
              : workspace?.developmentCompleted
                ? 'Re-verify Development Complete'
                : 'Mark Development Complete'}
          </button>
        ) : null}
      </section>
    </div>
  );
}
