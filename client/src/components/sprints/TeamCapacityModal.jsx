import { useState } from 'react';
import Modal from '../Modal';
import AlertBanner from '../AlertBanner';
import { TEAM_ROLE_CATEGORY_LABELS } from '../../utils/constants';

function buildCapacityDraft(teamCapacity) {
  return {
    workingDaysPerSprint: teamCapacity?.workingDaysPerSprint ?? 10,
    workingHoursPerDay: teamCapacity?.workingHoursPerDay ?? 6,
    ceremonyAndBufferPercent: teamCapacity?.ceremonyAndBufferPercent ?? 20,
    assumedStoryPointsPerSprint: teamCapacity?.assumedStoryPointsPerSprint ?? 20,
    velocityAssumptionBasis:
      teamCapacity?.velocityAssumptionBasis ||
      'Provisional velocity estimate for a new team without historical velocity.',
    roleCapacities: (teamCapacity?.roleCapacities || []).map((r) => ({ ...r })),
    assumptionsText: (teamCapacity?.assumptions || []).join('\n'),
    uncertaintyNotesText: (teamCapacity?.uncertaintyNotes || []).join('\n'),
  };
}

export default function TeamCapacityModal({ isOpen, onClose, teamCapacity, onSave }) {
  const [draft, setDraft] = useState(() => buildCapacityDraft(teamCapacity));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  function updateRoleField(index, field, value) {
    setDraft((prev) => {
      const next = [...prev.roleCapacities];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, roleCapacities: next };
    });
  }

  function computePreviewHours(rc) {
    const gross =
      (Number(rc.headcount) || 0) *
      (Number(draft.workingDaysPerSprint) || 10) *
      (Number(draft.workingHoursPerDay) || 6) *
      (Number(rc.allocationPercent ?? 100) / 100);
    const buffer = gross * (Number(draft.ceremonyAndBufferPercent ?? 20) / 100);
    return Math.max(0, Math.round((gross - buffer) * 10) / 10);
  }

  const totalAvailablePreview = draft.roleCapacities.reduce(
    (s, rc) => s + computePreviewHours(rc),
    0
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        workingDaysPerSprint: Number(draft.workingDaysPerSprint),
        workingHoursPerDay: Number(draft.workingHoursPerDay),
        ceremonyAndBufferPercent: Number(draft.ceremonyAndBufferPercent),
        assumedStoryPointsPerSprint: Number(draft.assumedStoryPointsPerSprint),
        velocityAssumptionBasis: draft.velocityAssumptionBasis.trim(),
        roleCapacities: draft.roleCapacities.map((rc) => ({
          roleName: rc.roleName,
          category: rc.category || 'other',
          headcount: Number(rc.headcount),
          allocationPercent: Number(rc.allocationPercent),
          assumptions: rc.assumptions || '',
        })),
        assumptions: draft.assumptionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        uncertaintyNotes: draft.uncertaintyNotesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update capacity assumptions.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title="Team Capacity & Velocity Assumptions"
      subtitle="Keep story point velocity separate from hour-based development capacity and account for part-time roles and Scrum ceremonies."
    >
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        {error ? <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} /> : null}

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Working Days / Sprint
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={draft.workingDaysPerSprint}
              onChange={(e) => setDraft((p) => ({ ...p, workingDaysPerSprint: e.target.value }))}
              className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Focus Hours / Day
            </label>
            <input
              type="number"
              min={1}
              max={12}
              step={0.5}
              value={draft.workingHoursPerDay}
              onChange={(e) => setDraft((p) => ({ ...p, workingHoursPerDay: e.target.value }))}
              className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Meetings &amp; Buffer (%)
            </label>
            <input
              type="number"
              min={0}
              max={60}
              value={draft.ceremonyAndBufferPercent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, ceremonyAndBufferPercent: e.target.value }))
              }
              className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Provisional Velocity (Pts)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={draft.assumedStoryPointsPerSprint}
              onChange={(e) =>
                setDraft((p) => ({ ...p, assumedStoryPointsPerSprint: e.target.value }))
              }
              className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="tw-tabular rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 px-4 py-2.5 text-xs text-[#77D9C1]">
          Estimated Net Available Development Capacity:{' '}
          <strong className="text-[#F2F5F7]">{Math.round(totalAvailablePreview * 10) / 10} hours / sprint</strong> (separate
          from {draft.assumedStoryPointsPerSprint} provisional story points / sprint).
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
            Role Allocation &amp; Availability
          </h3>
          {draft.roleCapacities.map((rc, idx) => (
            <div
              key={idx}
              className="tw-card-inset grid items-center gap-2 p-3 text-xs sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <p className="font-semibold text-[#F2F5F7]">{rc.roleName}</p>
                <p className="text-[11px] text-[#8796A0]">
                  {TEAM_ROLE_CATEGORY_LABELS[rc.category] || rc.category}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-[#8796A0]">Headcount</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={rc.headcount}
                  onChange={(e) => updateRoleField(idx, 'headcount', e.target.value)}
                  className="tw-input tw-tabular mt-0.5 w-full px-2 py-1 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#8796A0]">Allocation (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={rc.allocationPercent}
                  onChange={(e) => updateRoleField(idx, 'allocationPercent', e.target.value)}
                  className="tw-input tw-tabular mt-0.5 w-full px-2 py-1 text-xs"
                />
              </div>
              <div className="text-right sm:col-span-3">
                <p className="text-[10px] text-[#8796A0]">Available / Sprint</p>
                <p className="tw-tabular font-bold text-[#77D9C1]">{computePreviewHours(rc)}h</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Planning Assumptions (one per line)
            </label>
            <textarea
              rows={3}
              value={draft.assumptionsText}
              onChange={(e) => setDraft((p) => ({ ...p, assumptionsText: e.target.value }))}
              className="tw-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B7C3CA]">
              Velocity Uncertainty Notes (one per line)
            </label>
            <textarea
              rows={3}
              value={draft.uncertaintyNotesText}
              onChange={(e) => setDraft((p) => ({ ...p, uncertaintyNotesText: e.target.value }))}
              className="tw-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
        </div>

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
            {saving ? 'Saving...' : 'Save Capacity Assumptions'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
