import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import Modal from '../Modal';

export default function CompleteSprintModal({
  open,
  sprint,
  progress,
  plannedSprints = [],
  onClose,
  onConfirm,
}) {
  const [incompleteTaskAction, setIncompleteTaskAction] = useState(
    plannedSprints.length > 0 ? 'move_to_next_sprint' : 'move_to_backlog'
  );
  const [targetSprintId, setTargetSprintId] = useState(plannedSprints[0]?._id || '');
  const [completionNotes, setCompletionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open || !sprint) return null;

  const remainingTasks = progress?.remainingTasks || 0;
  const unresolvedBlockers = progress?.unresolvedBlockersCount || 0;
  const pendingAc = progress?.acceptanceCriteriaSummary?.pending || 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm({
        incompleteTaskAction,
        targetSprintId:
          incompleteTaskAction === 'move_to_next_sprint' ? targetSprintId : null,
        completionNotes,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={open} onClose={onClose} title={`Complete ${sprint.code}: ${sprint.name}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="tw-card-inset p-3.5 text-xs text-[#B7C3CA]">
          <div className="tw-tabular flex flex-wrap gap-4">
            <span>
              Completed Tasks: <strong className="text-[#F2F5F7]">{progress?.completedTasks || 0}/{progress?.totalTasks || 0}</strong>
            </span>
            <span>
              Story Points: <strong className="text-[#F2F5F7]">{progress?.completedStoryPoints || 0}/{progress?.totalStoryPoints || 0}</strong>
            </span>
          </div>
          {(remainingTasks > 0 || unresolvedBlockers > 0 || pendingAc > 0) ? (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#E8B84B]/35 bg-[#E8B84B]/12 p-2.5 text-[#F5D687]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B84B]" />
              <div className="space-y-0.5">
                {remainingTasks > 0 ? (
                  <p>
                    <strong>{remainingTasks}</strong> incomplete task(s) have not reached Done.
                  </p>
                ) : null}
                {unresolvedBlockers > 0 ? (
                  <p>
                    <strong>{unresolvedBlockers}</strong> unresolved blocker(s) remain logged.
                  </p>
                ) : null}
                {pendingAc > 0 ? (
                  <p>
                    <strong>{pendingAc}</strong> acceptance criteria still pending QA verification.
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-2 text-[#77D9C1]">
              <CheckCircle2 className="h-4 w-4" />
              <span>All tasks and acceptance criteria in this sprint are completed!</span>
            </div>
          )}
        </div>

        {remainingTasks > 0 ? (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              How should {remainingTasks} incomplete task(s) be handled?
            </label>
            <select
              value={incompleteTaskAction}
              onChange={(e) => setIncompleteTaskAction(e.target.value)}
              className="tw-input w-full px-3 py-2 text-sm"
            >
              <option value="move_to_backlog">Return incomplete tasks to Product Backlog</option>
              {plannedSprints.length > 0 ? (
                <option value="move_to_next_sprint">Move incomplete tasks to a planned Sprint</option>
              ) : null}
              <option value="keep_in_sprint">Preserve incomplete tasks inside completed sprint snapshot</option>
            </select>

            {incompleteTaskAction === 'move_to_next_sprint' && plannedSprints.length > 0 ? (
              <div className="pt-1">
                <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
                  Target Future Planned Sprint
                </label>
                <select
                  value={targetSprintId}
                  onChange={(e) => setTargetSprintId(e.target.value)}
                  required
                  className="tw-input w-full px-3 py-2 text-sm"
                >
                  {plannedSprints.map((sp) => (
                    <option key={sp._id} value={sp._id}>
                      {sp.code}: {sp.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#B7C3CA]">
            Sprint Closure Notes (Optional)
          </label>
          <textarea
            rows={3}
            value={completionNotes}
            onChange={(e) => setCompletionNotes(e.target.value)}
            placeholder="Summarize release outcome, carryover context, or key sign-off notes..."
            className="tw-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="tw-btn-secondary px-4 py-2 text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="tw-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Completing Sprint...' : 'Confirm & Complete Sprint'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
