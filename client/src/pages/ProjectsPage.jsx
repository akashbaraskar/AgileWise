import { useMemo, useState } from 'react';
import { FolderKanban, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import CreateProjectModal from '../components/CreateProjectModal';
import EmptyState from '../components/EmptyState';
import RoleBadge from '../components/RoleBadge';
import Spinner from '../components/Spinner';
import PageHeader from '../components/ui/PageHeader';
import { useProject } from '../hooks/useProject';
import { PROJECT_STATUS_CLASSES, PROJECT_STATUS_LABELS } from '../utils/constants';

export default function ProjectsPage() {
  const { projects, activeProject, loadingProjects, projectError, selectProject, refreshProjects } =
    useProject();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.key.toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        subtitle="Create isolated workspaces and switch between projects you belong to."
        actions={
          <Link
            to="/projects/new"
            className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            Create Project with Vision
          </Link>
        }
      />

      {projectError ? (
        <AlertBanner
          variant="error"
          message={projectError}
          details={[]}
          onDismiss={refreshProjects}
        />
      ) : null}

      <div className="tw-card flex flex-col gap-3 p-3.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-[#66757F]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name, key, or description..."
            className="tw-input w-full py-2 pr-3.5 pl-10 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter projects by status"
          className="tw-input px-3.5 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loadingProjects ? (
        <div className="tw-card flex justify-center py-14">
          <Spinner label="Loading projects..." />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="You don't belong to any projects yet. Create a project to get started or ask a Project Owner to invite you."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" />
              Create Project
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching projects"
          description="Try clearing your search query or changing the status filter."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
              className="tw-btn-secondary px-4 py-2 text-sm"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const isCurrent = activeProject?._id === project._id;
            const statusCls =
              PROJECT_STATUS_CLASSES[project.status] || PROJECT_STATUS_CLASSES.active;
            return (
              <div
                key={project._id}
                className={`tw-card tw-card-interactive flex flex-col justify-between p-5 ${
                  isCurrent ? 'border-[#EE703F]/45 ring-1 ring-[#EE703F]/25' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono text-xs font-semibold text-[#B7C3CA]">
                      {project.key}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusCls}`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {PROJECT_STATUS_LABELS[project.status] || project.status}
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-[#F2F5F7]">{project.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-[#8796A0]">
                    {project.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 border-t border-white/[0.07] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <RoleBadge role={project.myRole} />
                    <div className="flex items-center gap-1.5">
                      {!isCurrent ? (
                        <button
                          type="button"
                          onClick={() => selectProject(project._id)}
                          className="tw-btn-secondary px-2.5 py-1 text-xs"
                        >
                          Select
                        </button>
                      ) : null}
                      <Link
                        to={`/projects/${project._id}/workflow/plan`}
                        className="tw-btn-primary px-3 py-1 text-xs"
                      >
                        Workflow
                      </Link>
                      <Link
                        to={`/projects/${project._id}`}
                        className="tw-btn-secondary px-2.5 py-1 text-xs"
                      >
                        Settings
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateProjectModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => navigate(`/projects/${created._id}/workflow/plan`)}
      />
    </div>
  );
}
