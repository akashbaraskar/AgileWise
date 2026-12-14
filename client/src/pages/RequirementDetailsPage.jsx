import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import {
  PriorityBadge,
  RequirementStatusBadge,
  RequirementTypeBadge,
  SourceTypeBadge,
} from '../components/RequirementBadges';
import RequirementFormModal from '../components/RequirementFormModal';
import Spinner from '../components/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useProject } from '../hooks/useProject';
import * as aiService from '../services/aiService';
import * as requirementService from '../services/requirementService';
import { REQUIREMENT_STATUS_OPTIONS } from '../utils/constants';

export default function RequirementDetailsPage() {
  const { projectId, reqId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeProject, selectProject } = useProject();

  const [requirement, setRequirement] = useState(null);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  // Ambiguity resolution state keyed by flag _id
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [resolvingFlagId, setResolvingFlagId] = useState(null);

  useEffect(() => {
    let active = true;

    async function fetchRequirementAndRuns() {
      setLoading(true);
      setPageError(null);
      try {
        const [reqData, reqRuns] = await Promise.all([
          requirementService.getRequirementById(projectId, reqId),
          aiService.listRequirementRuns(projectId, reqId),
        ]);
        if (!active) return;
        setRequirement(reqData);
        setRuns(reqRuns || []);
        selectProject(projectId);
      } catch (err) {
        if (!active) return;
        setPageError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchRequirementAndRuns();
    return () => {
      active = false;
    };
  }, [projectId, reqId, selectProject]);

  const canFullUpdate = activeProject?.permissions?.includes('requirement:update');
  const canDelete = activeProject?.permissions?.includes('requirement:delete');
  const canAnalyze = activeProject?.permissions?.includes('requirement:analyze');

  const canEdit =
    Boolean(requirement) &&
    (canFullUpdate ||
      (activeProject?.myRole === 'stakeholder' &&
        requirement.submittedBy?._id === user?._id &&
        requirement.status === 'submitted'));

  const isDeletable =
    Boolean(requirement) &&
    canDelete &&
    (requirement.status === 'submitted' || requirement.status === 'rejected');

  async function handleEditSubmit(payload) {
    const updated = await requirementService.updateRequirement(projectId, reqId, payload);
    setRequirement(updated);
    setNotice({ variant: 'success', message: 'Requirement updated successfully.' });
  }

  async function handleQuickStatusChange(newStatus) {
    if (!requirement || newStatus === requirement.status) return;
    setNotice(null);
    setUpdatingStatus(true);
    try {
      const updated = await requirementService.updateRequirement(projectId, reqId, {
        status: newStatus,
      });
      setRequirement(updated);
      setNotice({ variant: 'success', message: 'Lifecycle status updated.' });
    } catch (err) {
      setNotice({ variant: 'error', message: err.message, details: err.details || [] });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAnalyzeRequirement() {
    setNotice(null);
    setAnalyzing(true);
    try {
      const res = await aiService.analyzeRequirementById(projectId, reqId);
      if (res.requirement) setRequirement(res.requirement);
      if (res.analysis) {
        setRuns((prev) => [res.analysis, ...prev.filter((r) => r._id !== res.analysis._id)]);
      }
      setNotice({
        variant: 'success',
        message: 'AI requirement analysis completed. Review flags and extracted suggestions.',
      });
    } catch (err) {
      setNotice({ variant: 'error', message: err.message, details: err.details || [] });
      try {
        const [refreshedReq, refreshedRuns] = await Promise.all([
          requirementService.getRequirementById(projectId, reqId),
          aiService.listRequirementRuns(projectId, reqId),
        ]);
        setRequirement(refreshedReq);
        setRuns(refreshedRuns || []);
      } catch {
        // Keep existing UI state
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleResolveFlag(flagId) {
    const note = (resolutionNotes[flagId] || '').trim();
    if (note.length < 2) {
      setNotice({
        variant: 'error',
        message: 'Please provide a resolution note (at least 2 characters).',
      });
      return;
    }

    setNotice(null);
    setResolvingFlagId(flagId);
    try {
      const res = await aiService.resolveAmbiguityFlag(projectId, reqId, flagId, note);
      setRequirement(res.requirement);
      setResolutionNotes((prev) => ({ ...prev, [flagId]: '' }));
      setNotice({ variant: 'success', message: 'Ambiguity flag marked as resolved.' });
    } catch (err) {
      setNotice({ variant: 'error', message: err.message, details: err.details || [] });
    } finally {
      setResolvingFlagId(null);
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await requirementService.deleteRequirement(projectId, reqId);
      navigate('/requirements', { replace: true });
    } catch (err) {
      setNotice({ variant: 'error', message: err.message, details: err.details || [] });
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading requirement details..." />
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="space-y-4">
        <Link
          to="/requirements"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8796A0] hover:text-[#F2F5F7]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Requirements
        </Link>
        <AlertBanner variant="error" message={pageError.message} details={pageError.details} />
      </div>
    );
  }

  const latestCompletedRun = runs.find((r) => r.status !== 'failed' && r.parsedOutput);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link
            to="/requirements"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8796A0] hover:text-[#F2F5F7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Requirements
          </Link>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F2F5F7]">
              {requirement.code}
            </span>
            <RequirementStatusBadge status={requirement.status} />
            <RequirementTypeBadge requirementType={requirement.requirementType} />
            <PriorityBadge priority={requirement.suggestedPriority} />
            <SourceTypeBadge sourceType={requirement.sourceType} />
          </div>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#F2F5F7]">
            {requirement.title}
          </h1>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canAnalyze ? (
            <button
              type="button"
              disabled={analyzing || requirement.status === 'analyzing'}
              onClick={handleAnalyzeRequirement}
              className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {analyzing ? 'Analysing...' : 'Analyse with AI'}
            </button>
          ) : null}

          {canEdit ? (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
          ) : null}

          {isDeletable ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E55B4D]/35 bg-[#E55B4D]/10 px-3.5 py-2 text-sm font-semibold text-[#F38074] hover:bg-[#E55B4D]/20"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <AlertBanner
          variant={notice.variant}
          message={notice.message}
          details={notice.details}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          <section className="tw-card p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
              Unstructured Stakeholder Input
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#B7C3CA]">
              {requirement.rawText}
            </p>
          </section>

          {/* AI Analysis Summary & Ambiguities */}
          <section className="tw-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
                <Sparkles className="h-4 w-4 text-[#EE703F]" />
                AI Requirement Analysis
              </h2>
              {latestCompletedRun ? (
                <Link
                  to={`/ai-analysis?runId=${latestCompletedRun._id}`}
                  className="text-xs font-semibold text-[#F7966F] hover:text-[#EE703F]"
                >
                  Open Full Review &amp; Extracted Items &rarr;
                </Link>
              ) : null}
            </div>

            {requirement.completenessScore !== null &&
            requirement.completenessScore !== undefined ? (
              <div className="tw-card-inset mt-4 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
                    AI Completeness Assessment
                  </span>
                  <span className="tw-tabular text-lg font-bold text-[#F2F5F7]">
                    {Math.round(requirement.completenessScore)}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[#5ECBB0]"
                    style={{ width: `${Math.round(requirement.completenessScore)}%` }}
                  />
                </div>
                {requirement.completenessExplanation ? (
                  <p className="mt-2 text-xs text-[#B7C3CA]">
                    {requirement.completenessExplanation}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#8796A0]">
                This requirement has not been analysed by Gemini AI yet.
              </p>
            )}

            {/* Ambiguity Flags */}
            {requirement.ambiguityFlags?.length > 0 ? (
              <div className="mt-5 space-y-3">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#F2F5F7]">
                  <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
                  Ambiguity &amp; Clarification Flags ({requirement.ambiguityFlags.length})
                </h3>

                {requirement.ambiguityFlags.map((flag) => (
                  <div
                    key={flag._id}
                    className={`rounded-xl border p-4 ${
                      flag.resolved
                        ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/10'
                        : 'border-[#E8B84B]/30 bg-[#E8B84B]/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F2F5F7]">
                        {flag.affectedExcerpt ? `"${flag.affectedExcerpt}"` : 'Ambiguity Detected'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-white/15 bg-[#171E23] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7C3CA]">
                          {flag.severity}
                        </span>
                        {flag.resolved ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#77D9C1]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs text-[#B7C3CA]">{flag.issue}</p>
                    <p className="mt-1.5 text-xs font-medium text-[#F7966F]">
                      Question: {flag.clarificationQuestion}
                    </p>

                    {flag.resolved ? (
                      <p className="mt-2 rounded-lg border border-[#5ECBB0]/25 bg-[#11171B] px-3 py-2 text-xs text-[#B7C3CA]">
                        <span className="font-semibold text-[#77D9C1]">Resolution:</span>{' '}
                        {flag.resolutionNote}
                      </p>
                    ) : canFullUpdate ? (
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={resolutionNotes[flag._id] || ''}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({
                              ...prev,
                              [flag._id]: e.target.value,
                            }))
                          }
                          placeholder="Enter stakeholder clarification answer..."
                          className="tw-input flex-1 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={resolvingFlagId === flag._id}
                          onClick={() => handleResolveFlag(flag._id)}
                          className="tw-btn-mint px-3 py-1.5 text-xs disabled:opacity-60"
                        >
                          {resolvingFlagId === flag._id ? 'Saving...' : 'Mark Resolved'}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        {/* Metadata & Lifecycle Sidebar */}
        <div className="space-y-6">
          {canFullUpdate ? (
            <section className="tw-card p-5">
              <label
                htmlFor="quick-status"
                className="block text-xs font-semibold uppercase tracking-wider text-[#8796A0]"
              >
                Lifecycle Status
              </label>
              <select
                id="quick-status"
                disabled={updatingStatus || requirement.status === 'analyzing'}
                value={requirement.status}
                onChange={(e) => handleQuickStatusChange(e.target.value)}
                className="tw-input mt-2 w-full px-3 py-2 text-sm font-medium"
              >
                {REQUIREMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </section>
          ) : null}

          <section className="tw-card space-y-3 p-5 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
              Audit Metadata
            </h2>

            <div className="flex items-start gap-2.5 text-xs">
              <UserIcon className="mt-0.5 h-4 w-4 text-[#66757F]" />
              <div>
                <p className="text-[#8796A0]">Submitted By</p>
                <p className="font-medium text-[#F2F5F7]">
                  {requirement.submittedBy?.name || 'Unknown'}
                </p>
                <p className="text-[#8796A0]">{requirement.submittedBy?.email}</p>
              </div>
            </div>

            {requirement.reviewedBy ? (
              <div className="flex items-start gap-2.5 text-xs">
                <UserIcon className="mt-0.5 h-4 w-4 text-[#66757F]" />
                <div>
                  <p className="text-[#8796A0]">Reviewed By</p>
                  <p className="font-medium text-[#F2F5F7]">{requirement.reviewedBy.name}</p>
                </div>
              </div>
            ) : null}

            {requirement.updatedBy ? (
              <div className="flex items-start gap-2.5 text-xs">
                <UserIcon className="mt-0.5 h-4 w-4 text-[#66757F]" />
                <div>
                  <p className="text-[#8796A0]">Last Updated By</p>
                  <p className="font-medium text-[#F2F5F7]">{requirement.updatedBy.name}</p>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 border-t border-white/[0.07] pt-3 text-xs">
              <Calendar className="mt-0.5 h-4 w-4 text-[#66757F]" />
              <div className="space-y-1">
                <p className="text-[#8796A0]">
                  Created:{' '}
                  <span className="text-[#F2F5F7]">
                    {new Date(requirement.createdAt).toLocaleString()}
                  </span>
                </p>
                <p className="text-[#8796A0]">
                  Updated:{' '}
                  <span className="text-[#F2F5F7]">
                    {new Date(requirement.updatedAt).toLocaleString()}
                  </span>
                </p>
              </div>
            </div>
          </section>

          {/* AI Run Audit History */}
          <section className="tw-card p-5">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
              <Clock className="h-3.5 w-3.5" />
              AI Run History ({runs.length})
            </h2>
            {runs.length === 0 ? (
              <p className="mt-2 text-xs text-[#66757F]">No AI runs yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {runs.map((run) => (
                  <li
                    key={run._id}
                    className="tw-card-inset p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F2F5F7]">{run.modelName}</span>
                      <span className="uppercase text-[10px] font-semibold text-[#F7966F]">
                        {run.status}
                      </span>
                    </div>
                    <p className="tw-tabular mt-0.5 text-[11px] text-[#8796A0]">
                      {run.latencyMs} ms &middot; {new Date(run.createdAt).toLocaleString()}
                    </p>
                    {run.status !== 'failed' ? (
                      <Link
                        to={`/ai-analysis?runId=${run._id}`}
                        className="mt-1 inline-block text-[11px] font-semibold text-[#77D9C1] hover:underline"
                      >
                        Inspect Run &rarr;
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {editOpen ? (
        <RequirementFormModal
          key={`edit-${requirement._id}-${requirement.updatedAt}`}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          initialData={requirement}
          allowClassificationEdit={canFullUpdate}
          onSubmit={handleEditSubmit}
        />
      ) : null}

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Requirement"
        subtitle={`Permanently delete ${requirement.code} ("${requirement.title}")? This action cannot be undone.`}
      >
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="tw-btn-secondary px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="rounded-xl bg-[#E55B4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EB6E61] disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
