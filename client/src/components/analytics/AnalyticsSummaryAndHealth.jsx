import {
  Activity,
  AlertOctagon,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileCheck2,
  Layers,
  ListChecks,
  ScrollText,
  TrendingUp,
  Users,
} from 'lucide-react';
import { SegmentedMeter } from '../ui/ProgressBar';
import { PROJECT_HEALTH_LABELS, SPRINT_HEALTH_CLASSES } from '../../utils/constants';

export default function AnalyticsSummaryAndHealth({ summary, progress, health, forecast }) {
  if (!summary || !progress) return null;

  const kpiCards = [
    {
      label: 'Execution Progress',
      value: `${summary.overallExecutionProgress}%`,
      sub: progress.primaryProgressMethod,
      icon: TrendingUp,
      color: 'text-[#EE703F]',
    },
    {
      label: 'Project Health',
      value: PROJECT_HEALTH_LABELS[summary.projectHealth] || summary.projectHealthLabel,
      sub: health?.score !== null && health?.score !== undefined ? `Score: ${health.score}/100` : 'No execution data yet',
      icon: Activity,
      color:
        summary.projectHealth === 'critical'
          ? 'text-[#E55B4D]'
          : summary.projectHealth === 'at_risk'
            ? 'text-[#E8B84B]'
            : 'text-[#5ECBB0]',
    },
    {
      label: 'Requirements',
      value: `${summary.approvedRequirements} / ${summary.totalRequirements}`,
      sub: summary.requirementEngineeringComplete ? 'RE Foundation Complete' : 'RE In Progress',
      icon: ClipboardList,
      color: 'text-[#67B8E3]',
    },
    {
      label: 'Epics & Stories',
      value: `${summary.completedUserStories} / ${summary.totalUserStories} stories`,
      sub: `${summary.completedEpics}/${summary.totalEpics} epics done · ${summary.totalBacklogItems} backlog`,
      icon: Layers,
      color: 'text-[#5ECBB0]',
    },
    {
      label: 'Acceptance Criteria',
      value: `${summary.passedAcceptanceCriteria} / ${summary.totalAcceptanceCriteria}`,
      sub: `${progress.acceptanceCriteria.percent}% QA verified`,
      icon: FileCheck2,
      color: 'text-[#9CA8FF]',
    },
    {
      label: 'Sprints',
      value: `${summary.completedSprints} / ${summary.totalSprints}`,
      sub: summary.activeSprint ? `Active: ${summary.activeSprint.code}` : 'No active sprint',
      icon: Compass,
      color: 'text-[#EE703F]',
    },
    {
      label: 'Tasks & Exceptions',
      value: `${summary.completedTasks} / ${summary.totalTasks} done`,
      sub: `${summary.blockedTasks} blocked · ${summary.overdueTasks} overdue`,
      icon: ListChecks,
      color: summary.blockedTasks > 0 ? 'text-[#E55B4D]' : 'text-[#5ECBB0]',
    },
    {
      label: 'Team Size & Horizon',
      value: `${summary.actualTeamSize} / ${summary.recommendedTeamSize || '—'} members`,
      sub: `Est. Duration: ${summary.estimatedProjectDuration}`,
      icon: Users,
      color: 'text-[#B7C3CA]',
    },
  ];

  const progressBars = [
    {
      label: 'Task Completion (Completed / Total Tasks)',
      value: `${progress.tasks.completed} / ${progress.tasks.total}`,
      percent: progress.tasks.percent,
      barClass: 'bg-[#67B8E3]',
    },
    {
      label: 'User Story Completion (Completed / Total Committed Stories)',
      value: `${progress.stories.completed} / ${progress.stories.total}`,
      percent: progress.stories.percent,
      barClass: 'bg-[#EE703F]',
    },
    {
      label: 'Story Point Completion (Completed / Total Committed Pts) — Primary Metric',
      value: `${progress.storyPoints.completed} / ${progress.storyPoints.total} pts`,
      percent: progress.storyPoints.percent,
      barClass: 'bg-[#5ECBB0]',
    },
    {
      label: 'Sprint Completion (Completed / Total Planned Sprints)',
      value: `${progress.sprints.completed} / ${progress.sprints.total}`,
      percent: progress.sprints.percent,
      barClass: 'bg-[#9CA8FF]',
    },
    {
      label: 'Acceptance Criteria QA Verification (Passed / Total Applicable ACs)',
      value: `${progress.acceptanceCriteria.passed} / ${progress.acceptanceCriteria.total}`,
      percent: progress.acceptanceCriteria.percent,
      barClass: 'bg-[#E8B84B]',
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="tw-card tw-card-interactive p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#8796A0]">
                <span>{card.label}</span>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </div>
              <p className="tw-tabular mt-2 text-xl font-bold text-[#F2F5F7]">{card.value}</p>
              <p className="mt-1 text-[11px] text-[#8796A0]">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Explicit Multi-Dimension Progress Breakdown */}
      <section className="tw-card p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
              <ScrollText className="h-4 w-4 text-[#EE703F]" />
              Separate Progress Measurements (No Blended Scores)
            </h3>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Primary execution metric: <strong className="text-[#F2F5F7]">{progress.primaryProgressMethod}</strong>. Requirement engineering completion is tracked separately from software delivery execution.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
              summary.requirementEngineeringComplete
                ? 'border-[#5ECBB0]/35 bg-[#5ECBB0]/14 text-[#77D9C1]'
                : 'border-[#E8B84B]/35 bg-[#E8B84B]/14 text-[#F2CA6B]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {summary.requirementEngineeringComplete ? 'Requirements Ready' : 'Requirements In Review'}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {progressBars.map((bar) => (
            <div key={bar.label}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#B7C3CA]">{bar.label}</span>
                <span className="tw-tabular font-semibold text-[#F2F5F7]">
                  {bar.value} ({bar.percent}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${bar.barClass}`}
                  style={{ width: `${Math.min(100, bar.percent || 0)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Project Health + Deterministic Delivery Forecast */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="tw-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
              <AlertOctagon className="h-4 w-4 text-[#EE703F]" />
              Deterministic Project Health Assessment
            </h3>
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                SPRINT_HEALTH_CLASSES[health?.status] || ''
              }`}
            >
              {health?.label || 'Unknown'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8796A0]">
            Calculated transparently on the backend from live project metrics (independent of Gemini).
          </p>

          {health?.score !== null && health?.score !== undefined ? (
            <div className="mt-3">
              <SegmentedMeter value={health.score} segments={14} />
            </div>
          ) : null}

          <div className="mt-3 space-y-2">
            {(health?.reasons || []).map((r, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3 text-xs ${
                  r.state === 'critical'
                    ? 'border-[#E55B4D]/35 bg-[#E55B4D]/10'
                    : r.state === 'warning'
                      ? 'border-[#E8B84B]/35 bg-[#E8B84B]/10'
                      : 'border-white/[0.08] bg-[#11171B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#F2F5F7]">{r.indicator}</strong>
                  <span className="tw-tabular font-mono text-[11px] font-semibold text-[#B7C3CA]">
                    {r.metric}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#8796A0]">{r.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="tw-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
              <CalendarClock className="h-4 w-4 text-[#77D9C1]" />
              Baseline Delivery Forecast
            </h3>
            <span className="rounded-full border border-[#67B8E3]/35 bg-[#67B8E3]/14 px-2.5 py-0.5 text-[11px] font-semibold text-[#8BCBF0]">
              {forecast?.isProvisional ? 'Provisional Forecast' : 'Velocity-Measured Forecast'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="tw-card-inset p-3">
              <p className="text-[#8796A0]">Remaining Story Points</p>
              <p className="tw-tabular mt-0.5 text-lg font-bold text-[#F2F5F7]">
                {forecast?.remainingStoryPoints ?? 0} pts
              </p>
            </div>
            <div className="tw-card-inset p-3">
              <p className="text-[#8796A0]">Est. Remaining Sprints</p>
              <p className="tw-tabular mt-0.5 text-lg font-bold text-[#F7966F]">
                {forecast?.estimatedRemainingSprints ?? '—'}
              </p>
            </div>
            <div className="tw-card-inset p-3">
              <p className="text-[#8796A0]">Original Est. Completion</p>
              <p className="tw-tabular mt-0.5 font-mono text-sm font-bold text-[#F2F5F7]">
                {forecast?.originalEstimatedCompletionDate || 'Relative Timeline'}
              </p>
            </div>
            <div className="tw-card-inset p-3">
              <p className="text-[#8796A0]">Projected Forecast Date</p>
              <p className="tw-tabular mt-0.5 font-mono text-sm font-bold text-[#77D9C1]">
                {forecast?.currentForecastCompletionDate || 'Start Sprint for Dates'}
              </p>
            </div>
          </div>

          <div className="tw-card-inset mt-3 p-3 text-xs">
            <p className="font-semibold text-[#B7C3CA]">Forecast Assumptions (Advisory — Not Guaranteed Deadlines):</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#8796A0]">
              {(forecast?.assumptions || []).map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
