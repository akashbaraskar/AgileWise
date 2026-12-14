import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  CheckCheck,
  CheckCircle2,
  Compass,
  Eye,
  GitBranch,
  GripVertical,
  Layers,
  ListOrdered,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge } from '../../components/RequirementBadges';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import BacklogAnalysisPanel from '../../components/backlog/BacklogAnalysisPanel';
import BacklogDetailModal from '../../components/backlog/BacklogDetailModal';
import { useProject } from '../../hooks/useProject';
import * as backlogService from '../../services/backlogService';
import * as workflowService from '../../services/workflowService';
import {
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  COMPLEXITY_CLASSES,
  COMPLEXITY_LABELS,
  COMPLEXITY_OPTIONS,
  MVP_CLASSIFICATION_CLASSES,
  MVP_CLASSIFICATION_LABELS,
  MVP_CLASSIFICATION_OPTIONS,
} from '../../utils/constants';

export default function ProductBacklogStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [items, setItems] = useState([]);
  const [productBacklog, setProductBacklog] = useState(null);
  const [summary, setSummary] = useState({});
  const [readiness, setReadiness] = useState({});
  const [dependencyConflicts, setDependencyConflicts] = useState([]);
  const [epics, setEpics] = useState([]);
  const [approvedStories, setApprovedStories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [epicFilter, setEpicFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [complexityFilter, setComplexityFilter] = useState('');
  const [mvpFilter, setMvpFilter] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [sortBy, setSortBy] = useState('order');
  const [sortDir, setSortDir] = useState('asc');

  // Selection, Detail Modal, Regeneration Modal, Drag & Drop
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenMode, setRegenMode] = useState('preserve_approved_and_edited');
  const [draggedId, setDraggedId] = useState(null);

  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setLoading(true);
      setError(null);
      try {
        const params = { sortBy, sortDir };
        if (search.trim()) params.search = search.trim();
        if (epicFilter) params.epicId = epicFilter;
        if (priorityFilter) params.priority = priorityFilter;
        if (complexityFilter) params.complexityLevel = complexityFilter;
        if (mvpFilter) params.mvpClassification = mvpFilter;
        if (approvalFilter) params.approvalStatus = approvalFilter;

        const [prog, backlogData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          backlogService.getBacklog(projectId, params),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setItems(backlogData.items || []);
        setProductBacklog(backlogData.productBacklog || null);
        setSummary(backlogData.summary || {});
        setReadiness(backlogData.readiness || {});
        setDependencyConflicts(backlogData.dependencyConflicts || []);
        setEpics(backlogData.epics || []);
        setApprovedStories(backlogData.approvedStories || []);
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
  }, [
    projectId,
    selectProject,
    reloadTick,
    search,
    epicFilter,
    priorityFilter,
    complexityFilter,
    mvpFilter,
    approvalFilter,
    sortBy,
    sortDir,
  ]);

  const permissions = activeProject?._id === projectId ? activeProject.permissions || [] : [];
  const canGenerate = permissions.includes('backlog:generate');
  const canUpdate = permissions.includes('backlog:update');
  const canEstimate = permissions.includes('backlog:estimate');
  const canApprove = permissions.includes('backlog:approve');
  const canAnalyze = permissions.includes('backlog:analyze');

  const backlogStage = useMemo(
    () => (progress?.stages || []).find((s) => s.key === 'backlog'),
    [progress]
  );
  const isLocked = backlogStage ? !backlogStage.unlocked : false;

  const hasActiveFilters = Boolean(
    search.trim() ||
      epicFilter ||
      priorityFilter ||
      complexityFilter ||
      mvpFilter ||
      approvalFilter ||
      sortBy !== 'order' ||
      sortDir !== 'asc'
  );
  const canReorderNow = canUpdate && !hasActiveFilters && items.length > 1;

  async function handleGenerate() {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const res = await backlogService.generateBacklog(projectId, {
        mode: 'preserve_approved_and_edited',
      });
      setNotice({
        variant: 'success',
        message: `AI Product Backlog generated with ${res.items?.length || 0} prioritized item(s). Review and approve items below.`,
      });
      reload();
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
      const res = await backlogService.regenerateBacklog(projectId, {
        mode: regenMode,
        confirmOverwriteEdited: regenMode === 'replace_unapproved',
      });
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `Regenerated backlog recommendations (${res.stats?.createdCount || 0} created, ${res.stats?.updatedCount || 0} updated, ${res.stats?.preservedCount || 0} approved/edited preserved).`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  async function handleAnalyzeBacklog() {
    setError(null);
    setNotice(null);
    setAnalyzing(true);
    try {
      const res = await backlogService.analyzeBacklog(projectId);
      setNotice({
        variant: 'success',
        message: `AI Backlog Analysis complete (Health Score: ${res.analysis?.overallHealthScore ?? '—'}/100). Recommendations are advisory until approved.`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSaveItem(itemId, payload) {
    const updated = await backlogService.updateBacklogItem(projectId, itemId, payload);
    setActiveItem(updated);
    setNotice({ variant: 'success', message: `Backlog item ${updated.code} updated.` });
    reload();
  }

  async function handleSaveEstimateOnly(itemId, payload) {
    const updated = await backlogService.updateBacklogEstimate(projectId, itemId, payload);
    setActiveItem(updated);
    setNotice({ variant: 'success', message: `Story point estimate updated for ${updated.code}.` });
    reload();
  }

  async function handleApproveItem(itemId) {
    setError(null);
    try {
      const updated = await backlogService.approveBacklogItem(projectId, itemId);
      if (activeItem?._id === itemId) setActiveItem(updated);
      setNotice({ variant: 'success', message: `Backlog item ${updated.code} approved.` });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleRejectItem(itemId) {
    setError(null);
    try {
      const updated = await backlogService.rejectBacklogItem(projectId, itemId);
      if (activeItem?._id === itemId) setActiveItem(updated);
      setNotice({ variant: 'info', message: `Backlog item ${updated.code} rejected.` });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleBulkApprove(scope, action = 'approve') {
    setError(null);
    try {
      const updated = await backlogService.bulkApproveBacklog(projectId, {
        itemIds: scope === 'selected' ? selectedIds : [],
        scope,
        action,
      });
      setSelectedIds([]);
      setNotice({
        variant: 'success',
        message: `${updated.length} backlog item(s) ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleRegenerateSingleItem(item) {
    setError(null);
    try {
      await backlogService.regenerateBacklogItem(projectId, item._id, {
        confirmOverwrite: item.generationStatus === 'edited',
      });
      setActiveItem(null);
      setNotice({
        variant: 'success',
        message: `AI recommendation regenerated for ${item.code}.`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleMoveItem(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setItems(reordered);
    try {
      await backlogService.reorderBacklog(
        projectId,
        reordered.map((i) => i._id)
      );
      setNotice({ variant: 'success', message: 'Backlog implementation order updated.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      reload();
    }
  }

  async function handleDropOnRow(targetId) {
    if (!draggedId || draggedId === targetId || !canReorderNow) return;
    const fromIdx = items.findIndex((i) => i._id === draggedId);
    const toIdx = items.findIndex((i) => i._id === targetId);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...items];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setItems(reordered);
    try {
      await backlogService.reorderBacklog(
        projectId,
        reordered.map((i) => i._id)
      );
      setNotice({ variant: 'success', message: 'Backlog implementation order persisted.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      reload();
    }
  }

  async function handleToggleMvpReviewed() {
    setError(null);
    try {
      const nextVal = !productBacklog?.mvpScopeSummary?.reviewed;
      await backlogService.reviewMvpScope(projectId, nextVal);
      setNotice({
        variant: 'success',
        message: nextVal ? 'MVP scope marked as reviewed.' : 'MVP scope review status reset.',
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleCompleteBacklog() {
    setError(null);
    setNotice(null);
    setCompleting(true);
    try {
      await backlogService.completeBacklogPhase(projectId);
      setNotice({
        variant: 'success',
        message:
          'Product Backlog approved and finalized! Your backlog is now prepared for Sprint Planning.',
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setCompleting(false);
    }
  }

  async function handleRecommendationStatus(recId, status) {
    setError(null);
    try {
      await backlogService.updateAnalysisRecommendationStatus(projectId, recId, status);
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  function toggleSelected(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  if (loading && !progress) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Product Backlog..." />
      </div>
    );
  }

  const circularWarnings = productBacklog?.dependencyHealth?.circularDependencyWarnings || [];
  const mvpSummary = productBacklog?.mvpScopeSummary || null;

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="backlog"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && canGenerate ? (
              (summary.totalItems || 0) === 0 ? (
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'Generating Backlog...' : 'Generate Product Backlog with AI'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setRegenModalOpen(true)}
                  className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4 text-[#5ECBB0]" />
                  Regenerate AI Recommendations
                </button>
              )
            ) : null}

            {!isLocked && canAnalyze && (summary.totalItems || 0) > 0 ? (
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyzeBacklog}
                className="tw-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Bot className="h-4 w-4 text-[#EE703F]" />
                {analyzing ? 'Analyzing Backlog...' : 'Analyze Product Backlog with AI'}
              </button>
            ) : null}

            {canApprove && (summary.totalItems || 0) > 0 ? (
              <button
                type="button"
                disabled={!readiness.isReadyForSprintPlanning || completing}
                onClick={handleCompleteBacklog}
                title={
                  readiness.isReadyForSprintPlanning
                    ? 'Approve product backlog and prepare for Sprint Planning'
                    : (readiness.blockingReasons || []).join(' ')
                }
                className="tw-btn-mint inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" />
                {completing
                  ? 'Finalizing...'
                  : 'Approve Backlog & Continue to Sprint Planning'}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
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

      {/* Circular Dependency & Conflict Warnings */}
      {circularWarnings.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Circular Dependency Detected"
          message="Circular dependency paths were detected during AI analysis and broken automatically. Review the recommended resolutions:"
          details={circularWarnings.map((w) => ({
            field: (w.cycleCodes || []).join(' -> '),
            message: w.resolutionRecommendation || w.description,
          }))}
        />
      ) : null}

      {dependencyConflicts.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Dependency & Implementation Order Conflicts"
          message="Resolve the following dependency issues before finalizing the Product Backlog:"
          details={dependencyConflicts.map((c) => ({
            field: `${c.itemCode} -> ${c.prerequisiteCode}`,
            message: c.message,
          }))}
        />
      ) : null}

      {/* Sprint Planning Ready Banner */}
      {readiness.completed ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-[#77D9C1]">
              <CheckCircle2 className="h-4 w-4 text-[#5ECBB0]" />
              Product Backlog Approved &amp; Ready for Sprint Planning
            </p>
            <p className="mt-0.5 text-xs text-[#B7C3CA]">
              All required backlog items, Fibonacci estimates, dependency constraints, and MVP
              scope classifications are approved and persisted. Sprint Planning will continue in the
              next phase.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/projects/${projectId}/workflow/review`}
              className="tw-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Overview &amp; Traceability
            </Link>
            <button
              type="button"
              onClick={() => navigate(`/projects/${projectId}/workflow/sprint-planning`)}
              className="tw-btn-mint inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Continue to Sprint Planning
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {isLocked ? (
        <EmptyState
          icon={Lock}
          title="Product Backlog Stage Locked"
          description="Approve your User Stories and their Acceptance Criteria first before generating the AI-Powered Product Backlog."
          action={
            <Link
              to={`/projects/${projectId}/workflow/acceptance-criteria`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Acceptance Criteria
            </Link>
          }
        />
      ) : generating ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner
            size="lg"
            label="Organizing approved stories into a prioritized Product Backlog with Gemini AI..."
          />
        </div>
      ) : (summary.totalItems || 0) === 0 && !hasActiveFilters ? (
        <EmptyState
          icon={ListOrdered}
          title="No Product Backlog Generated Yet"
          description="Automatically synthesize your approved project vision, team roles, tech stack, requirements, epics, user stories, and acceptance criteria into a prioritized backlog."
          action={
            canGenerate ? (
              <button
                type="button"
                onClick={handleGenerate}
                className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                Generate Product Backlog with AI
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* 6 Summary Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Total Items
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F2F5F7]">
                {summary.totalItems || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Est. Story Points
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F69B78]">
                {summary.totalEstimatedStoryPoints || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Must Have
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F4A69E]">
                {summary.mustHaveItems || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                MVP Items
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#8FD0F0]">
                {summary.mvpItems || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Approved
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#77D9C1]">
                {summary.approvedItems || 0}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]">
                Pending Review
              </p>
              <p className="tw-tabular mt-1.5 text-2xl font-bold text-[#F4D078]">
                {summary.pendingReviewItems || 0}
              </p>
            </div>
          </div>

          {/* Sprint Planning Readiness Checklist + MVP Scope Recommendation */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="tw-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2F5F7]">
                <Target className="h-4 w-4 text-[#EE703F]" />
                Sprint Planning Readiness Gate
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {[
                  {
                    ok: readiness.requiredItemsApproved,
                    label: 'Required backlog items approved (none pending/stale)',
                  },
                  {
                    ok: readiness.estimatesValid,
                    label: 'Fibonacci story point estimates valid',
                  },
                  {
                    ok: readiness.mandatoryDependenciesResolved,
                    label: 'Mandatory dependencies & order resolved',
                  },
                  {
                    ok: readiness.mvpScopeReviewed,
                    label: 'MVP scope recommendation reviewed',
                  },
                ].map((check, i) => (
                  <li key={i} className="flex items-center gap-2">
                    {check.ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ECBB0]" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#E8B84B]" />
                    )}
                    <span className={check.ok ? 'text-[#B7C3CA]' : 'font-medium text-[#F4D078]'}>
                      {check.label}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {mvpSummary ? (
              <section className="tw-card p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2F5F7]">
                    <Compass className="h-4 w-4 text-[#5ECBB0]" />
                    AI MVP Scope Recommendation
                  </h2>
                  {canApprove ? (
                    <button
                      type="button"
                      onClick={handleToggleMvpReviewed}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        mvpSummary.reviewed
                          ? 'border-[#5ECBB0]/35 bg-[#5ECBB0]/15 text-[#77D9C1]'
                          : 'border-[#EE703F]/35 bg-[#EE703F]/12 text-[#F69B78] hover:bg-[#EE703F]/22'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {mvpSummary.reviewed ? 'MVP Scope Reviewed' : 'Mark MVP Scope Reviewed'}
                    </button>
                  ) : null}
                </div>

                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-[#F2F5F7]">MVP Objectives</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#B7C3CA]">
                      {(mvpSummary.mvpObjectives || []).map((obj, idx) => (
                        <li key={idx}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#F2F5F7]">Major MVP Risks</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#B7C3CA]">
                      {(mvpSummary.majorMvpRisks || []).map((risk, idx) => (
                        <li key={idx}>{risk}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#77D9C1]">Essential Features</p>
                    <p className="mt-1 text-[#B7C3CA]">
                      {(mvpSummary.essentialFeatures || []).join('; ') || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#8796A0]">Optional &amp; Deferred Features</p>
                    <p className="mt-1 text-[#8796A0]">
                      {[...(mvpSummary.optionalFeatures || []), ...(mvpSummary.deferredFeatures || [])].join(
                        '; '
                      ) || '—'}
                    </p>
                  </div>
                </div>
              </section>
            ) : null}
          </div>

          {/* AI Analysis Panel */}
          <BacklogAnalysisPanel
            analysis={productBacklog?.latestAnalysis}
            canUpdate={canUpdate}
            onUpdateStatus={handleRecommendationStatus}
          />

          {/* Filter, Search, Sort & Bulk Action Toolbar */}
          <div className="tw-card space-y-3 p-4">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#66757F]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search backlog ID, story ID, or title..."
                  className="tw-input w-full py-1.5 pl-9 pr-3 text-xs"
                />
              </div>

              <select
                value={epicFilter}
                onChange={(e) => setEpicFilter(e.target.value)}
                aria-label="Filter by Epic"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Epics</option>
                {epics.map((ep) => (
                  <option key={ep._id} value={ep._id}>
                    [{ep.code}] {ep.title}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by Priority"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Priorities</option>
                <option value="must">Must Have</option>
                <option value="should">Should Have</option>
                <option value="could">Could Have</option>
                <option value="wont">Won&apos;t Have</option>
              </select>

              <select
                value={complexityFilter}
                onChange={(e) => setComplexityFilter(e.target.value)}
                aria-label="Filter by Complexity"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Complexities</option>
                {COMPLEXITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={mvpFilter}
                onChange={(e) => setMvpFilter(e.target.value)}
                aria-label="Filter by MVP Classification"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All MVP Scopes</option>
                {MVP_CLASSIFICATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={approvalFilter}
                onChange={(e) => setApprovalFilter(e.target.value)}
                aria-label="Filter by Approval Status"
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="">All Statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#B7C3CA]">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort backlog items"
                  className="tw-input px-2.5 py-1 text-xs font-medium"
                >
                  <option value="order">Implementation Order</option>
                  <option value="storyPoints">Story Points</option>
                  <option value="businessValue">Business Value</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  className="tw-btn-secondary rounded-lg px-2.5 py-1 text-xs font-medium"
                >
                  {sortDir === 'asc' ? 'Ascending ↑' : 'Descending ↓'}
                </button>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setEpicFilter('');
                      setPriorityFilter('');
                      setComplexityFilter('');
                      setMvpFilter('');
                      setApprovalFilter('');
                      setSortBy('order');
                      setSortDir('asc');
                    }}
                    className="text-xs font-semibold text-[#F69B78] transition hover:text-[#EE703F]"
                  >
                    Reset Filters
                  </button>
                ) : null}
                {canUpdate && hasActiveFilters ? (
                  <span className="text-[11px] text-[#66757F]">
                    (Clear filters &amp; sort by Implementation Order to reorder)
                  </span>
                ) : null}
              </div>

              {canApprove && items.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {selectedIds.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkApprove('selected', 'approve')}
                        className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Approve Selected ({selectedIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkApprove('selected', 'reject')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
                      >
                        Reject Selected
                      </button>
                    </>
                  ) : null}
                  {items.some((i) => i.approvalStatus !== 'approved' || i.needsReview) ? (
                    <button
                      type="button"
                      onClick={() => handleBulkApprove('all_eligible', 'approve')}
                      className="tw-btn-mint inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Approve All Eligible
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Product Backlog Table */}
          <div className="tw-card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-white/[0.08] text-left text-xs">
                <thead className="bg-[#11171B] text-[#8796A0]">
                  <tr>
                    {canApprove ? <th className="w-8 px-3 py-3" /> : null}
                    <th className="px-3 py-3 font-semibold">Order</th>
                    <th className="px-3 py-3 font-semibold">Backlog ID</th>
                    <th className="px-3 py-3 font-semibold">User Story</th>
                    <th className="px-3 py-3 font-semibold">Epic</th>
                    <th className="px-3 py-3 font-semibold">Priority</th>
                    <th className="px-3 py-3 font-semibold">Value</th>
                    <th className="px-3 py-3 font-semibold">Pts</th>
                    <th className="px-3 py-3 font-semibold">Complexity</th>
                    <th className="px-3 py-3 font-semibold">Dependencies</th>
                    <th className="px-3 py-3 font-semibold">MVP</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-10 text-center text-xs text-[#8796A0]">
                        No backlog items match the current search/filter criteria.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, idx) => {
                      const isChecked = selectedIds.includes(item._id);
                      const approvalCls =
                        APPROVAL_STATUS_CLASSES[item.approvalStatus] || '';
                      const complexityCls =
                        COMPLEXITY_CLASSES[item.complexityLevel] || '';
                      const mvpCls =
                        MVP_CLASSIFICATION_CLASSES[item.mvpClassification] || '';

                      return (
                        <tr
                          key={item._id}
                          draggable={canReorderNow}
                          onDragStart={() => setDraggedId(item._id)}
                          onDragOver={(e) => {
                            if (canReorderNow) e.preventDefault();
                          }}
                          onDrop={() => handleDropOnRow(item._id)}
                          className={`align-top transition hover:bg-white/[0.02] ${
                            item.needsReview ? 'bg-[#E8B84B]/[0.04]' : ''
                          }`}
                        >
                          {canApprove ? (
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelected(item._id)}
                                aria-label={`Select ${item.code}`}
                                className="mt-0.5 h-4 w-4 accent-[#EE703F]"
                              />
                            </td>
                          ) : null}

                          <td className="tw-tabular px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {canReorderNow ? (
                                <GripVertical
                                  className="h-3.5 w-3.5 cursor-grab text-[#66757F]"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span className="rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono font-bold text-[#B7C3CA]">
                                #{item.implementationOrder}
                              </span>
                              {canReorderNow ? (
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveItem(idx, -1)}
                                    aria-label={`Move ${item.code} up`}
                                    className="rounded p-0.5 text-[#8796A0] hover:bg-white/[0.08] hover:text-[#F2F5F7] disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === items.length - 1}
                                    onClick={() => handleMoveItem(idx, 1)}
                                    aria-label={`Move ${item.code} down`}
                                    className="rounded p-0.5 text-[#8796A0] hover:bg-white/[0.08] hover:text-[#F2F5F7] disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className="font-mono font-bold text-[#F2F5F7]">{item.code}</span>
                            <p className="mt-0.5 font-mono text-[10px] text-[#77D9C1]">
                              {item.userStoryId?.code}
                            </p>
                          </td>

                          <td className="max-w-xs px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setActiveItem(item)}
                              className="text-left font-semibold text-[#F2F5F7] transition hover:text-[#EE703F]"
                            >
                              {item.title}
                            </button>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {item.recommendedTeamRole ? (
                                <span className="rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 text-[10px] font-medium text-[#8796A0]">
                                  {item.recommendedTeamRole}
                                </span>
                              ) : null}
                              {(item.needsDecomposition || item.estimatedStoryPoints >= 13) ? (
                                <span className="inline-flex items-center gap-0.5 rounded border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Split Suggested
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#11171B] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B7C3CA]">
                              <Layers className="h-3 w-3 text-[#66757F]" />
                              {item.epicId?.code || '—'}
                            </span>
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <PriorityBadge priority={item.priority} />
                          </td>

                          <td className="tw-tabular px-3 py-3 font-semibold text-[#F2F5F7] whitespace-nowrap">
                            {item.businessValueScore}
                          </td>

                          <td className="tw-tabular px-3 py-3 whitespace-nowrap">
                            <span className="rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2 py-0.5 font-mono font-bold text-[#F69B78]">
                              {item.estimatedStoryPoints}
                            </span>
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${complexityCls}`}
                            >
                              {COMPLEXITY_LABELS[item.complexityLevel] || item.complexityLevel}
                            </span>
                          </td>

                          <td className="px-3 py-3">
                            {(item.dependencies || []).length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {item.dependencies.map((d, i) => (
                                  <span
                                    key={i}
                                    title={`${d.dependencyType}: ${d.reason}`}
                                    className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono text-[10px] text-[#B7C3CA]"
                                  >
                                    <GitBranch className="h-2.5 w-2.5 text-[#66757F]" />
                                    {d.prerequisiteStoryId?.code || 'Story'}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[#66757F]">None</span>
                            )}
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${mvpCls}`}
                            >
                              {MVP_CLASSIFICATION_LABELS[item.mvpClassification] ||
                                item.mvpClassification}
                            </span>
                          </td>

                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <span
                                className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-[10px] font-semibold ${approvalCls}`}
                              >
                                {APPROVAL_STATUS_LABELS[item.approvalStatus] || item.approvalStatus}
                              </span>
                              {item.needsReview ? (
                                <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-2 py-0.5 text-[10px] font-semibold text-[#F4D078]">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Review Needed
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setActiveItem(item)}
                                className="tw-btn-secondary rounded-lg p-1.5"
                                aria-label={`Inspect ${item.code}`}
                                title="View & Edit Details"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {canApprove && item.approvalStatus !== 'approved' ? (
                                <button
                                  type="button"
                                  onClick={() => handleApproveItem(item._id)}
                                  className="tw-btn-mint rounded-lg p-1.5"
                                  aria-label={`Approve ${item.code}`}
                                  title="Approve"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              {canApprove && item.approvalStatus !== 'rejected' ? (
                                <button
                                  type="button"
                                  onClick={() => handleRejectItem(item._id)}
                                  className="rounded-lg border border-white/10 bg-[#11171B] p-1.5 text-[#E55B4D] transition hover:border-[#E55B4D]/40 hover:bg-[#E55B4D]/15"
                                  aria-label={`Reject ${item.code}`}
                                  title="Reject"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Detail & Edit Modal */}
      <BacklogDetailModal
        key={activeItem?._id || 'closed'}
        isOpen={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        item={activeItem}
        allStories={approvedStories}
        canUpdate={canUpdate}
        canEstimate={canEstimate}
        canApprove={canApprove}
        canGenerate={canGenerate}
        onSave={handleSaveItem}
        onSaveEstimateOnly={handleSaveEstimateOnly}
        onApprove={handleApproveItem}
        onReject={handleRejectItem}
        onRegenerateItem={handleRegenerateSingleItem}
      />

      {/* Regeneration Confirmation Modal */}
      <PreviousNextNavigation
        projectId={projectId}
        currentStage="backlog"
        disableNext={!readiness.isReadyForSprintPlanning}
      />

      {regenModalOpen ? (
        <ConfirmModal
          isOpen={regenModalOpen}
          onClose={() => setRegenModalOpen(false)}
          onConfirm={handleConfirmRegenerate}
          title="Regenerate AI Backlog Recommendations"
          message="Approved backlog items are always preserved. Choose how to handle existing unapproved items:"
          confirmLabel="Regenerate Backlog"
        >
          <div className="space-y-2.5 text-left">
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="backlog-regen-mode"
                checked={regenMode === 'preserve_approved_and_edited'}
                onChange={() => setRegenMode('preserve_approved_and_edited')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Preserve approved &amp; manually edited items</strong> and update only
                unedited pending items (Recommended)
              </span>
            </label>
            <label className="tw-card-inset flex cursor-pointer items-start gap-2 p-2.5 text-xs text-[#B7C3CA]">
              <input
                type="radio"
                name="backlog-regen-mode"
                checked={regenMode === 'append'}
                onChange={() => setRegenMode('append')}
                className="mt-0.5 accent-[#EE703F]"
              />
              <span>
                <strong className="text-[#F2F5F7]">Add only newly approved stories</strong> without changing any existing
                backlog items
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-2.5 text-xs text-[#F4D078]">
              <input
                type="radio"
                name="backlog-regen-mode"
                checked={regenMode === 'replace_unapproved'}
                onChange={() => setRegenMode('replace_unapproved')}
                className="mt-0.5 accent-[#E8B84B]"
              />
              <span>
                <strong>Overwrite unapproved items (including manual edits)</strong> while keeping
                all approved items intact
              </span>
            </label>
          </div>
        </ConfirmModal>
      ) : null}
    </div>
  );
}
