import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  GitBranch,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import Modal from '../Modal';
import AlertBanner from '../AlertBanner';
import {
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  COMPLEXITY_LABELS,
  COMPLEXITY_OPTIONS,
  DEPENDENCY_TYPE_LABELS,
  DEPENDENCY_TYPE_OPTIONS,
  MVP_CLASSIFICATION_LABELS,
  MVP_CLASSIFICATION_OPTIONS,
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  STORY_POINT_OPTIONS,
} from '../../utils/constants';

function buildDraftFromItem(item) {
  if (!item) return null;
  return {
    priority: item.priority || 'should',
    priorityRationale: item.priorityRationale || '',
    businessValueScore: item.businessValueScore ?? 50,
    estimatedStoryPoints: item.estimatedStoryPoints ?? 3,
    complexityLevel: item.complexityLevel || 'medium',
    estimationRationale: item.estimationRationale || '',
    technicalRisksText: (item.technicalRisks || []).join('\n'),
    estimationAssumptionsText: (item.estimationAssumptions || []).join('\n'),
    needsDecomposition: Boolean(item.needsDecomposition),
    decompositionReason: item.decompositionReason || '',
    implementationOrder: item.implementationOrder ?? 1,
    mvpClassification: item.mvpClassification || 'mvp',
    mvpRationale: item.mvpRationale || '',
    recommendedTeamRole: item.recommendedTeamRole || '',
    dependencies: (item.dependencies || []).map((d) => ({
      prerequisiteStoryId: d.prerequisiteStoryId?._id || d.prerequisiteStoryId,
      prerequisiteStoryCode: d.prerequisiteStoryId?.code || '',
      prerequisiteStoryTitle: d.prerequisiteStoryId?.title || '',
      dependencyType: d.dependencyType || 'technical',
      reason: d.reason || '',
    })),
  };
}

