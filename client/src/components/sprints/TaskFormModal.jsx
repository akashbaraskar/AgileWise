import { useState } from 'react';
import Modal from '../Modal';
import AlertBanner from '../AlertBanner';
import { TASK_CATEGORY_OPTIONS, TASK_PRIORITY_OPTIONS } from '../../utils/constants';

function buildTaskDraft(task, sprints = []) {
  if (!task) {
    const firstSprint = sprints[0] || null;
    const firstStory = firstSprint?.assignedStories?.[0]?.userStoryId || null;
    return {
      sprintId: firstSprint?._id || '',
      userStoryId: firstStory?._id || firstStory || '',
      title: '',
      description: '',
      category: 'backend',
      recommendedTeamRole: 'Backend Developer',
      assigneeId: '',
      estimatedHours: 4,
      priority: 'medium',
      requiredSkillsText: '',
      expectedDeliverablesText: '',
      definitionOfDoneText: '',
      prerequisiteTaskIds: [],
    };
  }
  return {
    sprintId: task.sprintId?._id || task.sprintId || '',
    userStoryId: task.userStoryId?._id || task.userStoryId || '',
    title: task.title || '',
    description: task.description || '',
    category: task.category || 'backend',
    recommendedTeamRole: task.recommendedTeamRole || '',
    assigneeId: task.assigneeId?._id || task.assigneeId || '',
    estimatedHours: task.estimatedHours ?? 4,
    priority: task.priority || 'medium',
    requiredSkillsText: (task.requiredSkills || []).join(', '),
    expectedDeliverablesText: (task.expectedDeliverables || []).join('\n'),
    definitionOfDoneText: (task.definitionOfDone || []).join('\n'),
    prerequisiteTaskIds: (task.dependencies || []).map(
      (d) => d.prerequisiteTaskId?._id || d.prerequisiteTaskId
    ),
  };
}

