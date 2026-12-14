import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  History,
  ListChecks,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Modal from '../Modal';
import Spinner from '../Spinner';
import * as kanbanService from '../../services/kanbanService';
import * as lifecycleService from '../../services/lifecycleService';
import {
  AC_VERIFICATION_CLASSES,
  AC_VERIFICATION_LABELS,
  STORY_DEVELOPMENT_STATUS_CLASSES,
  STORY_DEVELOPMENT_STATUS_LABELS,
  STORY_KANBAN_COLUMNS,
  STORY_WORKFLOW_CLASSES,
  STORY_WORKFLOW_LABELS,
  TASK_PRIORITY_CLASSES,
} from '../../utils/constants';

export default function StoryKanbanDetailModal({
  isOpen,
  projectId,
  story,
  permissions = [],
  onClose,
  onBoardRefresh,
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [qaNotes, setQaNotes] = useState('');
  const [targetColumn, setTargetColumn] = useState(story?.workflowStatus || 'product_backlog');
  const [moveReason, setMoveReason] = useState('');

  const canMove = permissions.includes('task:move');
  const canExecuteQa = permissions.includes('test:execute') || permissions.includes('task:review');

  useEffect(() => {
    if (!isOpen || !story?._id) return undefined;
    let active = true;
    kanbanService
      .getStoryKanbanDetails(projectId, story._id)
      .then((res) => {
        if (!active) return;
        setDetails(res);
        setError('');
        setTargetColumn(res.story?.workflowStatus || 'product_backlog');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load story details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, projectId, story?._id]);

  const currentStory = details?.story || story;
  const activities = details?.activities || [];

  async function handleMoveStatus(e) {
    e.preventDefault();
    if (!currentStory || targetColumn === currentStory.workflowStatus) return;
    setBusy(true);
    setError('');
    try {
      await kanbanService.moveStoryOnKanbanBoard(projectId, currentStory._id, {
        targetColumn,
        reason: moveReason.trim(),
        expectedVersion: currentStory.devVersion,
      });
      const updated = await kanbanService.getStoryKanbanDetails(projectId, currentStory._id);
      setDetails(updated);
      setMoveReason('');
      if (onBoardRefresh) await onBoardRefresh();
    } catch (err) {
      setError(err.message || 'Transition blocked.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQaAction(qaStatus) {
    if (!currentStory) return;
    setBusy(true);
    setError('');
    try {
      const updated = await lifecycleService.verifyStoryQa(projectId, currentStory._id, {
        qaStatus,
        qaNotes: qaNotes.trim(),
        expectedVersion: currentStory.devVersion,
      });
      setDetails(updated);
      setTargetColumn(updated.story?.workflowStatus || currentStory.workflowStatus);
      setQaNotes('');
      if (onBoardRefresh) await onBoardRefresh();
    } catch (err) {
      setError(err.message || 'QA action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${currentStory?.code || 'Story'}: ${currentStory?.title || ''}`}
      subtitle="Kanban Story Tracking, QA Verification & Activity History"
    >
      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner size="md" label="Loading story tracking details..." />
        </div>
      ) : !currentStory ? null : (
        <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-xs">
          {error ? (
            <div className="rounded-xl border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-3 py-2 text-xs font-medium text-[#F4A69E]">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  TASK_PRIORITY_CLASSES[currentStory.normalizedPriority] || ''
                }`}
              >
                {currentStory.priorityLabel}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  STORY_WORKFLOW_CLASSES[currentStory.workflowStatus] || ''
                }`}
              >
                Kanban: {STORY_WORKFLOW_LABELS[currentStory.workflowStatus] || currentStory.workflowStatus}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  STORY_DEVELOPMENT_STATUS_CLASSES[currentStory.developmentStatus] || ''
                }`}
              >
                Dev: {STORY_DEVELOPMENT_STATUS_LABELS[currentStory.developmentStatus] || currentStory.developmentStatus}
              </span>
              {currentStory.isBlocked ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-2 py-0.5 text-[11px] font-bold text-[#F4A69E]">
                  <AlertOctagon className="h-3 w-3" />
                  Blocked
                </span>
              ) : null}
            </div>

            <Link
              to={`/projects/${projectId}/development?storyId=${currentStory._id}${
                currentStory.sprint?._id ? `&sprintId=${currentStory.sprint._id}` : ''
              }`}
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-1 text-[11px] font-semibold text-[#F7966F] hover:bg-[#EE703F]/25"
            >
              <Code2 className="h-3.5 w-3.5" />
              Open in Development
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <p className="rounded-xl border border-white/[0.07] bg-[#11171B] p-3 leading-relaxed text-[#B7C3CA]">
            {currentStory.description}
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="tw-card-inset p-2.5">
              <p className="text-[10px] uppercase text-[#8796A0]">Developer</p>
              <p className="mt-0.5 font-semibold text-[#F2F5F7]">
                {currentStory.assignedDeveloperId?.name || 'Unassigned'}
              </p>
            </div>
            <div className="tw-card-inset p-2.5">
              <p className="text-[10px] uppercase text-[#8796A0]">Sprint</p>
              <p className="mt-0.5 font-semibold text-[#F2F5F7]">
                {currentStory.sprint?.code || 'Product Backlog'}
              </p>
            </div>
            <div className="tw-card-inset p-2.5">
              <p className="text-[10px] uppercase text-[#8796A0]">Story Points</p>
              <p className="tw-tabular mt-0.5 font-semibold text-[#F2F5F7]">
                {currentStory.storyPoints || 0} pts
              </p>
            </div>
            <div className="tw-card-inset p-2.5">
              <p className="text-[10px] uppercase text-[#8796A0]">Checklist</p>
              <p className="tw-tabular mt-0.5 font-semibold text-[#77D9C1]">
                {currentStory.checklistStats?.completed || 0}/{currentStory.checklistStats?.total || 0}
              </p>
            </div>
          </div>

          {/* Workflow Column Move */}
          {canMove ? (
            <form onSubmit={handleMoveStatus} className="tw-card-inset space-y-2 p-3">
              <p className="font-semibold text-[#F2F5F7]">Update Kanban Column</p>
              <div className="flex flex-wrap gap-2">
                <select
                  value={targetColumn}
                  onChange={(e) => setTargetColumn(e.target.value)}
                  className="tw-input px-2.5 py-1.5 text-xs"
                >
                  {STORY_KANBAN_COLUMNS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Optional reason (required if returning/blocking)..."
                  className="tw-input flex-1 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || targetColumn === currentStory.workflowStatus}
                  className="tw-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  Move
                </button>
              </div>
            </form>
          ) : null}

          {/* QA Verification Gate when in Testing / QA */}
          {canExecuteQa && currentStory.workflowStatus === 'testing' ? (
            <div className="rounded-xl border border-[#9CA8FF]/35 bg-[#191C28] p-3.5 space-y-2">
              <p className="flex items-center gap-1.5 font-bold text-[#B8C2FF]">
                <ClipboardCheck className="h-4 w-4" />
                Testing / QA Sign-Off
              </p>
              <p className="text-[11px] text-[#B7C3CA]">
                Stories move from Testing / QA to Done only after QA verification passes.
              </p>
              <input
                type="text"
                value={qaNotes}
                onChange={(e) => setQaNotes(e.target.value)}
                placeholder="QA verification summary or failure reason..."
                className="tw-input w-full px-2.5 py-1.5 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleQaAction('passed')}
                  className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Pass QA &amp; Move to Done
                </button>
                <button
                  type="button"
                  disabled={busy || qaNotes.trim().length < 3}
                  onClick={() => handleQaAction('failed')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Fail QA &amp; Return to Dev
                </button>
              </div>
            </div>
          ) : null}

          {/* Acceptance Criteria */}
          <div className="tw-card-inset space-y-1.5 p-3">
            <p className="flex items-center gap-1.5 font-bold text-[#B7C3CA]">
              <ListChecks className="h-3.5 w-3.5 text-[#77D9C1]" />
              Acceptance Criteria ({currentStory.acceptanceCriteria?.length || 0})
            </p>
            {(currentStory.acceptanceCriteria || []).map((ac) => (
              <div
                key={ac._id}
                className="flex items-center justify-between gap-2 rounded border border-white/[0.05] bg-[#171E23] px-2.5 py-1.5"
              >
                <span className="text-[#F2F5F7]">
                  <strong className="font-mono text-[#77D9C1]">{ac.code}</strong>: {ac.title}
                </span>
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

          {/* Implementation Notes */}
          {(currentStory.implementationNotes || []).length > 0 ? (
            <div className="tw-card-inset space-y-1.5 p-3">
              <p className="flex items-center gap-1.5 font-bold text-[#B7C3CA]">
                <MessageSquare className="h-3.5 w-3.5 text-[#67B8E3]" />
                Implementation Notes ({currentStory.implementationNotes.length})
              </p>
              {currentStory.implementationNotes.slice(-4).map((note) => (
                <div key={note._id} className="rounded border border-white/[0.05] bg-[#171E23] p-2">
                  <span className="font-semibold text-[#F2F5F7]">{note.authorName || 'Dev'}: </span>
                  <span className="text-[#B7C3CA]">{note.content}</span>
                </div>
              ))}
            </div>
          ) : null}

          {/* Activity History */}
          <div className="tw-card-inset space-y-1.5 p-3">
            <p className="flex items-center gap-1.5 font-bold text-[#B7C3CA]">
              <History className="h-3.5 w-3.5 text-[#E8B84B]" />
              Activity History ({activities.length})
            </p>
            {activities.length === 0 ? (
              <p className="text-[#8796A0]">No status transitions logged yet.</p>
            ) : (
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {activities.map((act) => (
                  <div
                    key={act._id}
                    className="flex items-start justify-between gap-2 rounded border border-white/[0.05] bg-[#171E23] px-2.5 py-1.5"
                  >
                    <div>
                      <p className="text-[#F2F5F7]">{act.summary}</p>
                      {act.reason ? (
                        <p className="text-[10px] text-[#8796A0]">Reason: {act.reason}</p>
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
    </Modal>
  );
}
