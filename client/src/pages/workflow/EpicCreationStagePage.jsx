import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCheck,
  Layers,
  Lock,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AddInputModal from '../../components/AddInputModal';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge } from '../../components/RequirementBadges';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as workflowService from '../../services/workflowService';
import {
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  GENERATION_STATUS_CLASSES,
  GENERATION_STATUS_LABELS,
  PRIORITY_OPTIONS,
} from '../../utils/constants';

export default function EpicCreationStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [epics, setEpics] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('replace_unapproved');
  const [addInputModalOpen, setAddInputModalOpen] = useState(false);
  const [proposedUpdates, setProposedUpdates] = useState([]);
  const [applyingProposalId, setApplyingProposalId] = useState(null);
  const [deletingEpic, setDeletingEpic] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);
  const loadData = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setLoading(true);
      setError(null);
      try {
        const [prog, epicData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          workflowService.listEpics(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setEpics(epicData.epics || []);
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
  const canGenerate = permissions.includes('epic:generate');
  const canUpdate = permissions.includes('epic:update');
  const canApprove = permissions.includes('epic:approve');
  const canDelete = permissions.includes('epic:delete');

  const approvedReqCount = progress?.counts?.approvedRequirements ?? 0;
  const isLocked = approvedReqCount === 0;
  const approvedCount = epics.filter((e) => e.approvalStatus === 'approved').length;

  async function handleGenerate() {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const res = await workflowService.generateEpics(projectId, { mode: 'append' });
      setWarnings(res.insufficientContextWarnings || []);
      setNotice({
        variant: 'success',
        message: `Generated ${res.epics?.length || 0} epic${res.epics?.length === 1 ? '' : 's'} using Gemini AI. Review and approve epics below to proceed.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleConfirmRegenerate() {
    setRegenModalOpen(false);
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const res = await workflowService.regenerateEpics(projectId, {
        mode: regenMode,
        confirmReplace: regenMode === 'replace_all',
      });
      setWarnings(res.insufficientContextWarnings || []);
      setNotice({
        variant: 'success',
        message: `Regenerated ${res.epics?.length || 0} epics.`,
      });
      setSelectedIds([]);
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleAddInput(additionalInput) {
    setError(null);
    setNotice(null);
    const res = await workflowService.generateEpics(projectId, {
      mode: 'append',
      additionalInput,
    });
    setWarnings(res.insufficientContextWarnings || []);
    const proposals = (res.proposedUpdates || []).map((u) => ({
      ...u,
      draft: { ...u.proposed },
    }));
    setProposedUpdates(proposals);

    const createdCount = res.createdEpics?.length ?? res.epics?.length ?? 0;
    const updatedCount = res.updatedEpics?.length ?? 0;
    const proposedCount = proposals.length;
    const skippedCount = res.skippedDuplicatesCount ?? 0;

    const parts = [];
    if (createdCount > 0) {
      parts.push(`${createdCount} new epic${createdCount === 1 ? '' : 's'} added`);
    }
    if (updatedCount > 0) {
      parts.push(`${updatedCount} pending epic${updatedCount === 1 ? '' : 's'} refined`);
    }
    if (proposedCount > 0) {
      parts.push(
        `${proposedCount} proposed update${proposedCount === 1 ? '' : 's'} awaiting confirmation for approved/edited epics`
      );
    }
    if (skippedCount > 0) {
      parts.push(`${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped`);
    }

    setNotice({
      variant: parts.length > 0 ? 'success' : 'info',
      message:
        parts.length > 0
          ? `Additional input processed: ${parts.join(', ')}.`
          : 'Additional input analyzed — existing epics already cover the specified scope.',
    });
    loadData();
  }

  function updateProposalDraft(epicId, field, value) {
    setProposedUpdates((prev) =>
      prev.map((p) =>
        p.epicId === epicId ? { ...p, draft: { ...p.draft, [field]: value } } : p
      )
    );
  }

  async function handleApplyProposedEpic(proposal) {
    setApplyingProposalId(proposal.epicId);
    setError(null);
    try {
      await workflowService.updateEpic(projectId, proposal.epicId, {
        title: proposal.draft.title.trim(),
        description: proposal.draft.description.trim(),
        businessValue: proposal.draft.businessValue.trim(),
        suggestedPriority: proposal.draft.suggestedPriority,
        relatedRequirementIds: proposal.proposed.relatedRequirementIds,
      });
      setProposedUpdates((prev) => prev.filter((p) => p.epicId !== proposal.epicId));
      setNotice({
        variant: 'success',
        message: `Confirmed and updated ${proposal.code}. Existing Epic ID and relationships were preserved.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setApplyingProposalId(null);
    }
  }

  function handleDiscardProposedEpic(epicId) {
    setProposedUpdates((prev) => prev.filter((p) => p.epicId !== epicId));
  }

  function startEdit(epic) {
    setEditingId(epic._id);
    setEditDraft({
      title: epic.title,
      description: epic.description,
      businessValue: epic.businessValue,
      suggestedPriority: epic.suggestedPriority || 'should',
    });
  }

  async function handleSaveEdit(epicId) {
    setSavingEdit(true);
    setError(null);
    try {
      await workflowService.updateEpic(projectId, epicId, {
        title: editDraft.title.trim(),
        description: editDraft.description.trim(),
        businessValue: editDraft.businessValue.trim(),
        suggestedPriority: editDraft.suggestedPriority,
      });
      setEditingId(null);
      setEditDraft(null);
      setNotice({ variant: 'success', message: 'Epic updated.' });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSingleApproval(epicId, action) {
    setError(null);
    try {
      await workflowService.approveEpic(projectId, epicId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message: `Epic ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleBulkApprove(action = 'approve') {
    const idsToProcess =
      selectedIds.length > 0
        ? selectedIds
        : epics.filter((e) => e.approvalStatus !== 'approved').map((e) => e._id);
    if (idsToProcess.length === 0) return;

    setError(null);
    try {
      await workflowService.bulkApproveEpics(projectId, idsToProcess, action);
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `${idsToProcess.length} epic${idsToProcess.length === 1 ? '' : 's'} ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleConfirmDelete() {
    if (!deletingEpic) return;
    setDeleting(true);
    try {
      await workflowService.deleteEpic(projectId, deletingEpic._id);
      setDeletingEpic(null);
      setNotice({ variant: 'success', message: `Epic ${deletingEpic.code} deleted.` });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      setDeletingEpic(null);
    } finally {
      setDeleting(false);
    }
  }

  function toggleSelected(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading epics stage..." />
      </div>
    );
  }

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="epics"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGenerate ? (
              epics.length === 0 ? (
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[#EE703F]" />
                  {generating ? 'Generating Epics...' : 'Generate Epics with Gemini AI'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setAddInputModalOpen(true)}
                    className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                  >
                    <MessageSquarePlus className="h-4 w-4 text-[#67B8E3]" />
                    Add Input
                  </button>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setRegenModalOpen(true)}
                    className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                  >
                    <RefreshCw className="h-4 w-4 text-[#5ECBB0]" />
                    Regenerate Epics
                  </button>
                </>
              )
            ) : null}

            <button
              type="button"
              disabled={approvedCount === 0}
              onClick={() => navigate(`/projects/${projectId}/workflow/stories`)}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue to User Stories
              <ArrowRight className="h-4 w-4" />
            </button>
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

      {warnings.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Missing Context Identified by Gemini"
          message="Some requirements lacked detail. Review these gaps instead of relying on assumptions:"
          details={warnings.map((w, idx) => ({ field: `Gap ${idx + 1}`, message: w }))}
          onDismiss={() => setWarnings([])}
        />
      ) : null}

      {isLocked ? (
        <EmptyState
          icon={Lock}
          title="Epic Creation Locked"
          description="Only approved requirements can be used for Epic Generation. Approve at least one requirement first."
          action={
            <Link
              to={`/projects/${projectId}/workflow/requirements`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Requirement Collection
            </Link>
          }
        />
      ) : generating ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner size="lg" label="Generating traceable Epics with Google Gemini..." />
        </div>
      ) : epics.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No Epics Generated Yet"
          description="Click Generate Epics to let Gemini analyze your Product Vision and collected requirements into cohesive business Epics."
          action={
            canGenerate ? (
              <button
                type="button"
                onClick={handleGenerate}
                className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                Generate Epics with Gemini AI
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {proposedUpdates.length > 0 ? (
            <section className="space-y-3 rounded-2xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#F4D078]">
                    <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
                    Proposed Refinements to Approved / Edited Epics ({proposedUpdates.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#F4D078]/85">
                    Protected epics were not overwritten automatically. Review, edit if needed, and
                    confirm each update or discard it to keep the current version.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {proposedUpdates.map((proposal) => {
                  const isApplying = applyingProposalId === proposal.epicId;
                  return (
                    <div
                      key={proposal.epicId}
                      className="tw-card space-y-3 !border-[#E8B84B]/35 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                            {proposal.code}
                          </span>
                          <span className="rounded-full border border-[#E8B84B]/30 bg-[#E8B84B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F4D078]">
                            Confirmation Required ({proposal.approvalStatus})
                          </span>
                        </div>
                        <span className="text-xs text-[#8796A0]">
                          Current: <strong className="text-[#F2F5F7]">{proposal.current.title}</strong>
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Proposed Title
                          </label>
                          <input
                            type="text"
                            value={proposal.draft.title}
                            onChange={(e) =>
                              updateProposalDraft(proposal.epicId, 'title', e.target.value)
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Priority
                          </label>
                          <select
                            value={proposal.draft.suggestedPriority}
                            onChange={(e) =>
                              updateProposalDraft(
                                proposal.epicId,
                                'suggestedPriority',
                                e.target.value
                              )
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          >
                            {PRIORITY_OPTIONS.filter((p) => p.value !== 'unset').map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#B7C3CA]">
                          Proposed Description
                        </label>
                        <textarea
                          rows={2}
                          value={proposal.draft.description}
                          onChange={(e) =>
                            updateProposalDraft(proposal.epicId, 'description', e.target.value)
                          }
                          className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#B7C3CA]">
                          Proposed Business Value
                        </label>
                        <textarea
                          rows={2}
                          value={proposal.draft.businessValue}
                          onChange={(e) =>
                            updateProposalDraft(proposal.epicId, 'businessValue', e.target.value)
                          }
                          className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={() => handleDiscardProposedEpic(proposal.epicId)}
                          className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-60"
                        >
                          Keep Current Epic
                        </button>
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={() => handleApplyProposedEpic(proposal)}
                          className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isApplying ? 'Applying...' : 'Confirm & Apply Update'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Bulk Actions Bar */}
          {canApprove ? (
            <div className="tw-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="tw-tabular text-xs text-[#8796A0]">
                <strong className="text-[#F2F5F7]">{approvedCount}</strong> of <strong className="text-[#F2F5F7]">{epics.length}</strong> epics approved
                {selectedIds.length > 0 ? ` (${selectedIds.length} selected)` : ''}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBulkApprove('approve')}
                      className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Approve Selected ({selectedIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkApprove('reject')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
                    >
                      Reject Selected
                    </button>
                  </>
                ) : epics.some((e) => e.approvalStatus !== 'approved') ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApprove('approve')}
                    className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve All Pending Epics
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="space-y-4">
            {epics.map((epic) => {
              const isEditing = editingId === epic._id;
              const isChecked = selectedIds.includes(epic._id);
              const approvalCls =
                APPROVAL_STATUS_CLASSES[epic.approvalStatus] ||
                APPROVAL_STATUS_CLASSES.pending_review;
              const genCls =
                GENERATION_STATUS_CLASSES[epic.generationStatus] ||
                GENERATION_STATUS_CLASSES.generated;

              return (
                <div
                  key={epic._id}
                  className={`tw-card p-5 transition ${
                    epic.needsReview
                      ? '!border-[#E8B84B]/45 ring-1 ring-[#E8B84B]/25'
                      : epic.approvalStatus === 'approved'
                        ? '!border-[#5ECBB0]/35'
                        : ''
                  }`}
                >
                  {isEditing && editDraft ? (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Epic Title
                          </label>
                          <input
                            type="text"
                            value={editDraft.title}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, title: e.target.value }))
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Priority
                          </label>
                          <select
                            value={editDraft.suggestedPriority}
                            onChange={(e) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                suggestedPriority: e.target.value,
                              }))
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          >
                            {PRIORITY_OPTIONS.filter((p) => p.value !== 'unset').map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#B7C3CA]">
                          Description
                        </label>
                        <textarea
                          rows={3}
                          value={editDraft.description}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, description: e.target.value }))
                          }
                          className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#B7C3CA]">
                          Business Value
                        </label>
                        <textarea
                          rows={2}
                          value={editDraft.businessValue}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, businessValue: e.target.value }))
                          }
                          className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs font-medium"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(epic._id)}
                          className="tw-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          {savingEdit ? 'Saving...' : 'Save Epic'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {canApprove ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelected(epic._id)}
                            aria-label={`Select ${epic.code}`}
                            className="mt-1 h-4 w-4 accent-[#EE703F]"
                          />
                        ) : null}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F69B78]">
                              {epic.code}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalCls}`}
                            >
                              {APPROVAL_STATUS_LABELS[epic.approvalStatus] || epic.approvalStatus}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${genCls}`}
                            >
                              {GENERATION_STATUS_LABELS[epic.generationStatus] ||
                                epic.generationStatus}
                            </span>
                            <PriorityBadge priority={epic.suggestedPriority} />
                            {epic.needsReview ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F4D078]">
                                <AlertTriangle className="h-3 w-3" />
                                Needs Review
                              </span>
                            ) : null}
                          </div>

                          <h2 className="mt-2.5 text-lg font-semibold text-[#F2F5F7]">
                            {epic.title}
                          </h2>
                          <p className="mt-1 text-sm leading-relaxed text-[#B7C3CA]">
                            {epic.description}
                          </p>
                          <p className="tw-card-inset mt-2 px-3 py-2 text-xs text-[#B7C3CA]">
                            <strong className="text-[#F2F5F7]">Business Value:</strong>{' '}
                            {epic.businessValue}
                          </p>

                          {epic.needsReview && epic.needsReviewReason ? (
                            <p className="mt-2 text-xs font-medium text-[#F4D078]">
                              {epic.needsReviewReason}
                            </p>
                          ) : null}

                          {epic.missingInfoNotes?.length > 0 ? (
                            <div className="mt-2 rounded-lg border border-[#E8B84B]/30 bg-[#E8B84B]/10 px-3 py-2 text-xs text-[#F4D078]">
                              <strong>Missing Information Noted:</strong>{' '}
                              {epic.missingInfoNotes.join(' · ')}
                            </div>
                          ) : null}

                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium text-[#8796A0]">
                              Source Requirements:
                            </span>
                            {epic.relatedRequirementIds?.length > 0 ? (
                              epic.relatedRequirementIds.map((req) => (
                                <span
                                  key={req._id}
                                  className="rounded-md border border-white/10 bg-[#11171B] px-2 py-0.5 font-mono text-[11px] font-medium text-[#B7C3CA]"
                                  title={req.title}
                                >
                                  {req.code}: {req.title}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-[#66757F]">None linked</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canApprove && epic.approvalStatus !== 'approved' ? (
                          <button
                            type="button"
                            onClick={() => handleSingleApproval(epic._id, 'approve')}
                            className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        ) : null}
                        {canApprove && epic.approvalStatus === 'approved' ? (
                          <button
                            type="button"
                            onClick={() => handleSingleApproval(epic._id, 'reject')}
                            className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                          >
                            <X className="h-3.5 w-3.5" />
                            Unapprove
                          </button>
                        ) : null}
                        {canUpdate ? (
                          <button
                            type="button"
                            onClick={() => startEdit(epic)}
                            className="tw-btn-secondary rounded-lg p-1.5"
                            aria-label={`Edit ${epic.code}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => setDeletingEpic(epic)}
                            className="rounded-lg border border-white/10 bg-[#11171B] p-1.5 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                            aria-label={`Delete ${epic.code}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <AddInputModal
        isOpen={addInputModalOpen}
        onClose={() => setAddInputModalOpen(false)}
        onSubmit={handleAddInput}
        title="Add Input to Refine Epics"
        subtitle="Provide missing requirements, corrections, or new business needs without restarting."
        label="Additional Requirements or Refinements"
        placeholder="e.g., Add an epic for multi-factor authentication and role-based audit logging, or clarify that billing must support annual enterprise invoicing..."
        helperText="Existing and approved epics are preserved. Duplicates are automatically skipped."
        submittingLabel="Refining Epics with AI..."
      />

      {/* Regenerate Confirmation Modal */}
      {regenModalOpen ? (
        <ConfirmModal
          isOpen={regenModalOpen}
          onClose={() => setRegenModalOpen(false)}
          onConfirm={handleConfirmRegenerate}
          title="Regenerate Epics"
          message="Choose how to handle existing epics before calling Gemini AI:"
          confirmLabel="Regenerate Epics"
          variant={regenMode === 'replace_all' ? 'danger' : 'primary'}
        >
          <div className="space-y-2.5 text-left">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Keep approved epics</strong> and replace only unapproved/pending epics
                (Recommended)
              </span>
            </label>
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="regen-mode"
                checked={regenMode === 'append'}
                onChange={() => setRegenMode('append')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Append new epics</strong> while keeping all existing epics
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 p-2.5 text-xs text-[#F4A69E]">
              <input
                type="radio"
                name="regen-mode"
                checked={regenMode === 'replace_all'}
                onChange={() => setRegenMode('replace_all')}
                className="mt-0.5 accent-[#E55B4D]"
              />
              <span>
                <strong>Replace all epics</strong> (deletes existing epics, stories, and criteria)
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="epics"
        disableNext={approvedCount === 0}
      />

      <ConfirmModal
        isOpen={Boolean(deletingEpic)}
        onClose={() => setDeletingEpic(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Epic"
        message={
          deletingEpic ? `Delete ${deletingEpic.code} ("${deletingEpic.title}")?` : ''
        }
        confirmLabel="Confirm Delete"
      />
    </div>
  );
}
