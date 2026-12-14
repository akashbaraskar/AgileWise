import { useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Code2,
  Compass,
  FileSearch,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import ProfileMenu from '../components/ProfileMenu';
import RoleBadge from '../components/RoleBadge';
import ThemeToggle from '../components/ThemeToggle';
import WorkflowSidebar from '../components/workflow/WorkflowSidebar';
import { useProject } from '../hooks/useProject';
import { getWorkflowProgress } from '../services/workflowService';

export default function DashboardLayout() {
  const { projects, activeProject, selectProject } = useProject();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workflowProgress, setWorkflowProgress] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    if (!activeProject?._id) {
      return () => {
        active = false;
      };
    }
    getWorkflowProgress(activeProject._id)
      .then((prog) => {
        if (active) setWorkflowProgress(prog);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeProject?._id, location.pathname]);

  function navClass({ isActive }) {
    return `flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
      isActive
        ? 'border border-[var(--tw-border-strong)] bg-[var(--tw-bg-soft-strong)] text-[var(--tw-text-primary)] font-semibold'
        : 'border border-transparent text-[var(--tw-text-secondary)] hover:bg-[var(--tw-bg-hover)] hover:text-[var(--tw-text-primary)]'
    }`;
  }

  function handleProjectSwitch(projectId) {
    selectProject(projectId);
    if (projectId) {
      navigate(`/projects/${projectId}/vision`);
    }
  }

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between border-r border-white/[0.08] bg-[#12181C] px-4 py-5">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1">
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#F2F5F7]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EE703F] text-white shadow-[0_4px_14px_-4px_rgba(238,112,63,0.65)]">
              <Compass className="h-4 w-4" />
            </span>
            <span>AgileWise</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-[#8796A0] hover:bg-white/[0.06] hover:text-[#F2F5F7] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-2xl border border-white/[0.09] bg-[#171E23] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex items-center justify-between">
            <label
              htmlFor="active-project-select"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8796A0]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeProject ? 'bg-[#5ECBB0]' : 'bg-[#66757F]'
                }`}
              />
              Active Project
            </label>
            <Link
              to="/projects/new"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex items-center gap-1 rounded-full bg-[#EE703F]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F7966F] transition hover:bg-[#EE703F]/25"
            >
              <Plus className="h-3 w-3" />
              New
            </Link>
          </div>
          <select
            id="active-project-select"
            value={activeProject?._id || ''}
            onChange={(e) => handleProjectSwitch(e.target.value)}
            disabled={projects.length === 0}
            className="tw-input mt-2 w-full px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            {projects.length === 0 ? (
              <option value="">No projects yet</option>
            ) : (
              projects.map((p) => (
                <option key={p._id} value={p._id}>
                  [{p.key}] {p.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-[#66757F]">
            Workspace
          </p>
          <nav className="space-y-0.5" aria-label="Workspace Navigation">
            <NavLink to="/dashboard" className={navClass} onClick={() => setSidebarOpen(false)}>
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/projects" end className={navClass} onClick={() => setSidebarOpen(false)}>
              <FolderKanban className="h-4 w-4 shrink-0" />
              <span>Projects</span>
            </NavLink>
            <NavLink to="/projects/new" className={navClass} onClick={() => setSidebarOpen(false)}>
              <Plus className="h-4 w-4 shrink-0" />
              <span>New Project</span>
            </NavLink>
            <NavLink to="/requirements" className={navClass} onClick={() => setSidebarOpen(false)}>
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span>Requirements Hub</span>
            </NavLink>
            <NavLink to="/ai-analysis" className={navClass} onClick={() => setSidebarOpen(false)}>
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>AI Analysis</span>
            </NavLink>
          </nav>
        </div>

        {activeProject ? (
          <div className="border-t border-white/[0.07] pt-4">
            <WorkflowSidebar
              projectId={activeProject._id}
              progress={activeProject?._id ? workflowProgress : null}
              onCloseMobile={() => setSidebarOpen(false)}
            />
          </div>
        ) : null}

        {activeProject ? (
          <div className="space-y-1.5 border-t border-white/[0.07] pt-4">
            <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-[#66757F]">
              Tracking &amp; Insights
            </p>
            <nav className="space-y-0.5" aria-label="Project Tracking and Insights Navigation">
              <NavLink
                to={`/projects/${activeProject._id}/kanban`}
                className={navClass}
                onClick={() => setSidebarOpen(false)}
              >
                <Kanban className="h-4 w-4 shrink-0 text-[#77D9C1]" />
                <span>Kanban Board</span>
              </NavLink>
              <NavLink
                to={`/projects/${activeProject._id}/workflow/analytics`}
                className={navClass}
                onClick={() => setSidebarOpen(false)}
              >
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span>Analytics &amp; Reports</span>
              </NavLink>
              <NavLink
                to={`/projects/${activeProject._id}/workflow/review`}
                className={navClass}
                onClick={() => setSidebarOpen(false)}
              >
                <FileSearch className="h-4 w-4 shrink-0" />
                <span>Traceability Matrix</span>
              </NavLink>
            </nav>
          </div>
        ) : null}
      </div>

      <div className="mt-6 border-t border-white/[0.07] pt-4">
        <nav className="space-y-0.5" aria-label="Account Navigation">
          {activeProject ? (
            <NavLink
              to={`/projects/${activeProject._id}`}
              end
              className={navClass}
              onClick={() => setSidebarOpen(false)}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>Project Settings</span>
            </NavLink>
          ) : null}
          <NavLink to="/profile" className={navClass} onClick={() => setSidebarOpen(false)}>
            <UserCheck className="h-4 w-4 shrink-0" />
            <span>My Profile</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent">
      <aside className="hidden w-72 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto print:hidden">
        {sidebarContent}
      </aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] overflow-y-auto">{sidebarContent}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="tw-glass sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-x-0 border-t-0 border-b border-white/[0.08] px-4 sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-[#B7C3CA] hover:bg-white/[0.08] hover:text-[#F2F5F7] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            {activeProject ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#171E23] px-3 py-1">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#5ECBB0]" />
                  <span className="font-mono text-xs font-bold text-[#F2F5F7]">
                    {activeProject.key}
                  </span>
                  <span className="hidden max-w-[200px] truncate text-xs font-medium text-[#B7C3CA] sm:inline">
                    {activeProject.name}
                  </span>
                </div>
                <RoleBadge role={activeProject.myRole} />
                {workflowProgress?.recommendedStage ? (
                  <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#B7C3CA] xl:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EE703F]" />
                    {workflowProgress.recommendedStage.replace(/-/g, ' ')}
                  </span>
                ) : null}
              </div>
            ) : (
              <span className="rounded-full border border-white/10 bg-[#171E23] px-3 py-1 text-xs font-medium text-[#8796A0]">
                No active project selected
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {activeProject ? (
              <div className="hidden items-center gap-1.5 md:flex">
                <Link
                  to={`/projects/${activeProject._id}/development`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#171E23] px-3 py-1.5 text-xs font-semibold text-[#B7C3CA] transition hover:border-white/20 hover:text-[#F2F5F7]"
                >
                  <Code2 className="h-3.5 w-3.5 text-[#EE703F]" />
                  Development
                </Link>
                <Link
                  to={`/projects/${activeProject._id}/kanban`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#171E23] px-3 py-1.5 text-xs font-semibold text-[#B7C3CA] transition hover:border-white/20 hover:text-[#F2F5F7]"
                >
                  <Kanban className="h-3.5 w-3.5 text-[#77D9C1]" />
                  Kanban Board
                </Link>
                <Link
                  to={`/projects/${activeProject._id}/workflow/analytics`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#171E23] px-3 py-1.5 text-xs font-semibold text-[#B7C3CA] transition hover:border-white/20 hover:text-[#F2F5F7]"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-[#EE703F]" />
                  Analytics
                </Link>
              </div>
            ) : null}
            <ThemeToggle />
            <ProfileMenu />
          </div>
        </header>

        <main className="tw-animate-enter mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

        <footer className="border-t border-white/[0.07] bg-[#12181C]/70 px-6 py-4 text-center text-[13px] text-[#66757F] print:hidden">
          &copy; 2026 AgileWise. Precision AI-Assisted Agile Engineering.
        </footer>
      </div>
    </div>
  );
}
