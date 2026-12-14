import {
  AlertOctagon,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  ListChecks,
} from 'lucide-react';

export default function SprintProgressSection({ progress, sprint }) {
  if (!progress) return null;

  const ac = progress.acceptanceCriteriaSummary || { total: 0, passed: 0, failed: 0, pending: 0 };

  return (
    <section className="tw-card p-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-[#F2F5F7]">
            Sprint Progress &amp; Delivery Metrics
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#8796A0]">
            <CalendarClock className="h-3.5 w-3.5 text-[#EE703F]" />
            <span>{progress.timelineNote}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {sprint?.executionStatus === 'completed' ? (
            <span className="rounded-full border border-[#67B8E3]/35 bg-[#67B8E3]/14 px-3 py-1 font-semibold text-[#8BCBF0]">
              Completed Sprint Snapshot (Read-Only)
            </span>
          ) : (
            <span className="tw-tabular rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 font-medium text-[#B7C3CA]">
              Remaining Tasks: <strong className="text-[#F2F5F7]">{progress.remainingTasks}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>Tasks Completed</span>
            <ListChecks className="h-3.5 w-3.5 text-[#5ECBB0]" />
          </div>
          <p className="tw-tabular mt-1 text-xl font-bold text-[#F2F5F7]">
            {progress.completedTasks}{' '}
            <span className="text-xs font-medium text-[#66757F]">/ {progress.totalTasks}</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#5ECBB0]"
              style={{ width: `${progress.taskCompletionPercent || 0}%` }}
            />
          </div>
          <p className="tw-tabular mt-1 text-[11px] font-semibold text-[#77D9C1]">
            {progress.taskCompletionPercent || 0}% tasks done
          </p>
        </div>

        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>Story Points</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[#EE703F]" />
          </div>
          <p className="tw-tabular mt-1 text-xl font-bold text-[#F7966F]">
            {progress.completedStoryPoints}{' '}
            <span className="text-xs font-medium text-[#66757F]">
              / {progress.totalStoryPoints} pts
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#EE703F]"
              style={{ width: `${progress.storyPointsCompletionPercent || 0}%` }}
            />
          </div>
          <p className="tw-tabular mt-1 text-[11px] font-semibold text-[#F7966F]">
            {progress.completedStoriesCount}/{progress.totalStoriesCount} stories verified
          </p>
        </div>

        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>Hours Logged</span>
            <Clock className="h-3.5 w-3.5 text-[#67B8E3]" />
          </div>
          <p className="tw-tabular mt-1 text-xl font-bold text-[#F2F5F7]">
            {progress.totalActualHours}h{' '}
            <span className="text-xs font-medium text-[#66757F]">
              / {progress.totalEstimatedHours}h
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#67B8E3]"
              style={{ width: `${Math.min(100, progress.hoursProgressPercent || 0)}%` }}
            />
          </div>
          <p className="tw-tabular mt-1 text-[11px] font-medium text-[#8796A0]">
            {progress.hoursProgressPercent || 0}% of estimate
          </p>
        </div>

        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>AC Verification</span>
            <FileCheck2 className="h-3.5 w-3.5 text-[#9CA8FF]" />
          </div>
          <p className="tw-tabular mt-1 text-xl font-bold text-[#B8C2FF]">
            {ac.passed}{' '}
            <span className="text-xs font-medium text-[#66757F]">/ {ac.total}</span>
          </p>
          <p className="tw-tabular mt-2 text-[11px] text-[#8796A0]">
            Failed: <strong className="text-[#F38074]">{ac.failed}</strong> · Pending:{' '}
            <strong className="text-[#F2F5F7]">{ac.pending}</strong>
          </p>
        </div>

        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>Blocked Tasks</span>
            <AlertOctagon className="h-3.5 w-3.5 text-[#E55B4D]" />
          </div>
          <p
            className={`tw-tabular mt-1 text-xl font-bold ${
              progress.blockedTasksCount > 0 ? 'text-[#F38074]' : 'text-[#F2F5F7]'
            }`}
          >
            {progress.blockedTasksCount}
          </p>
          <p className="tw-tabular mt-2 text-[11px] text-[#8796A0]">
            Open Blockers: <strong className="text-[#F2F5F7]">{progress.unresolvedBlockersCount}</strong>
          </p>
        </div>

        <div className="tw-card-inset p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#8796A0]">
            <span>Overdue Tasks</span>
            <CalendarClock className="h-3.5 w-3.5 text-[#E8B84B]" />
          </div>
          <p
            className={`tw-tabular mt-1 text-xl font-bold ${
              progress.overdueTasksCount > 0 ? 'text-[#F2CA6B]' : 'text-[#F2F5F7]'
            }`}
          >
            {progress.overdueTasksCount}
          </p>
          <p className="tw-tabular mt-2 text-[11px] text-[#8796A0]">
            Review/QA: <strong className="text-[#F2F5F7]">{(progress.columnCounts?.in_review || 0) + (progress.columnCounts?.testing || 0)}</strong>
          </p>
        </div>
      </div>
    </section>
  );
}
