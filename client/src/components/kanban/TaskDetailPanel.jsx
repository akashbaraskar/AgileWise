import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FlaskConical,
  History,
  MessageSquare,
  PauseCircle,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import ConfirmModal from '../ConfirmModal';
import Modal from '../Modal';
import Spinner from '../Spinner';
import * as kanbanService from '../../services/kanbanService';
import * as sprintService from '../../services/sprintService';
import {
  AC_VERIFICATION_CLASSES,
  AC_VERIFICATION_LABELS,
  BLOCKER_CATEGORY_OPTIONS,
  BLOCKER_SEVERITY_OPTIONS,
  KANBAN_COLUMNS,
  TASK_CODE_STATUS_OPTIONS,
  TASK_EXECUTION_STATUS_CLASSES,
  TASK_EXECUTION_STATUS_LABELS,
  TASK_PRIORITY_OPTIONS,
} from '../../utils/constants';

function buildDraftFromTask(t) {
  return {
    title: t?.title || '',
    description: t?.description || '',
    priority: t?.priority || 'medium',
    recommendedTeamRole: t?.recommendedTeamRole || '',
    estimatedHours: t?.estimatedHours || 1,
    assigneeId: t?.assigneeId?._id || t?.assigneeId || '',
    dueDate: t?.dueDate ? String(t.dueDate).slice(0, 10) : '',
    codeStatus: t?.codeStatus || 'not_started',
    gitBranch: t?.gitBranch || '',
    gitCommitRef: t?.gitCommitRef || '',
    testingStatus: t?.testingStatus || 'not_tested',
    testingNotes: t?.testingNotes || '',
    testingEvidence: t?.testingEvidence || '',
  };
}