export default function TaskFormModal({
  isOpen,
  onClose,
  task = null,
  sprints = [],
  allTasks = [],
  members = [],
  roleOptions = [],
  canFullEdit = false,
  canEstimateOnly = false,
  onSave,
  onSaveEstimateOnly,
}) {
  const [draft, setDraft] = useState(() => buildTaskDraft(task, sprints));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const isCreate = !task;
  const selectedSprint = sprints.find((s) => String(s._id) === String(draft.sprintId));
  const sprintStories = (selectedSprint?.assignedStories || [])
    .map((a) => a.userStoryId)
    .filter(Boolean);

  const candidatePrereqs = allTasks.filter((t) => !task || String(t._id) !== String(task._id));

  function togglePrereq(taskId) {
    setDraft((prev) => {
      const exists = prev.prerequisiteTaskIds.includes(taskId);
      return {
        ...prev,
        prerequisiteTaskIds: exists
          ? prev.prerequisiteTaskIds.filter((id) => id !== taskId)
          : [...prev.prerequisiteTaskIds, taskId],
      };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (!isCreate && !canFullEdit && canEstimateOnly) {
        await onSaveEstimateOnly(task._id, Number(draft.estimatedHours));
        onClose();
        return;
      }

      const payload = {
        sprintId: draft.sprintId,
        ...(isCreate ? { userStoryId: draft.userStoryId } : {}),
        title: draft.title.trim(),
        description: draft.description.trim(),
        category: draft.category,
        recommendedTeamRole: draft.recommendedTeamRole.trim(),
        assigneeId: draft.assigneeId ? draft.assigneeId : null,
        estimatedHours: Number(draft.estimatedHours),
        priority: draft.priority,
        requiredSkills: draft.requiredSkillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        expectedDeliverables: draft.expectedDeliverablesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        definitionOfDone: draft.definitionOfDoneText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        dependencies: draft.prerequisiteTaskIds.map((id) => ({
          prerequisiteTaskId: id,
          reason: 'Prerequisite task dependency',
        })),
      };

      await onSave(task?._id || null, payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  const readOnlyAllButHours = !isCreate && !canFullEdit && canEstimateOnly;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title={isCreate ? 'Add Manual Sprint Task' : `Edit Task ${task.code}`}
      subtitle={
        readOnlyAllButHours
          ? 'You can refine the effort estimate in hours for this task.'
          : 'Configure task scope, recommended role, registered assignee, effort hours, and dependencies.'
      }
    >
      <form onSubmit={handleSubmit} className="max-h-[76vh] space-y-4 overflow-y-auto pr-1">
        {error ? <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} /> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">Sprint</label>
            <select
              disabled={readOnlyAllButHours}
              value={draft.sprintId}
              onChange={(e) => {
                const nextSprintId = e.target.value;
                const sp = sprints.find((s) => String(s._id) === nextSprintId);
                const firstSt = sp?.assignedStories?.[0]?.userStoryId;
                setDraft((p) => ({
                  ...p,
                  sprintId: nextSprintId,
                  ...(isCreate ? { userStoryId: firstSt?._id || firstSt || '' } : {}),
                }));
              }}
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            >
              {sprints.map((sp) => (
                <option key={sp._id} value={sp._id}>
                  [{sp.code}] {sp.name}
                </option>
              ))}
            </select>
          </div>

          {isCreate ? (
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Parent User Story
              </label>
              <select
                required
                value={draft.userStoryId}
                onChange={(e) => setDraft((p) => ({ ...p, userStoryId: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs"
              >
                <option value="">Select story in sprint...</option>
                {sprintStories.map((st) => (
                  <option key={st._id} value={st._id}>
                    [{st.code}] {st.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Parent User Story
              </label>
              <input
                type="text"
                disabled
                value={`[${task.userStoryId?.code || ''}] ${task.userStoryId?.title || ''}`}
                className="tw-input mt-1 w-full px-3 py-2 text-xs opacity-70"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#B7C3CA]">Task Title</label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={200}
            disabled={readOnlyAllButHours}
            value={draft.title}
            onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
            className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#B7C3CA]">Description</label>
          <textarea
            rows={2}
            required
            minLength={5}
            maxLength={3000}
            disabled={readOnlyAllButHours}
            value={draft.description}
            onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
            className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">Category</label>
            <select
              disabled={readOnlyAllButHours}
              value={draft.category}
              onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
              className="tw-input mt-1 w-full px-2.5 py-2 text-xs disabled:opacity-60"
            >
              {TASK_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">Priority</label>
            <select
              disabled={readOnlyAllButHours}
              value={draft.priority}
              onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value }))}
              className="tw-input mt-1 w-full px-2.5 py-2 text-xs disabled:opacity-60"
            >
              {TASK_PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">Est. Hours</label>
            <input
              type="number"
              min={0.5}
              max={200}
              step={0.5}
              required
              value={draft.estimatedHours}
              onChange={(e) => setDraft((p) => ({ ...p, estimatedHours: e.target.value }))}
              className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">Recommended Role</label>
            <input
              type="text"
              list="agilewise-role-suggestions"
              required
              disabled={readOnlyAllButHours}
              value={draft.recommendedTeamRole}
              onChange={(e) => setDraft((p) => ({ ...p, recommendedTeamRole: e.target.value }))}
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            />
            <datalist id="agilewise-role-suggestions">
              {roleOptions.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Actual Project Assignee (Registered Members Only)
            </label>
            <select
              disabled={readOnlyAllButHours}
              value={draft.assigneeId}
              onChange={(e) => setDraft((p) => ({ ...p, assigneeId: e.target.value }))}
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            >
              <option value="">Unassigned – {draft.recommendedTeamRole || 'Recommended Role'}</option>
              {members.map((m) => (
                <option key={m.userId?._id || m._id} value={m.userId?._id || m.userId}>
                  {m.userId?.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Required Skills (comma-separated)
            </label>
            <input
              type="text"
              disabled={readOnlyAllButHours}
              value={draft.requiredSkillsText}
              onChange={(e) => setDraft((p) => ({ ...p, requiredSkillsText: e.target.value }))}
              placeholder="e.g. Node.js, JWT, MongoDB"
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Expected Deliverables (one per line)
            </label>
            <textarea
              rows={2}
              disabled={readOnlyAllButHours}
              value={draft.expectedDeliverablesText}
              onChange={(e) =>
                setDraft((p) => ({ ...p, expectedDeliverablesText: e.target.value }))
              }
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Definition of Done (one per line)
            </label>
            <textarea
              rows={2}
              disabled={readOnlyAllButHours}
              value={draft.definitionOfDoneText}
              onChange={(e) => setDraft((p) => ({ ...p, definitionOfDoneText: e.target.value }))}
              className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
            />
          </div>
        </div>

        {!readOnlyAllButHours && candidatePrereqs.length > 0 ? (
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Prerequisite Task Dependencies
            </label>
            <div className="tw-card-inset mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto p-2.5">
              {candidatePrereqs.map((pt) => {
                const checked = draft.prerequisiteTaskIds.includes(pt._id);
                return (
                  <label
                    key={pt._id}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition ${
                      checked
                        ? 'border-[#EE703F]/45 bg-[#EE703F]/15 text-[#F69B78]'
                        : 'border-white/10 bg-[#171E23] text-[#B7C3CA] hover:border-white/20'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePrereq(pt._id)}
                      className="accent-[#EE703F]"
                    />
                    <span className="font-mono font-bold">{pt.code}</span>
                    <span className="max-w-[140px] truncate">{pt.title}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex justify-end gap-3 border-t border-white/[0.08] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="tw-btn-primary rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : isCreate ? 'Create Task' : 'Save Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
