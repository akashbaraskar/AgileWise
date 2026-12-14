import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCheck,
  FileCheck2,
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
} from '../../utils/constants';

export default function AcceptanceCriteriaStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [stories, setStories] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [storyFilter, setStoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('replace_unapproved');
  const [addInputModalOpen, setAddInputModalOpen] = useState(false);
  const [proposedUpdates, setProposedUpdates] = useState([]);
  const [applyingProposalId, setApplyingProposalId] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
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
        const [prog, storyData, criteriaData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          workflowService.listStories(projectId),
          workflowService.listCriteria(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setStories(storyData.stories || []);
        setCriteria(criteriaData.criteria || []);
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
  const canGenerate = permissions.includes('criteria:generate');
  const canUpdate = permissions.includes('criteria:update');
  const canApprove = permissions.includes('criteria:approve');
  const canDelete = permissions.includes('criteria:delete');

  const approvedStories = useMemo(
    () => stories.filter((s) => s.approvalStatus === 'approved'),
    [stories]
  );
  const isLocked = approvedStories.length === 0;
  const approvedCriteriaCount = criteria.filter((c) => c.approvalStatus === 'approved').length;
  const pendingCriteriaCount = criteria.filter((c) => c.approvalStatus === 'pending_review').length;
  const allRequiredCriteriaApproved =
    criteria.length > 0 && approvedCriteriaCount > 0 && pendingCriteriaCount === 0;

  const filteredCriteria = useMemo(() => {
    if (storyFilter === 'all') return criteria;
    return criteria.filter((c) => (c.userStoryId?._id || c.userStoryId) === storyFilter);
  }, [criteria, storyFilter]);

  const criteriaByStory = useMemo(() => {
    const map = new Map();
    for (const st of approvedStories) {
      map.set(st._id, { story: st, items: [] });
    }
    for (const c of filteredCriteria) {
      const sId = c.userStoryId?._id || c.userStoryId;
      if (!map.has(sId)) {
        map.set(sId, { story: c.userStoryId, items: [] });
      }
      map.get(sId).items.push(c);
    }
    return Array.from(map.values()).filter(
      (g) => storyFilter === 'all' || (g.story?._id || '') === storyFilter
    );
  }, [approvedStories, filteredCriteria, storyFilter]);

  async function handleGenerate(targetStoryIds = []) {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const effectiveIds =
        targetStoryIds.length > 0
          ? targetStoryIds
          : storyFilter !== 'all'
            ? [storyFilter]
            : [];
      const res = await workflowService.generateCriteria(projectId, {
        storyIds: effectiveIds,
        mode: 'append',
      });
      setNotice({
        variant: 'success',
        message: `Generated ${res.criteria?.length || 0} Given-When-Then acceptance criteria.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleAddInput(additionalInputText) {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const effectiveIds = storyFilter !== 'all' ? [storyFilter] : [];
      const res = await workflowService.generateCriteria(projectId, {
        storyIds: effectiveIds,
        mode: 'append',
        additionalInput: additionalInputText,
      });
      setAddInputModalOpen(false);
      setProposedUpdates(res.proposedUpdates || []);
      setNotice({
        variant: 'success',
        message: `Refinement processed: ${res.createdCriteria?.length || 0} new criteria added, ${res.proposedUpdates?.length || 0} update(s) queued for confirmation.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleApplyProposal(proposal) {
    setApplyingProposalId(proposal.criteriaId);
    setError(null);
    try {
      await workflowService.updateCriterion(projectId, proposal.criteriaId, {
        title: proposal.proposed.title,
        given: proposal.proposed.given,
        when: proposal.proposed.when,
        then: proposal.proposed.then,
      });
      setProposedUpdates((prev) => prev.filter((p) => p.criteriaId !== proposal.criteriaId));
      setNotice({ variant: 'success', message: `Applied update to ${proposal.code}.` });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setApplyingProposalId(null);
    }
  }

  async function handleConfirmRegenerate() {
    setRegenModalOpen(false);
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const effectiveIds = storyFilter !== 'all' ? [storyFilter] : [];
      const res = await workflowService.regenerateCriteria(projectId, {
        storyIds: effectiveIds,
        mode: regenMode,
        confirmReplace: regenMode === 'replace_all',
      });
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `Regenerated ${res.criteria?.length || 0} acceptance criteria.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setEditDraft({
      title: item.title || '',
      given: item.given,
      when: item.when,
      then: item.then,
    });
  }

  async function handleSaveEdit(criteriaId) {
    setSavingEdit(true);
    setError(null);
    try {
      await workflowService.updateCriterion(projectId, criteriaId, {
        title: editDraft.title.trim(),
        given: editDraft.given.trim(),
        when: editDraft.when.trim(),
        then: editDraft.then.trim(),
      });
      setEditingId(null);
      setEditDraft(null);
      setNotice({ variant: 'success', message: 'Acceptance criterion updated.' });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSingleApproval(criteriaId, action) {
    setError(null);
    try {
      await workflowService.approveCriterion(projectId, criteriaId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message: `Acceptance criterion ${action === 'approve' ? 'approved' : 'rejected'}.`,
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
        : filteredCriteria.filter((c) => c.approvalStatus !== 'approved').map((c) => c._id);
    if (idsToProcess.length === 0) return;

    setError(null);
    try {
      await workflowService.bulkApproveCriteria(projectId, idsToProcess, action);
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `${idsToProcess.length} acceptance criteri${idsToProcess.length === 1 ? 'on' : 'a'} ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await workflowService.deleteCriterion(projectId, deletingItem._id);
      setDeletingItem(null);
      setNotice({ variant: 'success', message: `Acceptance criterion ${deletingItem.code} deleted.` });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      setDeletingItem(null);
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
        <Spinner size="lg" label="Loading acceptance criteria stage..." />
      </div>
    );
  }

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="acceptance-criteria"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGenerate ? (
              criteria.length === 0 ? (
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerate([])}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[#EE703F]" />
                  {generating ? 'Generating Criteria...' : 'Generate Acceptance Criteria'}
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
                    Regenerate Criteria
                  </button>
                </>
              )
            ) : null}

            <Link
              to={`/projects/${projectId}/workflow/review`}
              className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
            >
              Overview &amp; Traceability
            </Link>

            {allRequiredCriteriaApproved ? (
              <button
                type="button"
                onClick={() => navigate(`/projects/${projectId}/workflow/backlog`)}
                className="tw-btn-mint inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Continue to Product Backlog &amp; Prioritisation
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        }
      />

      {proposedUpdates.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#F4D078]">
            <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
            Proposed Refinements to Approved Criteria ({proposedUpdates.length})
          </h2>
          <div className="space-y-2.5">
            {proposedUpdates.map((proposal) => (
              <div
                key={proposal.criteriaId}
                className="tw-card flex flex-col justify-between gap-3 !border-[#E8B84B]/35 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-[#F2F5F7]">
                    {proposal.code}: {proposal.proposed?.title}
                  </p>
                  <p className="text-xs text-[#B7C3CA]">
                    GIVEN {proposal.proposed?.given} · WHEN {proposal.proposed?.when} · THEN{' '}
                    {proposal.proposed?.then}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={applyingProposalId === proposal.criteriaId}
                    onClick={() => handleApplyProposal(proposal)}
                    className="tw-btn-mint rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    {applyingProposalId === proposal.criteriaId ? 'Applying...' : 'Apply Update'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProposedUpdates((prev) =>
                        prev.filter((p) => p.criteriaId !== proposal.criteriaId)
                      )
                    }
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs font-medium"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {allRequiredCriteriaApproved ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#77D9C1]">
              Requirement Engineering Completed
            </p>
            <p className="mt-0.5 text-xs text-[#B7C3CA]">
              All required acceptance criteria have been approved. Proceed to organize and prioritize
              your AI-powered Product Backlog &amp; Prioritisation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/projects/${projectId}/workflow/backlog`)}
            className="tw-btn-mint inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Continue to Product Backlog &amp; Prioritisation
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : null}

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

      {isLocked ? (
        <EmptyState
          icon={Lock}
          title="Acceptance Criteria Stage Locked"
          description="Only approved User Stories can receive Acceptance Criteria. Approve at least one User Story first."
          action={
            <Link
              to={`/projects/${projectId}/workflow/stories`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to User Stories
            </Link>
          }
        />
      ) : generating ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner
            size="lg"
            label="Generating Given-When-Then Acceptance Criteria with Gemini..."
          />
        </div>
      ) : (
        <>
          <div className="tw-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="ac-story-filter" className="text-xs font-medium text-[#B7C3CA]">
                Approved User Story:
              </label>
              <select
                id="ac-story-filter"
                value={storyFilter}
                onChange={(e) => setStoryFilter(e.target.value)}
                className="tw-input px-3 py-1.5 text-xs font-medium"
              >
                <option value="all">All Approved Stories ({approvedStories.length})</option>
                {approvedStories.map((st) => (
                  <option key={st._id} value={st._id}>
                    [{st.code}] {st.title}
                  </option>
                ))}
              </select>
              <span className="tw-tabular text-xs text-[#8796A0]">
                <strong className="text-[#F2F5F7]">{approvedCriteriaCount}</strong> of <strong className="text-[#F2F5F7]">{criteria.length}</strong>{' '}
                criteria approved
              </span>
            </div>

            {canApprove && filteredCriteria.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApprove('approve')}
                    className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve Selected ({selectedIds.length})
                  </button>
                ) : filteredCriteria.some((c) => c.approvalStatus !== 'approved') ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApprove('approve')}
                    className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve All Pending Criteria
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {criteria.length === 0 ? (
            <EmptyState
              icon={FileCheck2}
              title="No Acceptance Criteria Generated Yet"
              description="Generate clear, testable Given-When-Then acceptance criteria for your approved User Stories."
              action={
                canGenerate ? (
                  <button
                    type="button"
                    onClick={() => handleGenerate([])}
                    className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    <Sparkles className="h-4 w-4" />
                    Generate Acceptance Criteria
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="space-y-5">
              {criteriaByStory.map(({ story, items }) => (
                <section
                  key={story?._id || 'unknown'}
                  className="tw-card p-5"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-[#F69B78]">
                          {story?.code}
                        </span>
                        <h2 className="text-base font-semibold text-[#F2F5F7]">{story?.title}</h2>
                      </div>
                      {story?.description ? (
                        <p className="mt-1 text-xs text-[#8796A0]">{story.description}</p>
                      ) : null}
                    </div>

                    {canGenerate && story?._id && items.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleGenerate([story._id])}
                        className="tw-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#EE703F]" />
                        Generate for Story
                      </button>
                    ) : null}
                  </div>

                  {items.length === 0 ? (
                    <p className="mt-3 text-xs text-[#8796A0]">
                      No criteria generated for this user story yet.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {items.map((item) => {
                        const isEditing = editingId === item._id;
                        const isChecked = selectedIds.includes(item._id);
                        const approvalCls =
                          APPROVAL_STATUS_CLASSES[item.approvalStatus] ||
                          APPROVAL_STATUS_CLASSES.pending_review;
                        const genCls =
                          GENERATION_STATUS_CLASSES[item.generationStatus] ||
                          GENERATION_STATUS_CLASSES.generated;

                        return (
                          <div
                            key={item._id}
                            className={`rounded-xl border p-4 ${
                              item.needsReview
                                ? 'border-[#E8B84B]/40 bg-[#E8B84B]/8'
                                : item.approvalStatus === 'approved'
                                  ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/6'
                                  : 'border-white/[0.08] bg-[#11171B]'
                            }`}
                          >
                            {isEditing && editDraft ? (
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-xs font-medium text-[#B7C3CA]">
                                    Scenario Title (optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={editDraft.title}
                                    onChange={(e) =>
                                      setEditDraft((p) => ({ ...p, title: e.target.value }))
                                    }
                                    className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                                  />
                                </div>
                                <div className="grid gap-3 sm:grid-cols-3">
                                  <div>
                                    <label className="block text-xs font-bold text-[#F69B78]">
                                      GIVEN
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={editDraft.given}
                                      onChange={(e) =>
                                        setEditDraft((p) => ({ ...p, given: e.target.value }))
                                      }
                                      className="tw-input mt-1 w-full px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold text-[#8FD0F0]">
                                      WHEN
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={editDraft.when}
                                      onChange={(e) =>
                                        setEditDraft((p) => ({ ...p, when: e.target.value }))
                                      }
                                      className="tw-input mt-1 w-full px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold text-[#77D9C1]">
                                      THEN
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={editDraft.then}
                                      onChange={(e) =>
                                        setEditDraft((p) => ({ ...p, then: e.target.value }))
                                      }
                                      className="tw-input mt-1 w-full px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditDraft(null);
                                    }}
                                    className="tw-btn-secondary rounded-lg px-3 py-1 text-xs font-medium"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingEdit}
                                    onClick={() => handleSaveEdit(item._id)}
                                    className="tw-btn-primary rounded-lg px-3 py-1 text-xs font-semibold disabled:opacity-60"
                                  >
                                    {savingEdit ? 'Saving...' : 'Save Criterion'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  {canApprove ? (
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => toggleSelected(item._id)}
                                      aria-label={`Select ${item.code}`}
                                      className="mt-1 h-4 w-4 accent-[#EE703F]"
                                    />
                                  ) : null}

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="rounded border border-white/10 bg-[#171E23] px-2 py-0.5 font-mono text-[11px] font-bold text-[#77D9C1]">
                                        {item.code}
                                      </span>
                                      {item.title ? (
                                        <span className="text-xs font-semibold text-[#F2F5F7]">
                                          {item.title}
                                        </span>
                                      ) : null}
                                      <span
                                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${approvalCls}`}
                                      >
                                        {APPROVAL_STATUS_LABELS[item.approvalStatus] ||
                                          item.approvalStatus}
                                      </span>
                                      <span
                                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${genCls}`}
                                      >
                                        {GENERATION_STATUS_LABELS[item.generationStatus] ||
                                          item.generationStatus}
                                      </span>
                                      {item.needsReview ? (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                                          <AlertTriangle className="h-3 w-3" />
                                          Review Needed
                                        </span>
                                      ) : null}
                                    </div>

                                    <div className="mt-2 space-y-1 text-xs leading-relaxed text-[#E3EAEE]">
                                      <p>
                                        <span className="inline-block w-14 font-bold text-[#F69B78]">
                                          GIVEN
                                        </span>{' '}
                                        {item.given}
                                      </p>
                                      <p>
                                        <span className="inline-block w-14 font-bold text-[#8FD0F0]">
                                          WHEN
                                        </span>{' '}
                                        {item.when}
                                      </p>
                                      <p>
                                        <span className="inline-block w-14 font-bold text-[#77D9C1]">
                                          THEN
                                        </span>{' '}
                                        {item.then}
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {canApprove && item.approvalStatus !== 'approved' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSingleApproval(item._id, 'approve')}
                                      className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Approve
                                    </button>
                                  ) : null}
                                  {canApprove && item.approvalStatus === 'approved' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSingleApproval(item._id, 'reject')}
                                      className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Unapprove
                                    </button>
                                  ) : null}
                                  {canUpdate ? (
                                    <button
                                      type="button"
                                      onClick={() => startEdit(item)}
                                      className="tw-btn-secondary rounded-lg p-1.5"
                                      aria-label={`Edit ${item.code}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                  ) : null}
                                  {canDelete ? (
                                    <button
                                      type="button"
                                      onClick={() => setDeletingItem(item)}
                                      className="rounded-lg border border-white/10 bg-[#171E23] p-1.5 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                                      aria-label={`Delete ${item.code}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="acceptance-criteria"
        disableNext={!allRequiredCriteriaApproved}
      />

      <AddInputModal
        isOpen={addInputModalOpen}
        onClose={() => setAddInputModalOpen(false)}
        loading={generating}
        onSubmit={handleAddInput}
        title="Add Input for Acceptance Criteria"
        subtitle="Specify missing edge cases, security/validation rules, error conditions, or compliance constraints."
        label="Additional Edge Cases / Test Conditions"
        placeholder="e.g., Add negative validation for expired tokens and concurrent booking lock checks..."
        submitLabel="Refine Acceptance Criteria"
        helperText="Approved acceptance criteria remain preserved; proposed changes are queued for review."
        submittingLabel="Refining Criteria with AI..."
      />

      {regenModalOpen ? (
        <ConfirmModal
          isOpen={regenModalOpen}
          onClose={() => setRegenModalOpen(false)}
          onConfirm={handleConfirmRegenerate}
          title="Regenerate Acceptance Criteria"
          message="Choose how to handle existing criteria before calling Gemini AI:"
          confirmLabel="Regenerate Criteria"
          variant={regenMode === 'replace_all' ? 'danger' : 'primary'}
        >
          <div className="space-y-2.5 text-left">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="ac-regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Keep approved criteria</strong> and replace only unapproved/pending items
                (Recommended)
              </span>
            </label>
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="ac-regen-mode"
                checked={regenMode === 'append'}
                onChange={() => setRegenMode('append')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Append new criteria</strong> while keeping existing criteria
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 p-2.5 text-xs text-[#F4A69E]">
              <input
                type="radio"
                name="ac-regen-mode"
                checked={regenMode === 'replace_all'}
                onChange={() => setRegenMode('replace_all')}
                className="mt-0.5 accent-[#E55B4D]"
              />
              <span>
                <strong>Replace all criteria</strong> for the selected scope
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Acceptance Criterion"
        message={deletingItem ? `Delete ${deletingItem.code}?` : ''}
        confirmLabel="Confirm Delete"
      />
    </div>
  );
}