export default function TaskDetailPanel({
  isOpen,
  projectId,
  task,
  members = [],
  isReadOnly = false,
  permissions = [],
  initialTab = 'overview',
  onClose,
  onBoardRefresh,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(null); // 'guide' | 'prompt'
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [confirmCompleteChecked, setConfirmCompleteChecked] = useState(false);

  // Editable task draft synced from passed/loaded task
  const [draft, setDraft] = useState(() => buildDraftFromTask(task));

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [targetStatus, setTargetStatus] = useState(task?.boardColumn || 'todo');
  const [transitionReason, setTransitionReason] = useState('');
  const [incrementHours, setIncrementHours] = useState('1');
  const [effortNote, setEffortNote] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentType, setCommentType] = useState('comment');

  const [blockerTitle, setBlockerTitle] = useState('');
  const [blockerDesc, setBlockerDesc] = useState('');
  const [blockerSeverity, setBlockerSeverity] = useState('medium');
  const [blockerCategory, setBlockerCategory] = useState('technical');
  const [resolveNoteMap, setResolveNoteMap] = useState({});
  const [acNoteMap, setAcNoteMap] = useState({});

  const canMove = permissions.includes('task:move');
  const canReview = permissions.includes('task:review');
  const canUpdateTask = permissions.includes('task:update');
  const canDeleteTask = permissions.includes('task:delete');
  const canLogEffort = permissions.includes('task:log_effort');
  const canComment = permissions.includes('task:comment');
  const canReportBlocker = permissions.includes('task:blocker');
  const canResolveBlocker = permissions.includes('blocker:resolve');
  const canVerifyAc = permissions.includes('criteria:verify');

  useEffect(() => {
    if (!isOpen || !task?._id) return undefined;
    let cancelled = false;
    async function fetchDetails() {
      try {
        const res = await kanbanService.getTaskDetails(projectId, task._id);
        if (!cancelled) {
          setDetails(res);
          setConfirmCompleteChecked(false);
          if (res?.task) {
            setDraft(buildDraftFromTask(res.task));
            setTargetStatus(
              res.task.executionStatus === 'blocked'
                ? 'in_progress'
                : res.task.executionStatus || 'todo'
            );
          }
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setActionError(err.message || 'Failed to load task details.');
          setLoading(false);
        }
      }
    }
    fetchDetails();
    return () => {
      cancelled = true;
    };
  }, [isOpen, projectId, task?._id]);

  if (!isOpen || !task) return null;

  const currentTask = details?.task || task;
  const comments = details?.comments || [];
  const activities = details?.activities || [];
  const blockers = details?.blockers || [];
  const criteria = details?.acceptanceCriteria || task.storyAcceptanceCriteria || [];
  const devGuideDoc = details?.developmentGuide || null;
  const guideData = devGuideDoc?.guide?.taskObjective ? devGuideDoc.guide : null;
  const promptData = devGuideDoc?.implementationPrompt?.promptText
    ? devGuideDoc.implementationPrompt
    : null;

  async function refreshAll() {
    const res = await kanbanService.getTaskDetails(projectId, task._id);
    setDetails(res);
    if (res?.task) {
      setDraft(buildDraftFromTask(res.task));
      setTargetStatus(
        res.task.executionStatus === 'blocked' ? 'in_progress' : res.task.executionStatus || 'todo'
      );
    }
    if (onBoardRefresh) await onBoardRefresh();
  }

  async function handleCopyText(text, key) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2200);
    } catch {
      setActionError('Clipboard access was denied. Please select and copy the text manually.');
    }
  }

  async function handleQuickTransition(nextStatus, reason) {
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      await kanbanService.moveTaskOnBoard(projectId, task._id, {
        targetStatus: nextStatus,
        reason: reason || undefined,
      });
      setConfirmCompleteChecked(false);
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTestingResults(e) {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      await kanbanService.updateTaskExecution(projectId, task._id, {
        testingStatus: draft.testingStatus,
        testingNotes: draft.testingNotes,
        testingEvidence: draft.testingEvidence,
      });
      setActionNotice('Testing results saved to task execution record.');
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateGuide() {
    setActionError('');
    setActionNotice('');
    setAiBusy('guide');
    try {
      const res = await kanbanService.generateTaskDevelopmentGuide(projectId, task._id);
      setDetails((prev) => ({ ...(prev || {}), developmentGuide: res.developmentGuide }));
      setActionNotice('AI Development Guide generated and saved to MongoDB.');
      if (onBoardRefresh) await onBoardRefresh();
    } catch (err) {
      setActionError(err.message || 'Failed to generate development guide.');
    } finally {
      setAiBusy(null);
    }
  }

  async function handleGeneratePrompt() {
    setActionError('');
    setActionNotice('');
    setAiBusy('prompt');
    try {
      const res = await kanbanService.generateTaskImplementationPrompt(projectId, task._id);
      setDetails((prev) => ({ ...(prev || {}), developmentGuide: res.developmentGuide }));
      setActionNotice('Coding Agent Implementation Prompt generated and saved.');
      if (onBoardRefresh) await onBoardRefresh();
    } catch (err) {
      setActionError(err.message || 'Failed to generate implementation prompt.');
    } finally {
      setAiBusy(null);
    }
  }

  async function handleSaveDetails(e) {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.updateTaskExecution(projectId, task._id, {
        title: draft.title,
        description: draft.description,
        priority: draft.priority,
        recommendedTeamRole: draft.recommendedTeamRole,
        estimatedHours: Number(draft.estimatedHours),
        assigneeId: draft.assigneeId || null,
        dueDate: draft.dueDate || null,
        codeStatus: draft.codeStatus,
        gitBranch: draft.gitBranch,
        gitCommitRef: draft.gitCommitRef,
      });
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeleteTask() {
    setBusy(true);
    setActionError('');
    try {
      await sprintService.deleteTask(projectId, task._id);
      setConfirmDeleteOpen(false);
      if (onBoardRefresh) await onBoardRefresh();
      onClose();
    } catch (err) {
      setActionError(err.message);
      setConfirmDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleTransitionStatus(e) {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.moveTaskOnBoard(projectId, task._id, {
        targetStatus,
        reason: transitionReason.trim() || undefined,
      });
      setTransitionReason('');
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogHours(e) {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.logTaskEffort(projectId, task._id, {
        incrementHours: Number(incrementHours),
        note: effortNote.trim(),
      });
      setEffortNote('');
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.addTaskComment(projectId, task._id, {
        body: commentBody.trim(),
        commentType,
      });
      setCommentBody('');
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReportBlocker(e) {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.reportTaskBlocker(projectId, task._id, {
        title: blockerTitle.trim(),
        description: blockerDesc.trim(),
        severity: blockerSeverity,
        category: blockerCategory,
      });
      setBlockerTitle('');
      setBlockerDesc('');
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveBlocker(blockerId) {
    const notes = (resolveNoteMap[blockerId] || '').trim();
    if (notes.length < 3) {
      setActionError('Enter at least 3 characters explaining how the blocker was resolved.');
      return;
    }
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.resolveTaskBlocker(projectId, task._id, blockerId, {
        resolutionNotes: notes,
      });
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAc(criteriaId, status) {
    setActionError('');
    setBusy(true);
    try {
      await kanbanService.verifyAcceptanceCriterion(projectId, criteriaId, {
        verificationStatus: status,
        testingNotes: (acNoteMap[criteriaId] || '').trim(),
        taskId: task._id,
      });
      await refreshAll();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-4xl"
      title={`${currentTask.code}: ${currentTask.title}`}
      subtitle={`Story ${currentTask.userStoryId?.code || ''} — ${currentTask.userStoryId?.title || ''}`}
    >
      <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        {actionError ? (
          <div className="rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/10 px-3.5 py-2.5 text-xs font-medium text-[#F4A69E]">
            {actionError}
          </div>
        ) : null}

        {actionNotice ? (
          <div className="rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 px-3.5 py-2.5 text-xs font-medium text-[#77D9C1]">
            {actionNotice}
          </div>
        ) : null}

        {/* Status Bar & Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'overview', label: 'Execution & Details' },
              {
                id: 'guide',
                label: guideData ? 'AI Dev Guide ✓' : 'AI Dev Guide',
              },
              {
                id: 'prompt',
                label: promptData ? 'Implementation Prompt ✓' : 'Implementation Prompt',
              },
              { id: 'criteria', label: `Acceptance Criteria (${criteria.length})` },
              { id: 'blockers', label: `Blockers (${blockers.filter((b) => b.status === 'open').length})` },
              { id: 'activity', label: `Comments (${comments.length}) & History` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-[#EE703F] text-[#0E1316]'
                    : 'border border-white/[0.08] bg-[#11171B] text-[#B7C3CA] hover:border-white/20 hover:text-[#F2F5F7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              TASK_EXECUTION_STATUS_CLASSES[currentTask.executionStatus] || ''
            }`}
          >
            {TASK_EXECUTION_STATUS_LABELS[currentTask.executionStatus] || currentTask.executionStatus}
          </span>
        </div>

        {/* Quick Developer Execution Controls + Timestamps */}
        {!loading && activeTab === 'overview' ? (
          <div className="tw-card-inset p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canMove && !isReadOnly && ['todo', 'backlog'].includes(currentTask.executionStatus) ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickTransition('in_progress')}
                    className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start Task
                  </button>
                ) : null}

                {canMove && !isReadOnly && currentTask.executionStatus === 'in_progress' ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickTransition('todo', 'Paused development work')}
                      className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                    >
                      <PauseCircle className="h-3.5 w-3.5" />
                      Pause Task
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickTransition('in_review')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/15 px-3 py-1.5 text-xs font-semibold text-[#F4D078] transition hover:bg-[#E8B84B]/25 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Submit for Review
                    </button>
                  </>
                ) : null}

                {canReview && !isReadOnly && currentTask.executionStatus === 'in_review' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickTransition('testing')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#67B8E3]/35 bg-[#67B8E3]/15 px-3 py-1.5 text-xs font-semibold text-[#8FD0F0] transition hover:bg-[#67B8E3]/25 disabled:opacity-60"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Move to Testing
                  </button>
                ) : null}

                {canReview && !isReadOnly && currentTask.executionStatus === 'testing' ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 px-2.5 py-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#77D9C1]">
                      <input
                        type="checkbox"
                        checked={confirmCompleteChecked}
                        onChange={(e) => setConfirmCompleteChecked(e.target.checked)}
                        className="accent-[#5ECBB0]"
                      />
                      Confirm developer verification complete
                    </label>
                    <button
                      type="button"
                      disabled={busy || !confirmCompleteChecked}
                      onClick={() => handleQuickTransition('done', 'Verified and confirmed complete')}
                      className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete Task
                    </button>
                  </div>
                ) : null}

                {canReportBlocker &&
                !isReadOnly &&
                currentTask.executionStatus !== 'blocked' &&
                currentTask.executionStatus !== 'done' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('blockers')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Report Blocker
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setActiveTab('guide')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/10 px-3 py-1.5 text-xs font-semibold text-[#F69B78] transition hover:bg-[#EE703F]/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {guideData ? 'View AI Dev Guide' : 'Generate AI Dev Guide'}
                </button>
              </div>
            </div>

            <div className="tw-tabular mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8796A0]">
              <span>
                Started:{' '}
                <strong className="text-[#F2F5F7]">
                  {currentTask.startedAt ? new Date(currentTask.startedAt).toLocaleString() : '—'}
                </strong>
              </span>
              {currentTask.pausedAt ? (
                <span>
                  Paused: <strong className="text-[#F2F5F7]">{new Date(currentTask.pausedAt).toLocaleString()}</strong>
                </span>
              ) : null}
              {currentTask.submittedForReviewAt ? (
                <span>
                  Submitted for Review:{' '}
                  <strong className="text-[#F2F5F7]">
                    {new Date(currentTask.submittedForReviewAt).toLocaleString()}
                  </strong>
                </span>
              ) : null}
              {currentTask.testedAt ? (
                <span>
                  Tested: <strong className="text-[#F2F5F7]">{new Date(currentTask.testedAt).toLocaleString()}</strong>
                </span>
              ) : null}
              <span>
                Completed:{' '}
                <strong className="text-[#F2F5F7]">
                  {currentTask.completedAt ? new Date(currentTask.completedAt).toLocaleString() : '—'}
                </strong>
              </span>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="md" label="Loading task execution details..." />
          </div>
        ) : activeTab === 'overview' ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Left 2 Columns: Metadata & Edit */}
            <form onSubmit={handleSaveDetails} className="space-y-3 lg:col-span-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">Title</label>
                <input
                  type="text"
                  disabled={!canUpdateTask || isReadOnly}
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                  Description
                </label>
                <textarea
                  rows={3}
                  disabled={!canUpdateTask || isReadOnly}
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                    Assigned Developer
                  </label>
                  <select
                    disabled={!canUpdateTask || isReadOnly}
                    value={draft.assigneeId}
                    onChange={(e) => setDraft((p) => ({ ...p, assigneeId: e.target.value }))}
                    className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                    Recommended Role
                  </label>
                  <input
                    type="text"
                    disabled={!canUpdateTask || isReadOnly}
                    value={draft.recommendedTeamRole}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, recommendedTeamRole: e.target.value }))
                    }
                    className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                    Priority
                  </label>
                  <select
                    disabled={!canUpdateTask || isReadOnly}
                    value={draft.priority}
                    onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value }))}
                    className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                  >
                    {TASK_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                      Est. Hours
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="200"
                      disabled={!canUpdateTask || isReadOnly}
                      value={draft.estimatedHours}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, estimatedHours: e.target.value }))
                      }
                      className="tw-input tw-tabular w-full px-3 py-2 text-xs disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                      Due Date
                    </label>
                    <input
                      type="date"
                      disabled={!canUpdateTask || isReadOnly}
                      value={draft.dueDate}
                      onChange={(e) => setDraft((p) => ({ ...p, dueDate: e.target.value }))}
                      className="tw-input tw-tabular w-full px-2.5 py-2 text-xs disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                    Implementation Code Status
                  </label>
                  <select
                    disabled={!canUpdateTask || isReadOnly}
                    value={draft.codeStatus}
                    onChange={(e) => setDraft((p) => ({ ...p, codeStatus: e.target.value }))}
                    className="tw-input w-full px-3 py-2 text-xs disabled:opacity-60"
                  >
                    {TASK_CODE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                      Git Branch
                    </label>
                    <input
                      type="text"
                      disabled={!canUpdateTask || isReadOnly}
                      value={draft.gitBranch}
                      onChange={(e) => setDraft((p) => ({ ...p, gitBranch: e.target.value }))}
                      placeholder="feat/auth-jwt"
                      className="tw-input w-full font-mono px-3 py-2 text-xs disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                      Commit Reference
                    </label>
                    <input
                      type="text"
                      disabled={!canUpdateTask || isReadOnly}
                      value={draft.gitCommitRef}
                      onChange={(e) => setDraft((p) => ({ ...p, gitCommitRef: e.target.value }))}
                      placeholder="a1b2c3d"
                      className="tw-input w-full font-mono px-3 py-2 text-xs disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canUpdateTask && !isReadOnly ? (
                  <button
                    type="submit"
                    disabled={busy}
                    className="tw-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    Save Task Changes
                  </button>
                ) : null}
                {canDeleteTask && !isReadOnly ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/10 px-3 py-2 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Task
                  </button>
                ) : null}
              </div>

              <ConfirmModal
                isOpen={confirmDeleteOpen}
                onClose={() => setConfirmDeleteOpen(false)}
                onConfirm={handleConfirmDeleteTask}
                loading={busy}
                variant="danger"
                title="Delete Task"
                message={`Delete ${currentTask.code}: "${currentTask.title}" permanently?`}
                confirmLabel="Confirm Delete"
              />

              {(currentTask.dependencies || []).length > 0 ? (
                <div className="tw-card-inset p-3 text-xs">
                  <p className="font-semibold text-[#B7C3CA]">Prerequisite Dependencies:</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {currentTask.dependencies.map((d, idx) => (
                      <span
                        key={idx}
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                          d.prerequisiteTaskId?.executionStatus === 'done'
                            ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/10 text-[#77D9C1]'
                            : 'border-[#E8B84B]/30 bg-[#E8B84B]/10 text-[#F4D078]'
                        }`}
                      >
                        {d.prerequisiteTaskId?.code} ({d.prerequisiteTaskId?.executionStatus})
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </form>

            {/* Right Column: Transition + Effort */}
            <div className="space-y-4">
              {canMove && !isReadOnly ? (
                <form
                  onSubmit={handleTransitionStatus}
                  className="space-y-2.5 rounded-xl border border-[#EE703F]/25 bg-[#EE703F]/8 p-3.5"
                >
                  <p className="text-xs font-bold text-[#F69B78]">Move Execution Column</p>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    className="tw-input w-full px-2.5 py-1.5 text-xs"
                  >
                    {KANBAN_COLUMNS.map((col) => (
                      <option key={col.key} value={col.key}>
                        {col.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={transitionReason}
                    onChange={(e) => setTransitionReason(e.target.value)}
                    placeholder="Reason (required when returning from Review/Testing)"
                    className="tw-input w-full px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="tw-btn-primary w-full rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                  >
                    Update Status
                  </button>
                </form>
              ) : null}

              <div className="tw-card-inset p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#F2F5F7]">
                  <Clock className="h-3.5 w-3.5 text-[#67B8E3]" />
                  Working Effort
                </p>
                <p className="tw-tabular mt-1 text-xs text-[#8796A0]">
                  Logged: <strong className="text-[#F2F5F7]">{currentTask.actualHours || 0}h</strong>{' '}
                  / Est: <strong className="text-[#B7C3CA]">{currentTask.estimatedHours}h</strong>
                </p>

                {canLogEffort && !isReadOnly ? (
                  <form onSubmit={handleLogHours} className="mt-2.5 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        max="100"
                        value={incrementHours}
                        onChange={(e) => setIncrementHours(e.target.value)}
                        className="tw-input tw-tabular w-20 px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={effortNote}
                        onChange={(e) => setEffortNote(e.target.value)}
                        placeholder="Work note"
                        className="tw-input w-full px-2 py-1 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="tw-btn-secondary w-full rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      + Log Hours
                    </button>
                  </form>
                ) : null}
              </div>

              {currentTask.lastReturnReason ? (
                <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-3 text-xs text-[#F4D078]">
                  <p className="font-semibold">Latest Return Feedback:</p>
                  <p className="mt-0.5 text-[#F4D078]/90">{currentTask.lastReturnReason}</p>
                </div>
              ) : null}

              {/* Testing Results & Verification Log */}
              <form
                onSubmit={handleSaveTestingResults}
                className="tw-card-inset space-y-2 p-3.5 text-xs"
              >
                <p className="flex items-center gap-1.5 font-bold text-[#F2F5F7]">
                  <FlaskConical className="h-3.5 w-3.5 text-[#5ECBB0]" />
                  Record Testing Results
                </p>
                <select
                  disabled={(!canUpdateTask && !canReview) || isReadOnly}
                  value={draft.testingStatus}
                  onChange={(e) => setDraft((p) => ({ ...p, testingStatus: e.target.value }))}
                  className="tw-input w-full px-2.5 py-1.5 text-xs disabled:opacity-60"
                >
                  <option value="not_tested">Not Tested</option>
                  <option value="in_testing">In Testing</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                </select>
                <textarea
                  rows={2}
                  disabled={(!canUpdateTask && !canReview) || isReadOnly}
                  value={draft.testingNotes}
                  onChange={(e) => setDraft((p) => ({ ...p, testingNotes: e.target.value }))}
                  placeholder="Test execution summary & observed behavior..."
                  className="tw-input w-full px-2.5 py-1.5 text-xs disabled:opacity-60"
                />
                <input
                  type="text"
                  disabled={(!canUpdateTask && !canReview) || isReadOnly}
                  value={draft.testingEvidence}
                  onChange={(e) => setDraft((p) => ({ ...p, testingEvidence: e.target.value }))}
                  placeholder="Evidence link / CI run / screenshot path"
                  className="tw-input w-full px-2.5 py-1.5 text-xs disabled:opacity-60"
                />
                {(canUpdateTask || canReview) && !isReadOnly ? (
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg border border-[#5ECBB0]/30 bg-[#5ECBB0]/15 px-3 py-1.5 text-xs font-semibold text-[#77D9C1] transition hover:bg-[#5ECBB0]/25 disabled:opacity-60"
                  >
                    Save Testing Results
                  </button>
                ) : null}
              </form>
            </div>
          </div>
        ) : activeTab === 'guide' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EE703F]/25 bg-[#EE703F]/10 p-3.5">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#F2F5F7]">
                  <Bot className="h-4 w-4 text-[#EE703F]" />
                  AI Task Development Guide
                </p>
                <p className="mt-0.5 text-[11px] text-[#B7C3CA]">
                  Tailored to project architecture, technology stack, parent story, acceptance criteria, and dependencies.
                </p>
              </div>
              {canUpdateTask && !isReadOnly ? (
                <button
                  type="button"
                  disabled={aiBusy !== null}
                  onClick={handleGenerateGuide}
                  className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiBusy === 'guide'
                    ? 'Generating Guide...'
                    : guideData
                    ? 'Regenerate Development Guide with AI'
                    : 'Generate Development Guide with AI'}
                </button>
              ) : null}
            </div>

            <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 px-3.5 py-2 text-[11px] font-medium text-[#F4D078]">
              {guideData?.disclaimer ||
                'Guidance only: generating a development guide does not implement application code or mark this task as completed.'}
            </div>

            {!guideData ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#11171B] p-6 text-center text-xs text-[#8796A0]">
                No AI development guide saved for {currentTask.code} yet. Click{' '}
                <strong className="text-[#F2F5F7]">Generate Development Guide with AI</strong> to create and persist step-by-step guidance in MongoDB.
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="tw-card-inset p-3.5">
                  <h4 className="font-bold text-[#F2F5F7]">Task Objective</h4>
                  <p className="mt-1 text-[#B7C3CA]">{guideData.taskObjective}</p>
                  {guideData.generatedAt ? (
                    <p className="tw-tabular mt-1.5 text-[11px] text-[#66757F]">
                      Generated {new Date(guideData.generatedAt).toLocaleString()}
                      {guideData.modelName ? ` · Model: ${guideData.modelName}` : ''}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Prerequisites</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#B7C3CA]">
                      {(guideData.prerequisites || []).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Required Technologies</h4>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(guideData.requiredTechnologies || []).map((tech, idx) => (
                        <span
                          key={idx}
                          className="rounded-full border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#77D9C1]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="tw-card-inset p-3.5">
                  <h4 className="font-bold text-[#F2F5F7]">Step-by-Step Implementation Instructions</h4>
                  <div className="mt-2 space-y-2">
                    {(guideData.stepByStepInstructions || []).map((step, idx) => (
                      <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5">
                        <p className="font-semibold text-[#F2F5F7]">
                          {step.stepNumber}. {step.title}
                        </p>
                        <p className="mt-1 text-[#B7C3CA]">{step.details}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {(guideData.recommendedFolderStructure || []).length > 0 ||
                (guideData.requiredFiles || []).length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {(guideData.recommendedFolderStructure || []).length > 0 ? (
                      <div className="tw-card-inset p-3.5">
                        <h4 className="font-bold text-[#F2F5F7]">Recommended Folder Structure</h4>
                        <div className="mt-2 space-y-1.5">
                          {guideData.recommendedFolderStructure.map((f, idx) => (
                            <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                              <p className="font-mono text-[11px] font-semibold text-[#77D9C1]">
                                {f.path}
                              </p>
                              <p className="text-[11px] text-[#8796A0]">{f.purpose}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {(guideData.requiredFiles || []).length > 0 ? (
                      <div className="tw-card-inset p-3.5">
                        <h4 className="font-bold text-[#F2F5F7]">Required Files</h4>
                        <div className="mt-2 space-y-1.5">
                          {guideData.requiredFiles.map((f, idx) => (
                            <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                              <p className="font-mono text-[11px] font-semibold text-[#F2F5F7]">
                                {f.path} <span className="text-[#F69B78]">({f.role})</span>
                              </p>
                              <p className="text-[11px] text-[#8796A0]">{f.summary}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {(guideData.databaseSchemaSuggestions || []).length > 0 ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Database Schema Suggestions</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#B7C3CA]">
                      {guideData.databaseSchemaSuggestions.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {(guideData.apiEndpointSuggestions || []).length > 0 ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">API Endpoint Suggestions</h4>
                    <div className="mt-2 space-y-2">
                      {guideData.apiEndpointSuggestions.map((ep, idx) => (
                        <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5">
                          <p className="font-mono font-bold text-[#77D9C1]">
                            {ep.method} {ep.path}
                          </p>
                          <p className="mt-0.5 text-[#B7C3CA]">{ep.purpose}</p>
                          {ep.requestShape ? (
                            <p className="mt-1 text-[11px] text-[#8796A0]">
                              <strong className="text-[#B7C3CA]">Request:</strong> {ep.requestShape}
                            </p>
                          ) : null}
                          {ep.responseShape ? (
                            <p className="text-[11px] text-[#8796A0]">
                              <strong className="text-[#B7C3CA]">Response:</strong> {ep.responseShape}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {(guideData.frontendComponentSuggestions || []).length > 0 ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Frontend Component Suggestions</h4>
                    <div className="mt-2 space-y-1.5">
                      {guideData.frontendComponentSuggestions.map((comp, idx) => (
                        <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                          <p className="font-semibold text-[#F2F5F7]">
                            {comp.componentName}{' '}
                            <span className="font-mono text-[11px] text-[#77D9C1]">{comp.path}</span>
                          </p>
                          <p className="text-[#B7C3CA]">{comp.responsibilities}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {(guideData.exampleCodeSnippets || []).length > 0 ? (
                  <div className="tw-card-inset space-y-2 p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Example Code Snippets</h4>
                    {guideData.exampleCodeSnippets.map((snip, idx) => (
                      <div key={idx} className="overflow-hidden rounded-lg border border-white/10">
                        <div className="flex items-center justify-between bg-[#0B0F12] px-3 py-1.5 text-[11px] text-[#B7C3CA]">
                          <span className="font-mono">
                            {snip.title} {snip.filePath ? `· ${snip.filePath}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(snip.code, `snippet-${idx}`)}
                            className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#171E23] px-2 py-0.5 text-[10px] font-semibold text-[#F2F5F7] hover:border-white/25"
                          >
                            {copiedKey === `snippet-${idx}` ? (
                              <>
                                <Check className="h-3 w-3 text-[#5ECBB0]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="overflow-x-auto bg-[#080B0E] p-3 font-mono text-[11px] text-[#E3EAEE]">
                          <code>{snip.code}</code>
                        </pre>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Validation &amp; Security</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#B7C3CA]">
                      {(guideData.validationRequirements || []).map((v, idx) => (
                        <li key={`val-${idx}`}>{v}</li>
                      ))}
                      {(guideData.securityConsiderations || []).map((s, idx) => (
                        <li key={`sec-${idx}`}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Testing &amp; Definition of Done</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#B7C3CA]">
                      {(guideData.testingInstructions || []).map((t, idx) => (
                        <li key={`test-${idx}`}>{t}</li>
                      ))}
                      {(guideData.definitionOfDone || []).map((d, idx) => (
                        <li key={`dod-${idx}`}>{d}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'prompt' ? (
          <div className="space-y-4">
            <div className="tw-card-inset flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#F2F5F7]">
                  <Terminal className="h-4 w-4 text-[#5ECBB0]" />
                  Coding Agent Implementation Prompt
                </p>
                <p className="mt-0.5 text-[11px] text-[#8796A0]">
                  Generates a self-contained prompt for coding agents (e.g., Google Antigravity) targeting your managed project repository.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canUpdateTask && !isReadOnly ? (
                  <button
                    type="button"
                    disabled={aiBusy !== null}
                    onClick={handleGeneratePrompt}
                    className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#EE703F]" />
                    {aiBusy === 'prompt'
                      ? 'Generating Prompt...'
                      : promptData
                      ? 'Regenerate Implementation Prompt'
                      : 'Generate Implementation Prompt'}
                  </button>
                ) : null}

                {promptData?.promptText ? (
                  <button
                    type="button"
                    onClick={() => handleCopyText(promptData.promptText, 'impl-prompt')}
                    className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    {copiedKey === 'impl-prompt' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Prompt Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Prompt
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            {!promptData ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#11171B] p-6 text-center text-xs text-[#8796A0]">
                No coding agent prompt generated for {currentTask.code} yet. Click{' '}
                <strong className="text-[#F2F5F7]">Generate Implementation Prompt</strong> to synthesize one from your project context.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 px-3.5 py-2.5 text-[11px] font-medium text-[#F4D078]">
                  <strong>Target Repository Guard:</strong> {promptData.targetRepositoryNotice}
                </div>

                {promptData.summary ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Summary</h4>
                    <p className="mt-1 text-[#B7C3CA]">{promptData.summary}</p>
                  </div>
                ) : null}

                {(promptData.filesExpectedToModify || []).length > 0 ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Files Expected to Modify</h4>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {promptData.filesExpectedToModify.map((file, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-white/10 bg-[#171E23] px-2 py-0.5 font-mono text-[11px] text-[#B7C3CA]"
                        >
                          {file}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="overflow-hidden rounded-xl border border-white/10">
                  <div className="flex items-center justify-between bg-[#0B0F12] px-3.5 py-2 text-[11px] font-semibold text-[#B7C3CA]">
                    <span>Ready-to-Copy Agent Prompt ({currentTask.code})</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(promptData.promptText, 'impl-prompt-box')}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#171E23] px-2.5 py-1 text-[10px] font-semibold text-[#F2F5F7] hover:border-white/25"
                    >
                      {copiedKey === 'impl-prompt-box' ? (
                        <>
                          <Check className="h-3 w-3 text-[#5ECBB0]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Prompt
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-h-80 overflow-auto whitespace-pre-wrap bg-[#080B0E] p-3.5 font-mono text-[11px] leading-relaxed text-[#E3EAEE]">
                    {promptData.promptText}
                  </pre>
                </div>

                {(promptData.verificationChecklist || []).length > 0 ? (
                  <div className="tw-card-inset p-3.5">
                    <h4 className="font-bold text-[#F2F5F7]">Verification Checklist</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#B7C3CA]">
                      {promptData.verificationChecklist.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : activeTab === 'criteria' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#8796A0]">
              Parent User Story: <strong className="text-[#F2F5F7]">{currentTask.userStoryId?.code}</strong> (Execution Status:{' '}
              <strong className="text-[#F2F5F7]">{currentTask.userStoryId?.executionStatus || 'not_started'}</strong>). A user
              story is marked completed only after all required tasks are Done and all mandatory
              Acceptance Criteria pass verification.
            </p>
            {criteria.length === 0 ? (
              <p className="tw-card-inset p-4 text-xs text-[#8796A0]">
                No approved acceptance criteria linked to this user story.
              </p>
            ) : (
              criteria.map((ac) => (
                <div key={ac._id} className="tw-card-inset p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#77D9C1]">
                      {ac.code} {ac.title ? `— ${ac.title}` : ''}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        AC_VERIFICATION_CLASSES[ac.verificationStatus || 'pending'] || ''
                      }`}
                    >
                      {AC_VERIFICATION_LABELS[ac.verificationStatus || 'pending'] ||
                        ac.verificationStatus}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#B7C3CA]">
                    <strong className="text-[#F2F5F7]">GIVEN</strong> {ac.given} <strong className="text-[#F2F5F7]">WHEN</strong> {ac.when}{' '}
                    <strong className="text-[#F2F5F7]">THEN</strong> {ac.then}
                  </p>
                  {ac.testingNotes ? (
                    <p className="mt-1 text-[11px] text-[#8796A0]">
                      QA Notes: {ac.testingNotes}
                    </p>
                  ) : null}

                  {canVerifyAc && !isReadOnly ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={acNoteMap[ac._id] ?? ac.testingNotes ?? ''}
                        onChange={(e) =>
                          setAcNoteMap((prev) => ({ ...prev, [ac._id]: e.target.value }))
                        }
                        placeholder="Testing verification notes..."
                        className="tw-input min-w-[200px] flex-1 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyAc(ac._id, 'passed')}
                        className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Pass
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyAc(ac._id, 'failed')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F4A69E] hover:bg-[#E55B4D]/25"
                      >
                        <XCircle className="h-3 w-3" />
                        Fail
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyAc(ac._id, 'pending')}
                        className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        Reset
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'blockers' ? (
          <div className="space-y-4">
            {canReportBlocker && !isReadOnly ? (
              <form
                onSubmit={handleReportBlocker}
                className="space-y-2.5 rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/8 p-3.5 text-xs"
              >
                <p className="flex items-center gap-1.5 font-bold text-[#F4A69E]">
                  <ShieldAlert className="h-4 w-4" />
                  Report Task Blocker
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={blockerTitle}
                    onChange={(e) => setBlockerTitle(e.target.value)}
                    placeholder="Blocker summary..."
                    className="tw-input px-2.5 py-1.5 sm:col-span-1"
                  />
                  <select
                    value={blockerSeverity}
                    onChange={(e) => setBlockerSeverity(e.target.value)}
                    className="tw-input px-2.5 py-1.5"
                  >
                    {BLOCKER_SEVERITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        Severity: {o.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={blockerCategory}
                    onChange={(e) => setBlockerCategory(e.target.value)}
                    className="tw-input px-2.5 py-1.5"
                  >
                    {BLOCKER_CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  value={blockerDesc}
                  onChange={(e) => setBlockerDesc(e.target.value)}
                  placeholder="Describe what is blocking execution..."
                  className="tw-input w-full px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg border border-[#E55B4D]/40 bg-[#E55B4D]/20 px-3 py-1.5 font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/30"
                >
                  Flag Blocker
                </button>
              </form>
            ) : null}

            <div className="space-y-2">
              {blockers.length === 0 ? (
                <p className="text-xs text-[#8796A0]">No blockers logged on this task.</p>
              ) : (
                blockers.map((b) => (
                  <div
                    key={b._id}
                    className={`rounded-xl border p-3.5 text-xs ${
                      b.status === 'open'
                        ? 'border-[#E55B4D]/30 bg-[#E55B4D]/8'
                        : 'border-[#5ECBB0]/30 bg-[#5ECBB0]/8'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-bold text-[#F2F5F7]">
                        <AlertOctagon
                          className={`h-3.5 w-3.5 ${
                            b.status === 'open' ? 'text-[#E55B4D]' : 'text-[#5ECBB0]'
                          }`}
                        />
                        {b.title}
                      </span>
                      <span className="rounded-full border border-white/10 bg-[#11171B] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7C3CA]">
                        {b.severity} · {b.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[#B7C3CA]">{b.description}</p>
                    <p className="mt-1 text-[11px] text-[#8796A0]">
                      Reported by {b.reportedBy?.name || 'Member'}
                    </p>

                    {b.status === 'resolved' ? (
                      <p className="mt-1.5 rounded-lg border border-[#5ECBB0]/20 bg-[#11171B] p-2 text-[11px] text-[#77D9C1]">
                        <strong>Resolved by {b.resolvedBy?.name || 'Lead'}:</strong>{' '}
                        {b.resolutionNotes}
                      </p>
                    ) : canResolveBlocker && !isReadOnly ? (
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={resolveNoteMap[b._id] || ''}
                          onChange={(e) =>
                            setResolveNoteMap((prev) => ({ ...prev, [b._id]: e.target.value }))
                          }
                          placeholder="Resolution notes..."
                          className="tw-input flex-1 px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResolveBlocker(b._id)}
                          className="tw-btn-mint rounded-lg px-3 py-1 text-xs font-semibold"
                        >
                          Resolve Blocker
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Comments */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8796A0]">
                <MessageSquare className="h-3.5 w-3.5" />
                Discussion &amp; QA Notes ({comments.length})
              </h3>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {comments.map((c) => (
                  <div key={c._id} className="tw-card-inset p-2.5 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-[#8796A0]">
                      <strong className="text-[#F2F5F7]">{c.authorId?.name || 'User'}</strong>
                      <span className="tw-tabular">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-[#B7C3CA]">{c.body}</p>
                  </div>
                ))}
              </div>

              {canComment && !isReadOnly ? (
                <form onSubmit={handleAddComment} className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={commentType}
                      onChange={(e) => setCommentType(e.target.value)}
                      className="tw-input px-2 py-1.5 text-xs"
                    >
                      <option value="comment">Comment</option>
                      <option value="review_feedback">Review Feedback</option>
                      <option value="testing_note">Testing Note</option>
                    </select>
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Write a comment..."
                      className="tw-input flex-1 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="tw-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <Send className="h-3 w-3" />
                    </button>
                  </div>
                </form>
              ) : null}
            </div>

            {/* Activity History */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8796A0]">
                <History className="h-3.5 w-3.5" />
                Activity Audit Timeline ({activities.length})
              </h3>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {activities.map((act) => (
                  <div key={act._id} className="tw-card-inset p-2.5 text-xs">
                    <p className="font-medium text-[#F2F5F7]">{act.summary}</p>
                    {act.reason ? (
                      <p className="mt-0.5 text-[11px] text-[#F4D078]">Reason: {act.reason}</p>
                    ) : null}
                    <p className="tw-tabular mt-0.5 text-[10px] text-[#66757F]">
                      {act.actorId?.name || 'System'} · {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
