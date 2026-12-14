import { AlertTriangle, Users } from 'lucide-react';
import RoleBadge from '../RoleBadge';

export default function TeamWorkloadSection({ workload }) {
  if (!workload) return null;

  const {
    members = [],
    byRecommendedRole = [],
    unassignedTasksCount = 0,
    unassignedHours = 0,
  } = workload;

  return (
    <section className="tw-card p-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Users className="h-4 w-4 text-[#EE703F]" />
            Team Workload &amp; Capacity Tracking
          </h2>
          <p className="mt-0.5 text-xs text-[#8796A0]">
            Real sprint assignments across registered project members (planned role allocations tracked separately).
          </p>
        </div>

        {unassignedTasksCount > 0 ? (
          <span className="tw-tabular inline-flex items-center gap-1.5 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/14 px-3 py-1 text-xs font-semibold text-[#F2CA6B]">
            <AlertTriangle className="h-3.5 w-3.5" />
            {unassignedTasksCount} Unassigned Task(s) ({unassignedHours}h)
          </span>
        ) : (
          <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-3 py-1 text-xs font-semibold text-[#77D9C1]">
            All Sprint Tasks Assigned
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => (
          <div key={m.userId} className="tw-card-inset p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#F2F5F7]">{m.name}</p>
                <p className="truncate text-[11px] text-[#8796A0]">{m.email}</p>
              </div>
              <RoleBadge role={m.role} />
            </div>

            <div className="tw-tabular mt-3 flex flex-wrap gap-2 text-[11px] text-[#B7C3CA]">
              <span>
                Tasks: <strong className="text-[#F2F5F7]">{m.completedTasks}/{m.totalTasks}</strong>
              </span>
              <span>
                Est: <strong className="text-[#F2F5F7]">{m.totalEstimatedHours}h</strong>
                {m.capacityHours > 0 ? ` / ${m.capacityHours}h` : ''}
              </span>
              <span>
                Logged: <strong className="text-[#F2F5F7]">{m.totalActualHours}h</strong>
              </span>
            </div>

            {m.capacityHours > 0 ? (
              <div className="mt-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full ${
                      m.workloadStatus === 'overloaded'
                        ? 'bg-[#E55B4D]'
                        : m.workloadStatus === 'balanced'
                          ? 'bg-[#5ECBB0]'
                          : 'bg-[#67B8E3]'
                    }`}
                    style={{ width: `${Math.min(100, m.utilizationPercent || 0)}%` }}
                  />
                </div>
                <p className="tw-tabular mt-1 flex items-center justify-between text-[10px] font-semibold">
                  <span
                    className={
                      m.workloadStatus === 'overloaded'
                        ? 'text-[#F38074]'
                        : m.workloadStatus === 'balanced'
                          ? 'text-[#77D9C1]'
                          : 'text-[#8BCBF0]'
                    }
                  >
                    {m.utilizationPercent}% capacity ({m.workloadStatus})
                  </span>
                  {m.blockedTasks > 0 ? (
                    <span className="text-[#F38074]">{m.blockedTasks} blocked</span>
                  ) : null}
                </p>
              </div>
            ) : (
              <p className="tw-tabular mt-2 text-[10px] text-[#8796A0]">
                Remaining active: {m.activeTasks} task(s) ({m.activeHours}h)
              </p>
            )}
          </div>
        ))}
      </div>

      {byRecommendedRole.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#66757F]">
            By Recommended Role:
          </span>
          {byRecommendedRole.map((r) => (
            <span
              key={r.roleName}
              className="tw-tabular rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-1 text-[11px] text-[#B7C3CA]"
            >
              <strong className="text-[#F2F5F7]">{r.roleName}:</strong> {r.completedTasksCount}/{r.tasksCount} tasks (
              {r.actualHours}/{r.estimatedHours}h)
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
