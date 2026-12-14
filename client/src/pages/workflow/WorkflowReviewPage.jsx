import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Compass,
  Cpu,
  FileCheck2,
  Kanban,
  Layers,
  ListOrdered,
  ScrollText,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import Spinner from '../../components/Spinner';
import { useProject } from '../../hooks/useProject';
import * as workflowService from '../../services/workflowService';
import {
  AC_VERIFICATION_CLASSES,
  AC_VERIFICATION_LABELS,
  APPROVAL_STATUS_CLASSES,
  APPROVAL_STATUS_LABELS,
  MVP_CLASSIFICATION_CLASSES,
  MVP_CLASSIFICATION_LABELS,
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  TASK_EXECUTION_STATUS_CLASSES,
  TASK_EXECUTION_STATUS_LABELS,
  TECH_CATEGORY_LABELS,
} from '../../utils/constants';

export default function WorkflowReviewPage() {
  const { projectId } = useParams();
  const { selectProject } = useProject();

  const [traceability, setTraceability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const trace = await workflowService.getProjectTraceability(projectId);
        if (!active) return;
        selectProject(projectId);
        setTraceability(trace);
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [projectId, selectProject]);

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Compiling Project Overview & Traceability..." />
      </div>
    );
  }

  if (error) {
    return <AlertBanner variant="error" message={error.message} details={error.details} />;
  }

  const summary = traceability?.summary || {};
  const project = traceability?.project || {};
  const plan = traceability?.plan || null;
  const team = traceability?.team || null;
  const technology = traceability?.technology || null;
  const vision = plan?.vision || project.vision || {};
  const requirementRows = traceability?.requirementTraceability || [];
  const epicTree = traceability?.epicTree || [];
  const uncovered = traceability?.uncoveredRequirements || [];
  const workload = traceability?.workload || null;

  return (
    <div className="tw-animate-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              summary.workflowCompleted
                ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]'
                : summary.backlogCompleted
                  ? 'border-[#EE703F]/30 bg-[#EE703F]/12 text-[#F69B78]'
                  : summary.requirementEngineeringCompleted
                    ? 'border-[#67B8E3]/30 bg-[#67B8E3]/12 text-[#8FD0F0]'
                    : 'border-white/12 bg-white/[0.06] text-[#B7C3CA]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {summary.workflowCompleted
              ? 'Sprint Execution & Workflow Completed'
              : summary.sprintPlanningCompleted
                ? 'Sprint Plan Approved — Ready for Execution'
                : summary.backlogCompleted
                  ? 'Product Backlog Approved'
                  : summary.requirementEngineeringCompleted
                    ? 'Requirement Engineering Completed'
                    : 'Workflow In Progress'}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F2F5F7]">
            {project.name} — Project Overview &amp; Traceability
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/projects/${projectId}/workflow/sprint-planning`}
            className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            Sprint Planning
          </Link>
          <Link
            to={`/projects/${projectId}/development`}
            className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
          >
            <Kanban className="h-4 w-4" />
            Development Workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="tw-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
            <span>Team Size</span>
            <Users className="h-4 w-4 text-[#EE703F]" />
          </div>
          <p className="tw-tabular mt-2 text-3xl font-bold text-[#F2F5F7]">{summary.teamSize || 0}</p>
          <p className="tw-tabular mt-1 text-xs text-[#66757F]">{team?.roles?.length || 0} roles</p>
        </div>

        <div className="tw-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
            <span>Requirements</span>
            <ClipboardList className="h-4 w-4 text-[#67B8E3]" />
          </div>
          <p className="tw-tabular mt-2 text-3xl font-bold text-[#F2F5F7]">
            {summary.approvedRequirements || 0}{' '}
            <span className="text-base font-medium text-[#66757F]">
              / {summary.totalRequirements || 0}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#66757F]">Approved / Total</p>
        </div>

        <div className="tw-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
            <span>Epics</span>
            <Layers className="h-4 w-4 text-[#5ECBB0]" />
          </div>
          <p className="tw-tabular mt-2 text-3xl font-bold text-[#F2F5F7]">
            {summary.approvedEpics || 0}{' '}
            <span className="text-base font-medium text-[#66757F]">
              / {summary.totalEpics || 0}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#66757F]">Approved / Total</p>
        </div>

        <div className="tw-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
            <span>User Stories</span>
            <ScrollText className="h-4 w-4 text-[#E8B84B]" />
          </div>
          <p className="tw-tabular mt-2 text-3xl font-bold text-[#F2F5F7]">
            {summary.approvedStories || 0}{' '}
            <span className="text-base font-medium text-[#66757F]">
              / {summary.totalStories || 0}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#66757F]">Approved / Total</p>
        </div>

        <div className="tw-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
            <span>Criteria</span>
            <FileCheck2 className="h-4 w-4 text-[#77D9C1]" />
          </div>
          <p className="tw-tabular mt-2 text-3xl font-bold text-[#F2F5F7]">
            {summary.approvedAcceptanceCriteria || 0}{' '}
            <span className="text-base font-medium text-[#66757F]">
              / {summary.totalAcceptanceCriteria || 0}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#66757F]">Approved / Total</p>
        </div>
      </div>

      {/* Product Backlog Metrics & Priority Distribution */}
      <section className="tw-card p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <ListOrdered className="h-4 w-4 text-[#EE703F]" />
              Product Backlog &amp; Prioritization Summary
            </h2>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Calculated directly from persisted MongoDB Product Backlog records.
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
              summary.backlogCompletionStatus === 'completed'
                ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]'
                : summary.backlogCompletionStatus === 'in_review'
                  ? 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]'
                  : 'border-white/12 bg-white/[0.06] text-[#B7C3CA]'
            }`}
          >
            Backlog Status:{' '}
            {summary.backlogCompletionStatus === 'completed'
              ? 'Completed (Sprint Planning Ready)'
              : summary.backlogCompletionStatus === 'in_review'
                ? 'In Review'
                : 'Not Started'}
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Total Backlog Items</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
              {summary.totalBacklogItems || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Approved Backlog Items</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#77D9C1]">
              {summary.approvedBacklogItems || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Total Story Points</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F69B78]">
              {summary.totalEstimatedStoryPoints || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">MVP Features</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
              {summary.mvpFeatureCount || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Priority Distribution</p>
            <div className="tw-tabular mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="rounded border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-1.5 py-0.5 text-[#F4A69E]">
                M: {summary.priorityDistribution?.must || 0}
              </span>
              <span className="rounded border border-[#E8B84B]/30 bg-[#E8B84B]/12 px-1.5 py-0.5 text-[#F4D078]">
                S: {summary.priorityDistribution?.should || 0}
              </span>
              <span className="rounded border border-[#67B8E3]/30 bg-[#67B8E3]/12 px-1.5 py-0.5 text-[#8FD0F0]">
                C: {summary.priorityDistribution?.could || 0}
              </span>
              <span className="rounded border border-white/12 bg-white/[0.06] px-1.5 py-0.5 text-[#B7C3CA]">
                W: {summary.priorityDistribution?.wont || 0}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sprint Planning & Workload Distribution Summary */}
      <section className="tw-card p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <CalendarRange className="h-4 w-4 text-[#5ECBB0]" />
              Sprint Planning &amp; Task Allocation Summary
            </h2>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              {summary.plannedProjectDuration
                ? `Planned Duration: ${summary.plannedProjectDuration}`
                : 'Sprint plan duration & capacity derived from persisted Sprint and Task records.'}
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
              summary.sprintPlanningApprovalStatus === 'approved'
                ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]'
                : summary.sprintPlanningApprovalStatus === 'pending_review'
                  ? 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]'
                  : 'border-white/12 bg-white/[0.06] text-[#B7C3CA]'
            }`}
          >
            Sprint Plan:{' '}
            {summary.sprintPlanningApprovalStatus === 'approved'
              ? summary.kanbanReady
                ? 'Approved & Active Sprint Started'
                : 'Approved'
              : summary.sprintPlanningApprovalStatus === 'pending_review'
                ? 'Pending Review'
                : 'Not Started'}
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Planned Sprints</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
              {summary.totalPlannedSprints || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Tasks Done</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#77D9C1]">
              {summary.completedTasks || 0}{' '}
              <span className="text-sm font-medium text-[#66757F]">
                / {summary.totalGeneratedTasks || 0}
              </span>
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Blocked Tasks</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F4A69E]">
              {summary.blockedTasksCount || 0}
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">AC Verified</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#8FD0F0]">
              {summary.passedAcceptanceCriteriaCount || 0}{' '}
              <span className="text-sm font-medium text-[#66757F]">
                / {summary.totalAcceptanceCriteria || 0}
              </span>
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Actual / Est Hours</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
              {summary.totalActualHours || 0}h{' '}
              <span className="text-sm font-medium text-[#66757F]">
                / {summary.totalEstimatedDevelopmentHours || 0}h
              </span>
            </p>
          </div>
          <div className="tw-card-inset p-4">
            <p className="text-xs font-semibold text-[#8796A0]">Completed Sprints</p>
            <p className="tw-tabular mt-1 text-2xl font-bold text-[#F69B78]">
              {summary.completedSprints || 0}{' '}
              <span className="text-sm font-medium text-[#66757F]">
                / {summary.totalPlannedSprints || 0}
              </span>
            </p>
          </div>
        </div>

        {(workload?.roleWorkload || []).length > 0 ? (
          <div className="tw-tabular mt-4 flex flex-wrap gap-2">
            {workload.roleWorkload.map((rw) => (
              <span
                key={rw.roleName}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  rw.status === 'overloaded'
                    ? 'border-[#E55B4D]/30 bg-[#E55B4D]/12 text-[#F4A69E]'
                    : rw.status === 'underutilized'
                      ? 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]'
                      : 'border-white/10 bg-[#11171B] text-[#B7C3CA]'
                }`}
              >
                <strong className="text-[#F2F5F7]">{rw.roleName}:</strong> {rw.assignedHours}h / {rw.availableHours}h (
                {rw.utilizationPercent !== null ? `${rw.utilizationPercent}%` : '—'})
              </span>
            ))}
          </div>
        ) : null}
      </section>

      {/* Vision + Team + Tech Stack Overview */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="tw-card p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Compass className="h-4 w-4 text-[#EE703F]" />
            Product Vision
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#B7C3CA]">
            {vision.productVisionStatement || vision.productVision || '—'}
          </p>
          {plan?.timeline?.estimatedDuration ? (
            <p className="mt-3 text-xs font-semibold text-[#77D9C1]">
              Estimated Duration: {plan.timeline.estimatedDuration}
            </p>
          ) : null}
        </section>

        <section className="tw-card p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Users className="h-4 w-4 text-[#5ECBB0]" />
            Team Roles ({team?.recommendedTeamSize || 0})
          </h2>
          <ul className="mt-3 space-y-1.5 text-xs text-[#B7C3CA]">
            {(team?.roles || []).map((r, i) => (
              <li key={i} className="tw-card-inset flex items-center justify-between px-2.5 py-1.5">
                <span className="font-medium text-[#F2F5F7]">{r.roleName}</span>
                <span className="tw-tabular font-bold text-[#F69B78]">&times;{r.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="tw-card p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Cpu className="h-4 w-4 text-[#67B8E3]" />
            Technology Stack ({technology?.technologies?.length || 0})
          </h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(technology?.technologies || []).map((t, i) => (
              <span
                key={i}
                className="rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-1 text-xs text-[#E3EAEE]"
              >
                <strong className="text-[#77D9C1]">
                  {TECH_CATEGORY_LABELS[t.category] || t.category}:
                </strong>{' '}
                {t.technologyName}
              </span>
            ))}
          </div>
        </section>
      </div>

      {uncovered.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Uncovered Requirements Detected"
          message={`${uncovered.length} requirement(s) are not yet traced to an Epic or User Story:`}
          details={uncovered.map((r) => ({ field: r.code, message: r.title }))}
        />
      ) : null}

      {/* Traceability Table */}
      <section className="tw-card p-6">
        <h2 className="text-base font-semibold text-[#F2F5F7]">
          Requirement &rarr; Epic &rarr; User Story &rarr; Criteria &rarr; Backlog Item &rarr; Sprint &rarr; Task Traceability Matrix
        </h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="min-w-full divide-y divide-white/[0.08] text-left text-xs">
            <thead className="bg-[#11171B] text-[#8796A0]">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Requirement</th>
                <th className="px-3 py-2.5 font-semibold">Linked Epics</th>
                <th className="px-3 py-2.5 font-semibold">Linked User Stories</th>
                <th className="px-3 py-2.5 font-semibold">Criteria</th>
                <th className="px-3 py-2.5 font-semibold">Backlog Items</th>
                <th className="px-3 py-2.5 font-semibold">Sprints</th>
                <th className="px-3 py-2.5 font-semibold">Tasks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] bg-[#171E23]">
              {requirementRows.map((row) => (
                <tr key={row._id} className="align-top transition hover:bg-white/[0.02]">
                  <td className="px-3 py-3">
                    <span className="font-mono font-bold text-[#77D9C1]">{row.code}</span>
                    <p className="mt-0.5 font-medium text-[#E3EAEE]">{row.title}</p>
                  </td>
                  <td className="px-3 py-3">
                    {row.epics.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.epics.map((ep) => (
                          <span
                            key={ep._id}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                              APPROVAL_STATUS_CLASSES[ep.approvalStatus] || ''
                            }`}
                          >
                            {ep.code}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#F4D078]">
                        <AlertTriangle className="h-3 w-3" /> None
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {row.stories.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.stories.map((st) => (
                          <span
                            key={st._id}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                              APPROVAL_STATUS_CLASSES[st.approvalStatus] || ''
                            }`}
                          >
                            {st.code}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#66757F]">None</span>
                    )}
                  </td>
                  <td className="tw-tabular px-3 py-3 font-semibold text-[#F2F5F7]">
                    {row.acceptanceCriteriaCount}
                  </td>
                  <td className="px-3 py-3">
                    {(row.backlogItems || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.backlogItems.map((bl) => (
                          <span
                            key={bl._id}
                            className={`tw-tabular inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] ${
                              APPROVAL_STATUS_CLASSES[bl.approvalStatus] || ''
                            }`}
                          >
                            #{bl.implementationOrder} {bl.code} ({bl.estimatedStoryPoints}pt)
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#66757F]">None</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {(row.sprints || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.sprints.map((sp) => (
                          <span
                            key={sp._id}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                              APPROVAL_STATUS_CLASSES[sp.approvalStatus] || ''
                            }`}
                          >
                            {sp.code}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#66757F]">None</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {(row.tasks || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.tasks.map((t) => (
                          <span
                            key={t._id}
                            className={`tw-tabular inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] ${
                              TASK_EXECUTION_STATUS_CLASSES[t.executionStatus] ||
                              APPROVAL_STATUS_CLASSES[t.approvalStatus] ||
                              ''
                            }`}
                          >
                            {t.code}: {TASK_EXECUTION_STATUS_LABELS[t.executionStatus] || t.executionStatus} (
                            {t.actualHours || 0}/{t.estimatedHours}h)
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#66757F]">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Hierarchy */}
      <section className="tw-card space-y-4 p-6">
        <h2 className="text-base font-semibold text-[#F2F5F7]">
          Complete Specification Hierarchy
        </h2>
        {epicTree.map((epic) => (
          <div key={epic._id} className="tw-card-inset p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-white/10 bg-[#171E23] px-2 py-0.5 font-mono text-xs font-bold text-[#F69B78]">
                {epic.code}
              </span>
              <span className="text-sm font-bold text-[#F2F5F7]">{epic.title}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  APPROVAL_STATUS_CLASSES[epic.approvalStatus] || ''
                }`}
              >
                {APPROVAL_STATUS_LABELS[epic.approvalStatus] || epic.approvalStatus}
              </span>
            </div>

            <div className="mt-3 space-y-3 border-l-2 border-[#EE703F]/30 pl-4">
              {epic.stories.length === 0 ? (
                <p className="text-xs text-[#66757F]">No user stories under this epic.</p>
              ) : (
                epic.stories.map((story) => (
                  <div key={story._id} className="rounded-xl border border-white/[0.06] bg-[#171E23] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#77D9C1]">
                        {story.code}
                      </span>
                      <span className="text-xs font-semibold text-[#F2F5F7]">{story.title}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          APPROVAL_STATUS_CLASSES[story.approvalStatus] || ''
                        }`}
                      >
                        {APPROVAL_STATUS_LABELS[story.approvalStatus] || story.approvalStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#B7C3CA]">{story.description}</p>
                    {story.backlogItem ? (
                      <div className="tw-tabular mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded border border-[#EE703F]/30 bg-[#EE703F]/12 px-2 py-0.5 font-mono font-bold text-[#F69B78]">
                          Backlog #{story.backlogItem.implementationOrder}: {story.backlogItem.code}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-semibold ${
                            PRIORITY_CLASSES[story.backlogItem.priority] || ''
                          }`}
                        >
                          {PRIORITY_LABELS[story.backlogItem.priority] || story.backlogItem.priority}
                        </span>
                        <span className="rounded-full border border-white/10 bg-[#11171B] px-2 py-0.5 font-semibold text-[#B7C3CA]">
                          {story.backlogItem.estimatedStoryPoints} pts
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-semibold ${
                            MVP_CLASSIFICATION_CLASSES[story.backlogItem.mvpClassification] || ''
                          }`}
                        >
                          {MVP_CLASSIFICATION_LABELS[story.backlogItem.mvpClassification] ||
                            story.backlogItem.mvpClassification}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-semibold ${
                            APPROVAL_STATUS_CLASSES[story.backlogItem.approvalStatus] || ''
                          }`}
                        >
                          {APPROVAL_STATUS_LABELS[story.backlogItem.approvalStatus] ||
                            story.backlogItem.approvalStatus}
                        </span>
                      </div>
                    ) : null}
                    {story.sprint ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2 py-0.5 font-mono font-bold text-[#8FD0F0]">
                          {story.sprint.code}: {story.sprint.name} ({story.sprint.executionStatus})
                        </span>
                      </div>
                    ) : null}
                    {story.acceptanceCriteria.length > 0 ? (
                      <ul className="mt-2 space-y-1.5 border-l-2 border-[#5ECBB0]/30 pl-3">
                        {story.acceptanceCriteria.map((ac) => (
                          <li key={ac._id} className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#B7C3CA]">
                            <span className="font-mono font-bold text-[#F2F5F7]">{ac.code}:</span>{' '}
                            <span>
                              <strong className="text-[#F2F5F7]">GIVEN</strong> {ac.given} <strong className="text-[#F2F5F7]">WHEN</strong> {ac.when}{' '}
                              <strong className="text-[#F2F5F7]">THEN</strong> {ac.then}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                                AC_VERIFICATION_CLASSES[ac.verificationStatus || 'pending'] || ''
                              }`}
                            >
                              {AC_VERIFICATION_LABELS[ac.verificationStatus || 'pending'] ||
                                ac.verificationStatus}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {(story.tasks || []).length > 0 ? (
                      <ul className="mt-2 space-y-1 border-l-2 border-[#67B8E3]/30 pl-3">
                        {story.tasks.map((t) => (
                          <li key={t._id} className="tw-tabular flex flex-wrap items-center gap-1.5 text-[11px] text-[#B7C3CA]">
                            <span className="font-mono font-bold text-[#8FD0F0]">{t.code}:</span>{' '}
                            <span>
                              {t.title} — <em>{t.recommendedTeamRole}</em> (
                              {t.assigneeId?.name ? t.assigneeId.name : 'Unassigned'},{' '}
                              {t.actualHours || 0}/{t.estimatedHours}h)
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                                TASK_EXECUTION_STATUS_CLASSES[t.executionStatus] || ''
                              }`}
                            >
                              {TASK_EXECUTION_STATUS_LABELS[t.executionStatus] || t.executionStatus}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
