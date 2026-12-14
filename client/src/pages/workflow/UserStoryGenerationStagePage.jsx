import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCheck,
  Lock,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  ScrollText,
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
  STORY_POINT_OPTIONS,
} from '../../utils/constants';

export default function UserStoryGenerationStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [epics, setEpics] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [epicFilter, setEpicFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('replace_unapproved');
  const [addInputModalOpen, setAddInputModalOpen] = useState(false);
  const [proposedUpdates, setProposedUpdates] = useState([]);
  const [applyingProposalId, setApplyingProposalId] = useState(null);
  const [deletingStory, setDeletingStory] = useState(null);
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
        const [prog, epicData, storyData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          workflowService.listEpics(projectId),
          workflowService.listStories(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setEpics(epicData.epics || []);
        setStories(storyData.stories || []);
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
  const canGenerate = permissions.includes('story:generate');
  const canUpdate = permissions.includes('story:update');
  const canApprove = permissions.includes('story:approve');
  const canDelete = permissions.includes('story:delete');

  const approvedEpics = useMemo(
    () => epics.filter((e) => e.approvalStatus === 'approved'),
    [epics]
  );
  const isLocked = approvedEpics.length === 0;
  const approvedStoryCount = stories.filter((s) => s.approvalStatus === 'approved').length;

  const filteredStories = useMemo(() => {
    if (epicFilter === 'all') return stories;
    return stories.filter((s) => (s.epicId?._id || s.epicId) === epicFilter);
  }, [stories, epicFilter]);

  async function handleGenerate() {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const targetEpicIds = epicFilter !== 'all' ? [epicFilter] : [];
      const res = await workflowService.generateStories(projectId, {
        epicIds: targetEpicIds,
        mode: 'append',
      });
      setNotice({
        variant: 'success',
        message: `Generated ${res.stories?.length || 0} user stor${res.stories?.length === 1 ? 'y' : 'ies'} from approved epics.`,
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
      const targetEpicIds = epicFilter !== 'all' ? [epicFilter] : [];
      const res = await workflowService.regenerateStories(projectId, {
        epicIds: targetEpicIds,
        mode: regenMode,
        confirmReplace: regenMode === 'replace_all',
      });
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `Regenerated ${res.stories?.length || 0} user stories.`,
      });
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
    const targetEpicIds = epicFilter !== 'all' ? [epicFilter] : [];
    const res = await workflowService.generateStories(projectId, {
      epicIds: targetEpicIds,
      mode: 'append',
      additionalInput,
    });
    const proposals = (res.proposedUpdates || []).map((u) => ({
      ...u,
      draft: {
        ...u.proposed,
        estimatedStoryPoints: u.proposed.estimatedStoryPoints ?? '',
      },
    }));
    setProposedUpdates(proposals);

    const createdCount = res.createdStories?.length ?? res.stories?.length ?? 0;
    const updatedCount = res.updatedStories?.length ?? 0;
    const proposedCount = proposals.length;
    const skippedCount = res.skippedDuplicatesCount ?? 0;

    const parts = [];
    if (createdCount > 0) {
      parts.push(`${createdCount} new user stor${createdCount === 1 ? 'y' : 'ies'} added`);
    }
    if (updatedCount > 0) {
      parts.push(`${updatedCount} pending stor${updatedCount === 1 ? 'y' : 'ies'} refined`);
    }
    if (proposedCount > 0) {
      parts.push(
        `${proposedCount} proposed update${proposedCount === 1 ? '' : 's'} awaiting manual review`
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
          : 'Additional input analyzed — existing user stories already cover the specified scope.',
    });
    loadData();
  }

  function updateProposalDraft(storyId, field, value) {
    setProposedUpdates((prev) =>
      prev.map((p) =>
        p.storyId === storyId ? { ...p, draft: { ...p.draft, [field]: value } } : p
      )
    );
  }

  async function handleApplyProposedStory(proposal) {
    setApplyingProposalId(proposal.storyId);
    setError(null);
    try {
      const pts =
        proposal.draft.estimatedStoryPoints === '' || proposal.draft.estimatedStoryPoints === null
          ? null
          : Number(proposal.draft.estimatedStoryPoints);
      await workflowService.updateStory(projectId, proposal.storyId, {
        title: proposal.draft.title.trim(),
        userRole: proposal.draft.userRole.trim(),
        goal: proposal.draft.goal.trim(),
        businessBenefit: proposal.draft.businessBenefit.trim(),
        suggestedPriority: proposal.draft.suggestedPriority,
        estimatedStoryPoints: pts,
        relatedRequirementIds: proposal.proposed.relatedRequirementIds,
      });
      setProposedUpdates((prev) => prev.filter((p) => p.storyId !== proposal.storyId));
      setNotice({
        variant: 'success',
        message: proposal.hasAcceptanceCriteria
          ? `Saved updates to ${proposal.code}. Linked acceptance criteria were preserved and flagged for review.`
          : `Saved updates to ${proposal.code}. Epic and requirement relationships were preserved.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setApplyingProposalId(null);
    }
  }

  function handleDiscardProposedStory(storyId) {
    setProposedUpdates((prev) => prev.filter((p) => p.storyId !== storyId));
  }

  function startEdit(story) {
    setEditingId(story._id);
    setEditDraft({
      title: story.title,
      userRole: story.userRole,
      goal: story.goal,
      businessBenefit: story.businessBenefit,
      suggestedPriority: story.suggestedPriority || 'should',
      estimatedStoryPoints: story.estimatedStoryPoints ?? '',
    });
  }

  async function handleSaveEdit(storyId) {
    setSavingEdit(true);
    setError(null);
    try {
      const pts =
        editDraft.estimatedStoryPoints === '' || editDraft.estimatedStoryPoints === null
          ? null
          : Number(editDraft.estimatedStoryPoints);
      await workflowService.updateStory(projectId, storyId, {
        title: editDraft.title.trim(),
        userRole: editDraft.userRole.trim(),
        goal: editDraft.goal.trim(),
        businessBenefit: editDraft.businessBenefit.trim(),
        suggestedPriority: editDraft.suggestedPriority,
        estimatedStoryPoints: pts,
      });
      setEditingId(null);
      setEditDraft(null);
      setNotice({ variant: 'success', message: 'User story updated.' });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSingleApproval(storyId, action) {
    setError(null);
    try {
      await workflowService.approveStory(projectId, storyId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message: `User story ${action === 'approve' ? 'approved' : 'rejected'}.`,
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
        : filteredStories.filter((s) => s.approvalStatus !== 'approved').map((s) => s._id);
    if (idsToProcess.length === 0) return;

    setError(null);
    try {
      await workflowService.bulkApproveStories(projectId, idsToProcess, action);
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `${idsToProcess.length} user stor${idsToProcess.length === 1 ? 'y' : 'ies'} ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleConfirmDelete() {
    if (!deletingStory) return;
    setDeleting(true);
    try {
      await workflowService.deleteStory(projectId, deletingStory._id);
      setDeletingStory(null);
      setNotice({ variant: 'success', message: `User story ${deletingStory.code} deleted.` });
      await loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      setDeletingStory(null);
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
        <Spinner size="lg" label="Loading user stories stage..." />
      </div>
    );
  }

  const oversizedStories = stories.filter((s) => Number(s.storyPoints) >= 13);

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="stories"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGenerate ? (
              stories.length === 0 ? (
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[#EE703F]" />
                  {generating ? 'Generating Stories...' : 'Generate User Stories'}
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
                    Regenerate Stories
                  </button>
                </>
              )
            ) : null}

            <button
              type="button"
              disabled={approvedStoryCount === 0}
              onClick={() => navigate(`/projects/${projectId}/workflow/acceptance-criteria`)}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue to Acceptance Criteria
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {oversizedStories.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Oversized User Stories Detected (13+ Story Points)"
          message={`Consider splitting large stories into smaller vertical slices before Acceptance Criteria & Backlog: ${oversizedStories
            .map((s) => `${s.code} (${s.storyPoints} pts)`)
            .join(', ')}`}
        />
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
          title="User Story Generation Locked"
          description="Only approved Epics can be decomposed into User Stories. Review and approve at least one Epic first."
          action={
            <Link
              to={`/projects/${projectId}/workflow/epics`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Epic Creation
            </Link>
          }
        />
      ) : generating ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner size="lg" label="Generating User Stories from approved Epics with Gemini..." />
        </div>
      ) : (
        <>
          {/* Filter + Bulk Bar */}
          <div className="tw-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="story-epic-filter" className="text-xs font-medium text-[#B7C3CA]">
                Parent Approved Epic:
              </label>
              <select
                id="story-epic-filter"
                value={epicFilter}
                onChange={(e) => setEpicFilter(e.target.value)}
                className="tw-input px-3 py-1.5 text-xs font-medium"
              >
                <option value="all">All Approved Epics ({approvedEpics.length})</option>
                {approvedEpics.map((ep) => (
                  <option key={ep._id} value={ep._id}>
                    [{ep.code}] {ep.title}
                  </option>
                ))}
              </select>
              <span className="tw-tabular text-xs text-[#8796A0]">
                <strong className="text-[#F2F5F7]">{approvedStoryCount}</strong> of <strong className="text-[#F2F5F7]">{stories.length}</strong> approved
              </span>
            </div>

            {canApprove && filteredStories.length > 0 ? (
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
                ) : filteredStories.some((s) => s.approvalStatus !== 'approved') ? (
                  <button
                    type="button"
                    onClick={() => handleBulkApprove('approve')}
                    className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve All Pending Stories
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {proposedUpdates.length > 0 ? (
            <section className="space-y-3 rounded-2xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-5">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#F4D078]">
                  <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
                  Proposed Updates to Protected / Linked User Stories ({proposedUpdates.length})
                </h2>
                <p className="mt-0.5 text-xs text-[#F4D078]/85">
                  Approved, edited, or criteria-linked stories are never overwritten silently. Edit
                  if needed and manually save changes, or discard to keep the existing story.
                </p>
              </div>

              <div className="space-y-3">
                {proposedUpdates.map((proposal) => {
                  const isApplying = applyingProposalId === proposal.storyId;
                  return (
                    <div
                      key={proposal.storyId}
                      className="tw-card space-y-3 !border-[#E8B84B]/35 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                            {proposal.code}
                          </span>
                          {proposal.epicCode ? (
                            <span className="rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F69B78]">
                              {proposal.epicCode}
                            </span>
                          ) : null}
                          {proposal.hasAcceptanceCriteria ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/30 bg-[#E8B84B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F4D078]">
                              <AlertTriangle className="h-3 w-3" />
                              {proposal.criteriaCount} linked Acceptance Criteria will be flagged for
                              review
                            </span>
                          ) : null}
                        </div>
                        <span className="text-xs text-[#8796A0]">
                          Current: <strong className="text-[#F2F5F7]">{proposal.current.title}</strong>
                        </span>
                      </div>

                      <p className="tw-card-inset px-3 py-2 text-xs text-[#B7C3CA]">
                        <strong className="text-[#F2F5F7]">Current story:</strong> {proposal.current.description}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Proposed Title
                          </label>
                          <input
                            type="text"
                            value={proposal.draft.title}
                            onChange={(e) =>
                              updateProposalDraft(proposal.storyId, 'title', e.target.value)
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
                                proposal.storyId,
                                'suggestedPriority',
                                e.target.value
                              )
                            }
                            className="tw-input mt-1 w-full px-2.5 py-1.5 text-sm"
                          >
                            {PRIORITY_OPTIONS.filter((p) => p.value !== 'unset').map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Story Points
                          </label>
                          <select
                            value={proposal.draft.estimatedStoryPoints}
                            onChange={(e) =>
                              updateProposalDraft(
                                proposal.storyId,
                                'estimatedStoryPoints',
                                e.target.value
                              )
                            }
                            className="tw-input tw-tabular mt-1 w-full px-2.5 py-1.5 text-sm"
                          >
                            <option value="">Unestimated</option>
                            {STORY_POINT_OPTIONS.map((pt) => (
                              <option key={pt} value={pt}>
                                {pt} pts
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            As a (User Role)
                          </label>
                          <input
                            type="text"
                            value={proposal.draft.userRole}
                            onChange={(e) =>
                              updateProposalDraft(proposal.storyId, 'userRole', e.target.value)
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            I want to (Goal)
                          </label>
                          <input
                            type="text"
                            value={proposal.draft.goal}
                            onChange={(e) =>
                              updateProposalDraft(proposal.storyId, 'goal', e.target.value)
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            So that (Business Benefit)
                          </label>
                          <input
                            type="text"
                            value={proposal.draft.businessBenefit}
                            onChange={(e) =>
                              updateProposalDraft(
                                proposal.storyId,
                                'businessBenefit',
                                e.target.value
                              )
                            }
                            className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={() => handleDiscardProposedStory(proposal.storyId)}
                          className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-60"
                        >
                          Keep Current Story
                        </button>
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={() => handleApplyProposedStory(proposal)}
                          className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isApplying ? 'Saving...' : 'Approve & Save Changes'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {filteredStories.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="No User Stories Generated Yet"
              description="Generate independent As a / I want / So that user stories from your approved Epics."
              action={
                canGenerate ? (
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    <Sparkles className="h-4 w-4" />
                    Generate User Stories
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredStories.map((story) => {
                const isEditing = editingId === story._id;
                const isChecked = selectedIds.includes(story._id);
                const approvalCls =
                  APPROVAL_STATUS_CLASSES[story.approvalStatus] ||
                  APPROVAL_STATUS_CLASSES.pending_review;
                const genCls =
                  GENERATION_STATUS_CLASSES[story.generationStatus] ||
                  GENERATION_STATUS_CLASSES.generated;

                return (
                  <div
                    key={story._id}
                    className={`tw-card p-5 transition ${
                      story.needsReview
                        ? '!border-[#E8B84B]/45 ring-1 ring-[#E8B84B]/25'
                        : story.approvalStatus === 'approved'
                          ? '!border-[#5ECBB0]/35'
                          : ''
                    }`}
                  >
                    {isEditing && editDraft ? (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-4">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#B7C3CA]">Title</label>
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
                              className="tw-input mt-1 w-full px-2.5 py-1.5 text-sm"
                            >
                              {PRIORITY_OPTIONS.filter((p) => p.value !== 'unset').map((p) => (
                                <option key={p.value} value={p.value}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#B7C3CA]">
                              Story Points
                            </label>
                            <select
                              value={editDraft.estimatedStoryPoints}
                              onChange={(e) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  estimatedStoryPoints: e.target.value,
                                }))
                              }
                              className="tw-input tw-tabular mt-1 w-full px-2.5 py-1.5 text-sm"
                            >
                              <option value="">Unestimated</option>
                              {STORY_POINT_OPTIONS.map((pt) => (
                                <option key={pt} value={pt}>
                                  {pt} pts
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="block text-xs font-medium text-[#B7C3CA]">
                              As a (User Role)
                            </label>
                            <input
                              type="text"
                              value={editDraft.userRole}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, userRole: e.target.value }))
                              }
                              className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#B7C3CA]">
                              I want to (Goal)
                            </label>
                            <input
                              type="text"
                              value={editDraft.goal}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, goal: e.target.value }))
                              }
                              className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#B7C3CA]">
                              So that (Business Benefit)
                            </label>
                            <input
                              type="text"
                              value={editDraft.businessBenefit}
                              onChange={(e) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  businessBenefit: e.target.value,
                                }))
                              }
                              className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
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
                            className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs font-medium"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => handleSaveEdit(story._id)}
                            className="tw-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                          >
                            {savingEdit ? 'Saving...' : 'Save Story'}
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
                              onChange={() => toggleSelected(story._id)}
                              aria-label={`Select ${story.code}`}
                              className="mt-1 h-4 w-4 accent-[#EE703F]"
                            />
                          ) : null}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                                {story.code}
                              </span>
                              {story.epicId ? (
                                <span className="rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F69B78]">
                                  {story.epicId.code}: {story.epicId.title}
                                </span>
                              ) : null}
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalCls}`}
                              >
                                {APPROVAL_STATUS_LABELS[story.approvalStatus] ||
                                  story.approvalStatus}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${genCls}`}
                              >
                                {GENERATION_STATUS_LABELS[story.generationStatus] ||
                                  story.generationStatus}
                              </span>
                              <PriorityBadge priority={story.suggestedPriority} />
                              {story.estimatedStoryPoints ? (
                                <span className="tw-tabular rounded-full border border-white/10 bg-[#11171B] px-2.5 py-0.5 text-xs font-semibold text-[#B7C3CA]">
                                  {story.estimatedStoryPoints} pts
                                </span>
                              ) : null}
                              {story.needsReview ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F4D078]">
                                  <AlertTriangle className="h-3 w-3" />
                                  Needs Review
                                </span>
                              ) : null}
                            </div>

                            <h2 className="mt-2.5 text-base font-semibold text-[#F2F5F7]">
                              {story.title}
                            </h2>
                            <p className="tw-card-inset mt-1.5 px-3.5 py-2.5 text-sm leading-relaxed text-[#E3EAEE]">
                              {story.description}
                            </p>

                            {story.needsReview && story.needsReviewReason ? (
                              <p className="mt-2 text-xs font-medium text-[#F4D078]">
                                {story.needsReviewReason}
                              </p>
                            ) : null}

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-medium text-[#8796A0]">
                                Source Requirements:
                              </span>
                              {story.relatedRequirementIds?.length > 0 ? (
                                story.relatedRequirementIds.map((req) => (
                                  <span
                                    key={req._id}
                                    className="rounded-md border border-white/10 bg-[#11171B] px-2 py-0.5 font-mono text-[11px] font-medium text-[#B7C3CA]"
                                  >
                                    {req.code}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-[#66757F]">Inherited from epic</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {canApprove && story.approvalStatus !== 'approved' ? (
                            <button
                              type="button"
                              onClick={() => handleSingleApproval(story._id, 'approve')}
                              className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                          ) : null}
                          {canApprove && story.approvalStatus === 'approved' ? (
                            <button
                              type="button"
                              onClick={() => handleSingleApproval(story._id, 'reject')}
                              className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                            >
                              <X className="h-3.5 w-3.5" />
                              Unapprove
                            </button>
                          ) : null}
                          {canUpdate ? (
                            <button
                              type="button"
                              onClick={() => startEdit(story)}
                              className="tw-btn-secondary rounded-lg p-1.5"
                              aria-label={`Edit ${story.code}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          ) : null}
                          {canDelete ? (
                            <button
                              type="button"
                              onClick={() => setDeletingStory(story)}
                              className="rounded-lg border border-white/10 bg-[#11171B] p-1.5 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                              aria-label={`Delete ${story.code}`}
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
          )}
        </>
      )}

      <AddInputModal
        isOpen={addInputModalOpen}
        onClose={() => setAddInputModalOpen(false)}
        onSubmit={handleAddInput}
        title="Add Input to Refine User Stories"
        subtitle="Specify missing functionality, new features, corrections, or business rules."
        label="Additional User Story Details or Business Rules"
        placeholder="e.g., Add stories for exporting reports as CSV and handling session timeout warnings, or update the login story to include MFA verification..."
        helperText="Maintains existing Epic, Requirement, and Acceptance Criteria relationships. Approved stories require confirmation before updating."
        submittingLabel="Refining Stories with AI..."
      />

      {regenModalOpen ? (
        <ConfirmModal
          isOpen={regenModalOpen}
          onClose={() => setRegenModalOpen(false)}
          onConfirm={handleConfirmRegenerate}
          title="Regenerate User Stories"
          message="Choose how to handle existing user stories before calling Gemini AI:"
          confirmLabel="Regenerate Stories"
          variant={regenMode === 'replace_all' ? 'danger' : 'primary'}
        >
          <div className="space-y-2.5 text-left">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="story-regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Keep approved stories</strong> and replace only unapproved/pending stories
                (Recommended)
              </span>
            </label>
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="story-regen-mode"
                checked={regenMode === 'append'}
                onChange={() => setRegenMode('append')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Append new stories</strong> while keeping existing stories
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 p-2.5 text-xs text-[#F4A69E]">
              <input
                type="radio"
                name="story-regen-mode"
                checked={regenMode === 'replace_all'}
                onChange={() => setRegenMode('replace_all')}
                className="mt-0.5 accent-[#E55B4D]"
              />
              <span>
                <strong>Replace all stories</strong> for the selected scope (also removes their
                criteria)
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="stories"
        disableNext={approvedStoryCount === 0}
      />

      <ConfirmModal
        isOpen={Boolean(deletingStory)}
        onClose={() => setDeletingStory(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete User Story"
        message={
          deletingStory ? `Delete ${deletingStory.code} ("${deletingStory.title}")?` : ''
        }
        confirmLabel="Confirm Delete"
      />
    </div>
  );
}
