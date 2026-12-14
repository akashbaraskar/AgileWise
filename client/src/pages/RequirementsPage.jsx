import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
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
import * as requirementService from '../services/requirementService';
import {
  PRIORITY_OPTIONS,
  REQUIREMENT_STATUS_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
  SOURCE_TYPE_OPTIONS,
} from '../utils/constants';

export default function RequirementsPage() {
  const { user } = useAuth();
  const { activeProject, loadingProjects, can } = useProject();

  const [requirements, setRequirements] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Filters & search
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingReq, setEditingReq] = useState(null);
  const [deletingReq, setDeletingReq] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const projectId = activeProject?._id;

  useEffect(() => {
    if (!projectId) {
      return undefined;
    }

    let active = true;
    async function fetchList() {
      setLoading(true);
      setError(null);
      try {
        const res = await requirementService.listRequirements(projectId, {
          page,
          limit: 10,
          search: searchQuery,
          status: statusFilter,
          requirementType: typeFilter,
          suggestedPriority: priorityFilter,
          sourceType: sourceFilter,
        });
        if (!active) return;
        setRequirements(res.requirements);
        setMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
      } catch (err) {
        if (!active) return;
        setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchList();
    return () => {
      active = false;
    };
  }, [
    projectId,
    page,
    searchQuery,
    statusFilter,
    typeFilter,
    priorityFilter,
    sourceFilter,
    reloadTick,
  ]);

  const canCreate = can('requirement:create');
  const canFullUpdate = can('requirement:update');
  const canDelete = can('requirement:delete');

  function canEditItem(req) {
    if (canFullUpdate) return true;
    return (
      activeProject?.myRole === 'stakeholder' &&
      req.submittedBy?._id === user?._id &&
      req.status === 'submitted'
    );
  }

  function isDeletableStatus(status) {
    return status === 'submitted' || status === 'rejected';
  }

  const hasActiveFilters =
    Boolean(searchQuery) ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    priorityFilter !== 'all' ||
    sourceFilter !== 'all';

  function resetFilters() {
    setSearchInput('');
    setSearchQuery('');
    setStatusFilter('all');
    setTypeFilter('all');
    setPriorityFilter('all');
    setSourceFilter('all');
    setPage(1);
  }

  async function handleFormSubmit(payload) {
    if (editingReq) {
      const updated = await requirementService.updateRequirement(
        projectId,
        editingReq._id,
        payload
      );
      setNotice({
        variant: 'success',
        message: `Requirement ${updated.code} updated successfully.`,
      });
    } else {
      const created = await requirementService.createRequirement(projectId, payload);
      setNotice({
        variant: 'success',
        message: `Requirement ${created.code} submitted with "Submitted" status.`,
      });
      setPage(1);
    }
    setReloadTick((t) => t + 1);
  }

  async function handleConfirmDelete() {
    if (!deletingReq) return;
    setDeleting(true);
    setNotice(null);
    try {
      await requirementService.deleteRequirement(projectId, deletingReq._id);
      setNotice({
        variant: 'success',
        message: `Requirement ${deletingReq.code} deleted.`,
      });
      setDeletingReq(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
      setDeletingReq(null);
    } finally {
      setDeleting(false);
    }
  }

  if (loadingProjects) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading project workspace..." />
      </div>
    );
  }

  if (!activeProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No active project selected"
        description="Select or create a project first before submitting or reviewing requirements."
        action={
          <Link
            to="/projects"
            className="tw-btn-primary inline-flex items-center px-4 py-2 text-sm"
          >
            Go to Projects
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-bold text-[#F2F5F7]">
              {activeProject.key}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#F2F5F7]">Requirements</h1>
          </div>
          <p className="mt-1 text-sm text-[#8796A0]">
            Capture unstructured stakeholder requirements, track lifecycle statuses, and refine details.
          </p>
        </div>

        {canCreate ? (
          <button
            type="button"
            onClick={() => {
              setEditingReq(null);
              setFormOpen(true);
            }}
            className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            Submit Requirement
          </button>
        ) : null}
      </div>

      {notice ? (
        <AlertBanner
          variant={notice.variant}
          message={notice.message}
          details={notice.details}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} />
      ) : null}

      {/* Search & Filters */}
      <div className="tw-card p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-[#66757F]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by code, title, or description..."
              className="tw-input w-full py-2 pr-3.5 pl-10 text-sm"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="tw-input px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            {REQUIREMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="tw-input px-3 py-2 text-sm"
          >
            <option value="all">All Types</option>
            {REQUIREMENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="tw-input px-3 py-2 text-sm"
          >
            <option value="all">All Priorities</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-source" className="text-xs font-medium text-[#8796A0]">
              Source:
            </label>
            <select
              id="filter-source"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="tw-input px-2.5 py-1 text-xs"
            >
              <option value="all">All Sources</option>
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="tw-tabular flex items-center gap-3 text-xs text-[#8796A0]">
            <span>
              {meta.total} {meta.total === 1 ? 'requirement' : 'requirements'}
            </span>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-[#F7966F] hover:text-[#EE703F]"
              >
                Reset filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* List / Loading / Empty */}
      {loading ? (
        <div className="tw-card flex justify-center py-14">
          <Spinner label="Loading requirements..." />
        </div>
      ) : requirements.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Search}
            title="No matching requirements"
            description="No requirements in this project matched your search or filter criteria."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="tw-btn-secondary px-4 py-2 text-sm"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={FileText}
            title="No requirements submitted yet"
            description="Submit raw stakeholder inputs, meeting notes, or feature ideas to begin building your structured specification."
            action={
              canCreate ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingReq(null);
                    setFormOpen(true);
                  }}
                  className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Submit First Requirement
                </button>
              ) : null
            }
          />
        )
      ) : (
        <div className="space-y-3">
          {requirements.map((req) => (
            <div
              key={req._id}
              className="tw-card tw-card-interactive p-5"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#F2F5F7]">
                      {req.code}
                    </span>
                    <RequirementStatusBadge status={req.status} />
                    <RequirementTypeBadge requirementType={req.requirementType} />
                    <PriorityBadge priority={req.suggestedPriority} />
                    <SourceTypeBadge sourceType={req.sourceType} />
                  </div>

                  <Link
                    to={`/projects/${activeProject._id}/requirements/${req._id}`}
                    className="mt-2.5 block text-base font-semibold text-[#F2F5F7] hover:text-[#F7966F]"
                  >
                    {req.title}
                  </Link>

                  <p className="mt-1 line-clamp-2 text-sm text-[#B7C3CA]">{req.rawText}</p>

                  <p className="mt-3 text-xs text-[#66757F]">
                    Submitted by{' '}
                    <span className="font-medium text-[#B7C3CA]">
                      {req.submittedBy?.name || 'Unknown'}
                    </span>{' '}
                    &middot; {new Date(req.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to={`/projects/${activeProject._id}/requirements/${req._id}`}
                    className="tw-btn-secondary px-3 py-1.5 text-xs"
                  >
                    View Details
                  </Link>
                  {canEditItem(req) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReq(req);
                        setFormOpen(true);
                      }}
                      className="tw-btn-secondary p-1.5"
                      aria-label={`Edit ${req.code}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  ) : null}
                  {canDelete && isDeletableStatus(req.status) ? (
                    <button
                      type="button"
                      onClick={() => setDeletingReq(req)}
                      className="rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 p-1.5 text-[#F38074] hover:bg-[#E55B4D]/20"
                      aria-label={`Delete ${req.code}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {meta.totalPages > 1 ? (
            <div className="tw-card flex items-center justify-between px-4 py-3 text-sm text-[#8796A0]">
              <span className="tw-tabular">
                Page <strong className="text-[#F2F5F7]">{meta.page}</strong> of{' '}
                <strong className="text-[#F2F5F7]">{meta.totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="tw-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="tw-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen ? (
        <RequirementFormModal
          key={editingReq?._id || 'create-req'}
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingReq(null);
          }}
          initialData={editingReq}
          allowClassificationEdit={canFullUpdate}
          onSubmit={handleFormSubmit}
        />
      ) : null}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingReq)}
        onClose={() => setDeletingReq(null)}
        title="Delete Requirement"
        subtitle={
          deletingReq
            ? `Are you sure you want to permanently delete "${deletingReq.code}: ${deletingReq.title}"?`
            : ''
        }
      >
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeletingReq(null)}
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
