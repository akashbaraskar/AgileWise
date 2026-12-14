import { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, Compass, FolderKanban, Plus, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
import RoleBadge from '../components/RoleBadge';
import Spinner from '../components/Spinner';
import WorkflowStepper from '../components/WorkflowStepper';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { SegmentedMeter } from '../components/ui/ProgressBar';
import { useAuth } from '../hooks/useAuth';
import { useProject } from '../hooks/useProject';
import { getStageRoute } from '../config/workflowStages';
import * as workflowService from '../services/workflowService';

export default function DashboardPage() {
  const { user } = useAuth();
  const { projects, activeProject, loadingProjects, projectError, selectProject } = useProject();
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!activeProject?._id) {
      return undefined;
    }
    let active = true;
    workflowService
      .getWorkflowProgress(activeProject._id)
      .then((prog) => {
        if (active) setProgress(prog);
      })
      .catch(() => {
        if (active) setProgress(null);
      });
    return () => {
      active = false;
    };
  }, [activeProject?._id]);

  const activeProgress =
    activeProject?._id && progress?.project?._id === activeProject._id ? progress : null;

  const stages = activeProgress?.stages || [];
  const completedStages = stages.filter((s) =>
    ['completed', 'approved', 'ready'].includes(s.status)
  ).length;
  const stageCompletionPct =
    stages.length > 0 ? Math.round((completedStages / stages.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        subtitle="Guide your software projects from Product Vision through Requirements, Epics, User Stories, and Acceptance Criteria."
        actions={
          activeProject ? (
            <>
              <Link
                to={`/projects/${activeProject._id}/workflow/analytics`}
                className="tw-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
              >
                <BarChart3 className="h-4 w-4 text-[#77D9C1]" />
                Project Analytics
              </Link>
              <Link
                to="/projects/new"
                className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
              >
                <Plus className="h-4 w-4" />
                New Project (AI Plan)
              </Link>
            </>
          ) : (
            <Link
              to="/projects/new"
              className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
            >
              <Plus className="h-4 w-4" />
              New Project (AI Plan)
            </Link>
          )
        }
      />

      {projectError ? <AlertBanner variant="error" message={projectError} /> : null}

      {/* Real Workspace Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="My Projects"
          value={loadingProjects ? '—' : projects.length}
          sub="Accessible workspaces"
          icon={FolderKanban}
          iconColor="text-[#EE703F]"
        />

        <StatCard
          label="Active Role"
          value={
            activeProject ? (
              <span className="inline-block align-middle">
                <RoleBadge role={activeProject.myRole} />
              </span>
            ) : (
              <span className="text-sm font-medium text-[#8796A0]">No project selected</span>
            )
          }
          sub={
            activeProject
              ? `${activeProject.permissions?.length || 0} granted capabilities`
              : 'Create or join a project'
          }
          icon={ShieldCheck}
          iconColor="text-[#5ECBB0]"
        />

        <div className="tw-card tw-card-interactive p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
              Active Workflow Stage
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
              <Compass className="h-4 w-4 text-[#67B8E3]" />
            </span>
          </div>
          <p className="mt-2.5 text-lg font-bold capitalize text-[#F2F5F7]">
            {activeProgress?.recommendedStage?.replace('-', ' ') ||
              (activeProject ? 'Loading...' : '—')}
          </p>
          {activeProgress && stages.length > 0 ? (
            <div className="mt-2.5">
              <SegmentedMeter value={stageCompletionPct} segments={14} />
            </div>
          ) : null}
          {activeProject && activeProgress ? (
            <Link
              to={
                activeProgress.recommendedStage === 'project-info'
                  ? `/projects/${activeProject._id}`
                  : getStageRoute(activeProject._id, activeProgress.recommendedStage)
              }
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#F7966F] hover:text-[#EE703F]"
            >
              Resume Workflow <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <p className="mt-1.5 text-xs text-[#8796A0]">14-stage AI-assisted pipeline</p>
          )}
        </div>
      </div>

      {activeProject && activeProgress ? (
        <WorkflowStepper
          projectId={activeProject._id}
          currentStage={activeProgress.recommendedStage}
          progress={activeProgress}
        />
      ) : null}

      {loadingProjects ? (
        <div className="tw-card flex justify-center py-12">
          <Spinner label="Loading your projects..." />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project with a Product Vision to begin collecting stakeholder requirements and generating Agile artifacts."
          action={
            <Link
              to="/projects/new"
              className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" />
              Create Your First Project
            </Link>
          }
        />
      ) : (
        <div className="tw-card p-6">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
            <h2 className="text-base font-semibold text-[#F2F5F7]">Your Projects</h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#F7966F] hover:text-[#EE703F]"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {projects.slice(0, 4).map((project) => {
              const isSelected = activeProject?._id === project._id;
              return (
                <div
                  key={project._id}
                  className={`flex items-center justify-between rounded-xl border p-4 transition ${
                    isSelected
                      ? 'border-[#EE703F]/45 bg-[#231B18]/70 shadow-[0_0_0_1px_rgba(238,112,63,0.18)]'
                      : 'border-white/[0.08] bg-[#11171B]/75 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isSelected ? 'bg-[#5ECBB0]' : 'bg-[#66757F]'
                        }`}
                      />
                      <span className="rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-xs font-semibold text-[#B7C3CA]">
                        {project.key}
                      </span>
                      <p className="truncate text-sm font-semibold text-[#F2F5F7]">
                        {project.name}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <RoleBadge role={project.myRole} />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {!isSelected ? (
                      <button
                        type="button"
                        onClick={() => selectProject(project._id)}
                        className="tw-btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        Set Active
                      </button>
                    ) : null}
                    <Link
                      to={`/projects/${project._id}/workflow/plan`}
                      className="tw-btn-primary px-3 py-1.5 text-xs"
                    >
                      Workflow
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
