import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCheck,
  ClipboardList,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import {
  PriorityBadge,
  RequirementTypeBadge,
  SourceTypeBadge,
} from '../../components/RequirementBadges';
import RequirementFormModal from '../../components/RequirementFormModal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useAuth } from '../../hooks/useAuth';
import { useProject } from '../../hooks/useProject';
import * as requirementService from '../../services/requirementService';
import * as workflowService from '../../services/workflowService';
import {
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  GENERATION_STATUS_CLASSES,
  GENERATION_STATUS_LABELS,
  PRIORITY_OPTIONS,
  REQUIREMENT_CATEGORY_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
  SOURCE_TYPE_OPTIONS,
} from '../../utils/constants';

export default function RequirementCollectionStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [requirements, setRequirements] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 100, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Manual Add Form
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [sourceType, setSourceType] = useState('stakeholder_form');
  const [requirementType, setRequirementType] = useState('functional');
  const [suggestedPriority, setSuggestedPriority] = useState('should');
  const [category, setCategory] = useState('');
  const [stakeholderInfo, setStakeholderInfo] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [submittingQuick, setSubmittingQuick] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [editReq, setEditReq] = useState(null);
  const [deletingReq, setDeletingReq] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('replace_unapproved');
  const [reloadTick, setReloadTick] = useState(0);

  const loadData = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setLoading(true);
      setError(null);
      try {
        const [prog, reqRes] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          requirementService.listRequirements(projectId, {
            page: 1,
            limit: 100,
            search: searchQuery,
            approvalStatus: approvalFilter,
            requirementType: typeFilter,
          }),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setRequirements(reqRes.requirements || []);
        setMeta(reqRes.meta || { page: 1, limit: 100, total: 0, totalPages: 1 });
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
  }, [projectId, searchQuery, approvalFilter, typeFilter, selectProject, reloadTick]);

  const permissions = activeProject?._id === projectId ? activeProject.permissions || [] : [];
  const canCreate = permissions.includes('requirement:create');
  const canGenerate = permissions.includes('requirement:generate');
  const canApprove = permissions.includes('requirement:approve');
  const canFullUpdate = permissions.includes('requirement:update');
  const canDelete = permissions.includes('requirement:delete');

  const reqStage = progress?.stages?.find((s) => s.key === 'requirements');
  const isLocked = reqStage ? !reqStage.unlocked : false;
  const approvedCount = progress?.counts?.approvedRequirements ?? 0;

  function canEditItem(req) {
    if (canFullUpdate) return true;
    return (
      activeProject?.myRole === 'stakeholder' &&
      req.submittedBy?._id === user?._id &&
      req.status === 'submitted'
    );
  }

  function isDeletable(req) {
    return (
      req.approvalStatus !== 'approved' &&
      req.status !== 'approved' &&
      req.status !== 'implemented'
    );
  }

  async function handleSuggestRequirements() {
    setError(null);
    setNotice(null);
    setSuggesting(true);
    try {
      const res = await workflowService.suggestRequirements(projectId, { mode: 'append' });
      setNotice({
        variant: 'success',
        message: `Generated ${res.requirements?.length || 0} AI requirement suggestions. Review and approve relevant requirements before Epic Generation.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSuggesting(false);
    }
  }

  async function handleConfirmRegenerate() {
    setRegenModalOpen(false);
    setError(null);
    setNotice(null);
    setSuggesting(true);
    try {
      const res = await workflowService.regenerateRequirements(projectId, {
        mode: regenMode,
        confirmReplace: regenMode === 'replace_all',
      });
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `Regenerated ${res.requirements?.length || 0} requirement suggestions.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSuggesting(false);
    }
  }

  async function handleQuickAdd(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmittingQuick(true);
    try {
      const created = await requirementService.createRequirement(projectId, {
        title: title.trim(),
        rawText: rawText.trim(),
        sourceType,
        requirementType,
        suggestedPriority,
        category: category.trim(),
        stakeholderInfo: stakeholderInfo.trim(),
        additionalNotes: additionalNotes.trim(),
      });
      setTitle('');
      setRawText('');
      setCategory('');
      setStakeholderInfo('');
      setAdditionalNotes('');
      setNotice({
        variant: 'success',
        message: `Requirement ${created.code} saved. Approve it to include it in Epic Generation.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSubmittingQuick(false);
    }
  }

  async function handleApproval(reqId, action) {
    setError(null);
    try {
      await workflowService.approveRequirement(projectId, reqId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message: `Requirement ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleBulkApprove(action = 'approve') {
    const idsToProcess =
      selectedIds.length > 0
        ? selectedIds
        : requirements
            .filter((r) => r.approvalStatus !== 'approved' && r.status !== 'approved')
            .map((r) => r._id);
    if (idsToProcess.length === 0) return;

    setError(null);
    try {
      await workflowService.bulkApproveRequirements(projectId, idsToProcess, action);
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `${idsToProcess.length} requirement(s) ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleEditSubmit(payload) {
    const updated = await requirementService.updateRequirement(projectId, editReq._id, payload);
    setNotice({ variant: 'success', message: `Requirement ${updated.code} updated.` });
    loadData();
  }

  async function handleConfirmDelete() {
    if (!deletingReq) return;
    setDeleting(true);
    try {
      await requirementService.deleteRequirement(projectId, deletingReq._id);
      setNotice({ variant: 'success', message: `Requirement ${deletingReq.code} deleted.` });
      setDeletingReq(null);
      loadData();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      setDeletingReq(null);
    } finally {
      setDeleting(false);
    }
  }

  function toggleSelected(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const duplicateGroups = [];
  const seenNormalized = new Map();
  for (const r of requirements) {
    const norm = String(r.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim();
    if (!norm) continue;
    if (seenNormalized.has(norm)) {
      duplicateGroups.push(`${seenNormalized.get(norm)} & ${r.code} ("${r.title}")`);
    } else {
      seenNormalized.set(norm, r.code);
    }
  }

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="requirements"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGenerate ? (
              requirements.length === 0 ? (
                <button
                  type="button"
                  disabled={suggesting}
                  onClick={handleSuggestRequirements}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[#EE703F]" />
                  {suggesting ? 'Generating Suggestions...' : 'Suggest Requirements with AI'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={suggesting}
                  onClick={() => setRegenModalOpen(true)}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4 text-[#5ECBB0]" />
                  Regenerate Suggestions
                </button>
              )
            ) : null}

            <button
              type="button"
              disabled={approvedCount === 0}
              onClick={() => navigate(`/projects/${projectId}/workflow/epics`)}
              className="tw-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue to Epic Creation
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {duplicateGroups.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Potential Duplicate Requirements Detected"
          message={`Review possible duplicates: ${duplicateGroups.join('; ')}`}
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
          title="Requirement Collection Locked"
          description="Review and approve the AI Project Plan before generating requirement suggestions and collecting requirements."
          action={
            <Link
              to={`/projects/${projectId}/workflow/plan`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to AI Project Plan
            </Link>
          }
        />
      ) : (
        <>
          {suggesting ? (
            <div className="tw-card flex justify-center py-14">
              <Spinner
                size="lg"
                label="Generating Functional, Non-Functional, Business, User & Technical Requirements with Gemini..."
              />
            </div>
          ) : null}

          {/* Manual Requirement Add Form */}
          {canCreate ? (
            <section className="tw-card p-6">
              <h2 className="text-base font-semibold text-[#F2F5F7]">
                Add Requirement Manually
              </h2>
              <p className="mt-0.5 text-xs text-[#8796A0]">
                Add stakeholder or developer requirements alongside AI suggestions.
              </p>

              <form onSubmit={handleQuickAdd} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="quick-req-title" className="block text-xs font-medium text-[#B7C3CA]">
                      Requirement Title <span className="text-[#E55B4D]">*</span>
                    </label>
                    <input
                      id="quick-req-title"
                      type="text"
                      required
                      minLength={3}
                      maxLength={200}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Two-factor authentication for admin accounts"
                      className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="quick-req-type" className="block text-xs font-medium text-[#B7C3CA]">
                      Requirement Type
                    </label>
                    <select
                      id="quick-req-type"
                      value={requirementType}
                      onChange={(e) => setRequirementType(e.target.value)}
                      className="tw-input mt-1 w-full px-3 py-2 text-sm"
                    >
                      {REQUIREMENT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="quick-req-priority" className="block text-xs font-medium text-[#B7C3CA]">
                      Priority
                    </label>
                    <select
                      id="quick-req-priority"
                      value={suggestedPriority}
                      onChange={(e) => setSuggestedPriority(e.target.value)}
                      className="tw-input mt-1 w-full px-3 py-2 text-sm"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="quick-req-raw" className="block text-xs font-medium text-[#B7C3CA]">
                    Detailed Description <span className="text-[#E55B4D]">*</span>
                  </label>
                  <textarea
                    id="quick-req-raw"
                    rows={2}
                    required
                    minLength={10}
                    maxLength={10000}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Describe the requirement in detail..."
                    className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    aria-label="Source"
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value)}
                    className="tw-input px-3 py-2 text-xs"
                  >
                    {SOURCE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="tw-input px-3 py-2 text-xs"
                  >
                    {REQUIREMENT_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value || 'unspecified'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={200}
                    value={stakeholderInfo}
                    onChange={(e) => setStakeholderInfo(e.target.value)}
                    placeholder="Stakeholder info (optional)"
                    className="tw-input px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingQuick}
                    className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    {submittingQuick ? 'Saving...' : 'Add Requirement'}
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {/* Filter + Bulk Approve Bar */}
          <div className="tw-card flex flex-col gap-3 p-4">
            <div className="grid gap-3 md:grid-cols-4">
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-[#66757F]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search requirements by code, title, or description..."
                  className="tw-input w-full py-2 pr-3.5 pl-10 text-sm"
                />
              </div>
              <select
                aria-label="Filter by approval status"
                value={approvalFilter}
                onChange={(e) => setApprovalFilter(e.target.value)}
                className="tw-input px-3 py-2 text-sm"
              >
                <option value="all">All Approval Statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <select
                aria-label="Filter by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="tw-input px-3 py-2 text-sm"
              >
                <option value="all">All Types</option>
                {REQUIREMENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8796A0]">
              <span className="tw-tabular">
                <strong className="text-[#F2F5F7]">{approvedCount}</strong> approved of <strong className="text-[#F2F5F7]">{meta.total}</strong>{' '}
                requirements (only approved requirements feed Epic Generation)
              </span>

              {canApprove && requirements.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {selectedIds.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkApprove('approve')}
                        className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Approve Selected ({selectedIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkApprove('reject')}
                        className="rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/20"
                      >
                        Reject Selected
                      </button>
                    </>
                  ) : requirements.some(
                      (r) => r.approvalStatus !== 'approved' && r.status !== 'approved'
                    ) ? (
                    <button
                      type="button"
                      onClick={() => handleBulkApprove('approve')}
                      className="tw-btn-mint inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Approve All Pending
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {loading ? (
            <div className="tw-card flex justify-center py-14">
              <Spinner label="Loading requirements..." />
            </div>
          ) : requirements.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No requirements collected yet"
              description="Click 'Suggest Requirements with AI' to generate initial requirements from your approved Project Plan, or add requirements manually above."
              action={
                canGenerate ? (
                  <button
                    type="button"
                    onClick={handleSuggestRequirements}
                    className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
                  >
                    <Sparkles className="h-4 w-4" />
                    Suggest Requirements with AI
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="space-y-3">
              {requirements.map((req) => {
                const effApproval =
                  req.approvalStatus || (req.status === 'approved' ? 'approved' : 'pending_review');
                const approvalCls =
                  APPROVAL_STATUS_CLASSES[effApproval] || APPROVAL_STATUS_CLASSES.pending_review;
                const genCls =
                  GENERATION_STATUS_CLASSES[req.generationStatus] ||
                  GENERATION_STATUS_CLASSES.manual;
                const isChecked = selectedIds.includes(req._id);

                return (
                  <div
                    key={req._id}
                    className={`tw-card p-5 transition ${
                      effApproval === 'approved'
                        ? '!border-[#5ECBB0]/35'
                        : effApproval === 'rejected'
                          ? '!border-[#E55B4D]/35 opacity-75'
                          : ''
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {canApprove ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelected(req._id)}
                            aria-label={`Select ${req.code}`}
                            className="mt-1 h-4 w-4 accent-[#EE703F]"
                          />
                        ) : null}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#77D9C1]">
                              {req.code}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalCls}`}
                            >
                              {APPROVAL_STATUS_LABELS[effApproval] || effApproval}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${genCls}`}
                            >
                              {GENERATION_STATUS_LABELS[req.generationStatus] || 'Manual'}
                            </span>
                            <RequirementTypeBadge requirementType={req.requirementType} />
                            <PriorityBadge priority={req.suggestedPriority} />
                            <SourceTypeBadge sourceType={req.sourceType} />
                          </div>

                          <Link
                            to={`/projects/${projectId}/requirements/${req._id}`}
                            className="mt-2 block text-base font-semibold text-[#F2F5F7] transition hover:text-[#EE703F]"
                          >
                            {req.title}
                          </Link>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[#B7C3CA]">
                            {req.rawText}
                          </p>

                          {(req.businessValue || req.rationale || req.relatedObjective) ? (
                            <div className="tw-card-inset mt-2.5 grid gap-1.5 p-3 text-xs text-[#8796A0] sm:grid-cols-3">
                              {req.businessValue ? (
                                <div>
                                  <strong className="text-[#B7C3CA]">Business Value:</strong>{' '}
                                  {req.businessValue}
                                </div>
                              ) : null}
                              {req.rationale ? (
                                <div>
                                  <strong className="text-[#B7C3CA]">Rationale:</strong>{' '}
                                  {req.rationale}
                                </div>
                              ) : null}
                              {req.relatedObjective ? (
                                <div>
                                  <strong className="text-[#B7C3CA]">Objective:</strong>{' '}
                                  {req.relatedObjective}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canApprove && effApproval !== 'approved' ? (
                          <button
                            type="button"
                            onClick={() => handleApproval(req._id, 'approve')}
                            className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        ) : null}
                        {canApprove && effApproval !== 'rejected' ? (
                          <button
                            type="button"
                            onClick={() => handleApproval(req._id, 'reject')}
                            className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        ) : null}
                        {canEditItem(req) ? (
                          <button
                            type="button"
                            onClick={() => setEditReq(req)}
                            className="tw-btn-secondary rounded-lg p-1.5"
                            aria-label={`Edit ${req.code}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        ) : null}
                        {canDelete && isDeletable(req) ? (
                          <button
                            type="button"
                            onClick={() => setDeletingReq(req)}
                            className="rounded-lg border border-white/10 bg-[#11171B] p-1.5 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                            aria-label={`Delete ${req.code}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="requirements"
        disableNext={approvedCount === 0}
      />

      {editReq ? (
        <RequirementFormModal
          key={`edit-${editReq._id}-${editReq.updatedAt}`}
          isOpen={Boolean(editReq)}
          onClose={() => setEditReq(null)}
          initialData={editReq}
          allowClassificationEdit={canFullUpdate}
          onSubmit={handleEditSubmit}
        />
      ) : null}

      {regenModalOpen ? (
        <ConfirmModal
          isOpen={regenModalOpen}
          onClose={() => setRegenModalOpen(false)}
          onConfirm={handleConfirmRegenerate}
          title="Regenerate Requirement Suggestions"
          message="Choose how to handle existing requirements before calling Gemini AI:"
          confirmLabel="Regenerate Suggestions"
          variant={regenMode === 'replace_all' ? 'danger' : 'primary'}
        >
          <div className="space-y-2.5 text-left">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="req-regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Keep approved &amp; manual requirements</strong> and replace only pending AI
                suggestions (Recommended)
              </span>
            </label>
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="req-regen-mode"
                checked={regenMode === 'append'}
                onChange={() => setRegenMode('append')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Append new suggestions</strong> while keeping existing requirements
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deletingReq)}
        onClose={() => setDeletingReq(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Requirement"
        message={deletingReq ? `Delete ${deletingReq.code}: "${deletingReq.title}"?` : ''}
        confirmLabel="Confirm Delete"
      />
    </div>
  );
}