export default function BacklogDetailModal({
  isOpen,
  onClose,
  item,
  allStories = [],
  canUpdate = false,
  canEstimate = false,
  canApprove = false,
  canGenerate = false,
  onSave,
  onSaveEstimateOnly,
  onApprove,
  onReject,
  onRegenerateItem,
}) {
  const [draft, setDraft] = useState(() => buildDraftFromItem(item));
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [localError, setLocalError] = useState(null);

  const [newDepStoryId, setNewDepStoryId] = useState('');
  const [newDepType, setNewDepType] = useState('technical');
  const [newDepReason, setNewDepReason] = useState('');

  if (!isOpen || !item || !draft) return null;

  const currentStoryId = item.userStoryId?._id || item.userStoryId;
  const availablePrereqStories = allStories.filter(
    (st) =>
      String(st._id) !== String(currentStoryId) &&
      !draft.dependencies.some((d) => String(d.prerequisiteStoryId) === String(st._id))
  );

  function handleAddDependency() {
    setLocalError(null);
    if (!newDepStoryId) {
      setLocalError('Select a prerequisite user story.');
      return;
    }
    if (newDepReason.trim().length < 3) {
      setLocalError('Provide a clear reason (at least 3 characters) for this dependency.');
      return;
    }
    const matchedStory = allStories.find((s) => String(s._id) === String(newDepStoryId));
    setDraft((prev) => ({
      ...prev,
      dependencies: [
        ...prev.dependencies,
        {
          prerequisiteStoryId: newDepStoryId,
          prerequisiteStoryCode: matchedStory?.code || '',
          prerequisiteStoryTitle: matchedStory?.title || '',
          dependencyType: newDepType,
          reason: newDepReason.trim(),
        },
      ],
    }));
    setNewDepStoryId('');
    setNewDepReason('');
  }

  function handleRemoveDependency(prereqId) {
    setDraft((prev) => ({
      ...prev,
      dependencies: prev.dependencies.filter(
        (d) => String(d.prerequisiteStoryId) !== String(prereqId)
      ),
    }));
  }

  async function handleSaveChanges(e) {
    e.preventDefault();
    setLocalError(null);
    setSaving(true);
    try {
      const risks = draft.technicalRisksText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const assumptions = draft.estimationAssumptionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      if (canUpdate) {
        await onSave(item._id, {
          priority: draft.priority,
          priorityRationale: draft.priorityRationale.trim(),
          businessValueScore: Number(draft.businessValueScore),
          estimatedStoryPoints: Number(draft.estimatedStoryPoints),
          complexityLevel: draft.complexityLevel,
          estimationRationale: draft.estimationRationale.trim(),
          technicalRisks: risks,
          estimationAssumptions: assumptions,
          needsDecomposition: Boolean(
            draft.needsDecomposition || Number(draft.estimatedStoryPoints) >= 13
          ),
          decompositionReason: draft.decompositionReason.trim(),
          implementationOrder: Number(draft.implementationOrder),
          mvpClassification: draft.mvpClassification,
          mvpRationale: draft.mvpRationale.trim(),
          recommendedTeamRole: draft.recommendedTeamRole.trim(),
          dependencies: draft.dependencies.map((d) => ({
            prerequisiteStoryId: d.prerequisiteStoryId,
            dependencyType: d.dependencyType,
            reason: d.reason,
          })),
        });
      } else if (canEstimate) {
        await onSaveEstimateOnly(item._id, {
          estimatedStoryPoints: Number(draft.estimatedStoryPoints),
          complexityLevel: draft.complexityLevel,
          estimationRationale: draft.estimationRationale.trim(),
          technicalRisks: risks,
          estimationAssumptions: assumptions,
          needsDecomposition: Boolean(
            draft.needsDecomposition || Number(draft.estimatedStoryPoints) >= 13
          ),
          decompositionReason: draft.decompositionReason.trim(),
        });
      }
      onClose();
    } catch (err) {
      setLocalError(err.message || 'Failed to update backlog item.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAction(fn) {
    setLocalError(null);
    setActionBusy(true);
    try {
      await fn();
    } catch (err) {
      setLocalError(err.message || 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  }

  const canEditAnything = canUpdate || canEstimate;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-4xl"
      title={`${item.code} — ${item.title}`}
      subtitle={`Linked User Story: ${item.userStoryId?.code || '—'} | Parent Epic: ${item.epicId?.code || '—'} (${item.epicId?.title || ''})`}
    >
      <div className="max-h-[78vh] space-y-5 overflow-y-auto pr-1">
        {localError ? (
          <AlertBanner variant="error" message={localError} onDismiss={() => setLocalError(null)} />
        ) : null}

        {item.needsReview ? (
          <AlertBanner
            variant="warning"
            title="Flagged for Review"
            message={
              item.needsReviewReason ||
              'An upstream requirement, epic, user story, or acceptance criterion changed.'
            }
          />
        ) : null}

        {(item.needsDecomposition || item.estimatedStoryPoints >= 13) ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-3 text-xs text-[#F4D078]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B84B]" />
            <div>
              <p className="font-semibold">Oversized Story — Decomposition Recommended</p>
              <p className="mt-0.5 text-[#F4D078]/90">
                {item.decompositionReason ||
                  'This story is estimated at 13+ story points and may need splitting before Sprint Planning.'}
              </p>
            </div>
          </div>
        ) : null}

        {/* Status & Actions Header */}
        <div className="tw-card-inset flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                APPROVAL_STATUS_CLASSES[item.approvalStatus] || ''
              }`}
            >
              {APPROVAL_STATUS_LABELS[item.approvalStatus] || item.approvalStatus}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                PRIORITY_CLASSES[item.priority] || ''
              }`}
            >
              AI Priority: {PRIORITY_LABELS[item.aiRecommendedPriority] || item.aiRecommendedPriority}
            </span>
            <span className="tw-tabular rounded-full border border-white/10 bg-[#171E23] px-2.5 py-0.5 font-medium text-[#B7C3CA]">
              AI Estimate: {item.aiEstimatedStoryPoints ?? item.estimatedStoryPoints} pts
            </span>
            <span className="tw-tabular rounded-full border border-white/10 bg-[#171E23] px-2.5 py-0.5 font-medium text-[#B7C3CA]">
              AI Order: #{item.aiRecommendedOrder ?? item.implementationOrder}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canApprove && item.approvalStatus !== 'approved' ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleQuickAction(() => onApprove(item._id))}
                className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
            ) : null}
            {canApprove && item.approvalStatus !== 'rejected' ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleQuickAction(() => onReject(item._id))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22 disabled:opacity-60"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            ) : null}
            {canGenerate && item.approvalStatus !== 'approved' ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleQuickAction(() => onRegenerateItem(item))}
                className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate AI
              </button>
            ) : null}
          </div>
        </div>

        {/* Traceability Context: Original User Story, Requirements & Acceptance Criteria */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="tw-card-inset p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
              Original User Story ({item.userStoryId?.code})
            </h3>
            <p className="mt-2 text-sm text-[#E3EAEE]">{item.description}</p>

            <h4 className="mt-4 text-xs font-bold uppercase tracking-wider text-[#8796A0]">
              Related Requirements
            </h4>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(item.relatedRequirementIds || []).length > 0 ? (
                item.relatedRequirementIds.map((req) => (
                  <span
                    key={req._id}
                    className="rounded-lg border border-white/10 bg-[#171E23] px-2 py-0.5 text-[11px] font-medium text-[#B7C3CA]"
                  >
                    <strong className="font-mono text-[#F2F5F7]">{req.code}</strong>: {req.title}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#66757F]">None linked</span>
              )}
            </div>
          </div>

          <div className="tw-card-inset p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
              Acceptance Criteria ({(item.relatedAcceptanceCriteriaIds || []).length})
            </h3>
            {(item.relatedAcceptanceCriteriaIds || []).length > 0 ? (
              <ul className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1 text-xs text-[#B7C3CA]">
                {item.relatedAcceptanceCriteriaIds.map((ac) => (
                  <li key={ac._id} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                    <span className="font-mono font-bold text-[#77D9C1]">{ac.code}</span>{' '}
                    {ac.title ? <span className="font-semibold text-[#F2F5F7]">({ac.title})</span> : null}
                    <p className="mt-0.5">
                      <strong className="text-[#F2F5F7]">GIVEN</strong> {ac.given} <strong className="text-[#F2F5F7]">WHEN</strong> {ac.when}{' '}
                      <strong className="text-[#F2F5F7]">THEN</strong> {ac.then}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#66757F]">No linked acceptance criteria found.</p>
            )}
          </div>
        </div>

        {/* Editable Backlog Planning Fields */}
        <form onSubmit={handleSaveChanges} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                MoSCoW Priority
              </label>
              <select
                disabled={!canUpdate}
                value={draft.priority}
                onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs font-medium disabled:opacity-60"
              >
                <option value="must">Must Have</option>
                <option value="should">Should Have</option>
                <option value="could">Could Have</option>
                <option value="wont">Won&apos;t Have (Current Scope)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Business Value (1–100)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                disabled={!canUpdate}
                value={draft.businessValueScore}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, businessValueScore: e.target.value }))
                }
                className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Implementation Order
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                disabled={!canUpdate}
                value={draft.implementationOrder}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, implementationOrder: e.target.value }))
                }
                className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Story Points (Fibonacci)
              </label>
              <select
                disabled={!canEditAnything}
                value={draft.estimatedStoryPoints}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    estimatedStoryPoints: Number(e.target.value),
                    needsDecomposition: Number(e.target.value) >= 13 ? true : p.needsDecomposition,
                  }))
                }
                className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-xs font-medium disabled:opacity-60"
              >
                {STORY_POINT_OPTIONS.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt} {pt === 1 ? 'point' : 'points'}
                  </option>
                ))}
              </select>
              <p className="mt-0.5 text-[10px] text-[#66757F]">Relative effort, not hours</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Complexity Level
              </label>
              <select
                disabled={!canEditAnything}
                value={draft.complexityLevel}
                onChange={(e) => setDraft((p) => ({ ...p, complexityLevel: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs font-medium disabled:opacity-60"
              >
                {COMPLEXITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                MVP Classification
              </label>
              <select
                disabled={!canUpdate}
                value={draft.mvpClassification}
                onChange={(e) => setDraft((p) => ({ ...p, mvpClassification: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs font-medium disabled:opacity-60"
              >
                {MVP_CLASSIFICATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Recommended Role
              </label>
              <input
                type="text"
                maxLength={120}
                disabled={!canUpdate}
                value={draft.recommendedTeamRole}
                onChange={(e) => setDraft((p) => ({ ...p, recommendedTeamRole: e.target.value }))}
                placeholder="e.g. Backend Engineer"
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Priority Rationale
              </label>
              <textarea
                rows={3}
                disabled={!canUpdate}
                value={draft.priorityRationale}
                onChange={(e) => setDraft((p) => ({ ...p, priorityRationale: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Estimation Rationale
              </label>
              <textarea
                rows={3}
                disabled={!canEditAnything}
                value={draft.estimationRationale}
                onChange={(e) => setDraft((p) => ({ ...p, estimationRationale: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                MVP Scope Rationale
              </label>
              <textarea
                rows={3}
                disabled={!canUpdate}
                value={draft.mvpRationale}
                onChange={(e) => setDraft((p) => ({ ...p, mvpRationale: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-[#B7C3CA]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#E55B4D]" />
                Technical Risks (one per line)
              </label>
              <textarea
                rows={3}
                disabled={!canEditAnything}
                value={draft.technicalRisksText}
                onChange={(e) => setDraft((p) => ({ ...p, technicalRisksText: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">
                Estimation Assumptions (one per line)
              </label>
              <textarea
                rows={3}
                disabled={!canEditAnything}
                value={draft.estimationAssumptionsText}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, estimationAssumptionsText: e.target.value }))
                }
                className="tw-input mt-1 w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>
          </div>

          {/* Dependencies Editor */}
          <div className="tw-card-inset p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8796A0]">
                <GitBranch className="h-3.5 w-3.5 text-[#5ECBB0]" />
                Dependencies ({draft.dependencies.length})
              </h3>
              <span className="text-[11px] text-[#66757F]">
                Complexity: {COMPLEXITY_LABELS[draft.complexityLevel]} | Scope:{' '}
                {MVP_CLASSIFICATION_LABELS[draft.mvpClassification]}
              </span>
            </div>

            {draft.dependencies.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {draft.dependencies.map((dep) => {
                  const matched = allStories.find(
                    (s) => String(s._id) === String(dep.prerequisiteStoryId)
                  );
                  return (
                    <li
                      key={dep.prerequisiteStoryId}
                      className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#171E23] p-2.5 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#77D9C1]">
                          {dep.prerequisiteStoryCode || matched?.code || dep.prerequisiteStoryId}
                        </span>{' '}
                        <span className="font-medium text-[#F2F5F7]">
                          {dep.prerequisiteStoryTitle || matched?.title || ''}
                        </span>
                        <span className="ml-2 rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                          {DEPENDENCY_TYPE_LABELS[dep.dependencyType] || dep.dependencyType}
                        </span>
                        <p className="mt-0.5 text-[#8796A0]">{dep.reason}</p>
                      </div>
                      {canUpdate ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveDependency(dep.prerequisiteStoryId)}
                          className="rounded p-1 text-[#E55B4D] hover:bg-[#E55B4D]/15"
                          aria-label="Remove dependency"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#66757F]">No prerequisites configured.</p>
            )}

            {canUpdate && availablePrereqStories.length > 0 ? (
              <div className="mt-3 grid gap-2 border-t border-white/[0.08] pt-3 sm:grid-cols-12">
                <select
                  value={newDepStoryId}
                  onChange={(e) => setNewDepStoryId(e.target.value)}
                  className="tw-input px-2.5 py-1.5 text-xs sm:col-span-4"
                >
                  <option value="">Select prerequisite story...</option>
                  {availablePrereqStories.map((st) => (
                    <option key={st._id} value={st._id}>
                      [{st.code}] {st.title}
                    </option>
                  ))}
                </select>
                <select
                  value={newDepType}
                  onChange={(e) => setNewDepType(e.target.value)}
                  className="tw-input px-2.5 py-1.5 text-xs sm:col-span-2"
                >
                  {DEPENDENCY_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newDepReason}
                  onChange={(e) => setNewDepReason(e.target.value)}
                  placeholder="Reason for dependency..."
                  className="tw-input px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <button
                  type="button"
                  onClick={handleAddDependency}
                  className="tw-btn-secondary inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold sm:col-span-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
            >
              Close
            </button>
            {canEditAnything ? (
              <button
                type="submit"
                disabled={saving}
                className="tw-btn-primary rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : canUpdate
                    ? 'Save Backlog Item'
                    : 'Save Story Point Estimate'}
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </Modal>
  );
}
