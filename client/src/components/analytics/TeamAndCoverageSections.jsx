import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, GitMerge, Lock, Users } from 'lucide-react';
import ChartCard from './ChartCard';
import RoleBadge from '../RoleBadge';

const DARK_TOOLTIP = {
  backgroundColor: '#13191D',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: 12,
  color: '#F2F5F7',
  fontSize: 12,
};

export function TeamAnalyticsSection({ teamWorkload }) {
  if (!teamWorkload) return null;

  const {
    privacyRedactedForStakeholder = false,
    members = [],
    recommendedRoles = [],
    roleEffortDistribution = [],
    unassignedTasksCount = 0,
    overloadedMembersCount = 0,
    underutilizedMembersCount = 0,
  } = teamWorkload;

  return (
    <div className="space-y-5">
      {privacyRedactedForStakeholder ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 p-4 text-xs text-[#F5D687]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B84B]" />
          <div>
            <p className="font-bold">Team Privacy Notice</p>
            <p className="mt-0.5">
              Individual member emails and per-developer capacity details are hidden for Stakeholder accounts. Role-level effort summaries remain visible below.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="tw-card flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#B7C3CA]">
              <Users className="h-4 w-4 text-[#EE703F]" />
              <span>
                Registered Project Members: <strong className="tw-tabular text-[#F2F5F7]">{members.length}</strong> · Unassigned Tasks:{' '}
                <strong className="tw-tabular text-[#F2F5F7]">{unassignedTasksCount}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="tw-tabular rounded-full border border-[#E55B4D]/35 bg-[#E55B4D]/14 px-2.5 py-0.5 font-semibold text-[#F38074]">
                Overloaded: {overloadedMembersCount}
              </span>
              <span className="tw-tabular rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/14 px-2.5 py-0.5 font-semibold text-[#F2CA6B]">
                Underutilized: {underutilizedMembersCount}
              </span>
            </div>
          </div>

          <ChartCard
            title="Team Effort & Capacity Distribution"
            subtitle="Supports workload balancing across actual registered members (never used as individual productivity rankings)"
            isEmpty={members.length === 0}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={members} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
                <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#B7C3CA' }} />
                <Bar dataKey="estimatedHours" name="Assigned Est. Hours" fill="#EE703F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actualHours" name="Logged Actual Hours" fill="#77D9C1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="availableCapacityHours" name="Available Capacity (h)" fill="#66757F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="tw-card overflow-x-auto">
            <table className="min-w-full divide-y divide-white/[0.08] text-xs">
              <thead className="bg-[#11171B] text-left font-semibold text-[#8796A0]">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Tasks (Done/Pend/Blk)</th>
                  <th className="px-3 py-3">Est / Actual</th>
                  <th className="px-3 py-3">Capacity / Rem</th>
                  <th className="px-3 py-3">Utilization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {members.map((m) => (
                  <tr key={m.userId} className="transition hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-[#F2F5F7]">{m.name}</td>
                    <td className="px-3 py-3">
                      <RoleBadge role={m.role} />
                    </td>
                    <td className="tw-tabular px-3 py-3 text-[#B7C3CA]">
                      {m.assignedTasks} ({m.completedTasks}/{m.pendingTasks}/{m.blockedTasks})
                    </td>
                    <td className="tw-tabular px-3 py-3 font-mono text-[#B7C3CA]">
                      {m.estimatedHours}h / {m.actualHours}h
                    </td>
                    <td className="tw-tabular px-3 py-3 font-mono text-[#B7C3CA]">
                      {m.availableCapacityHours}h / {m.remainingCapacityHours}h
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`tw-tabular rounded-full border px-2 py-0.5 font-semibold ${
                          m.workloadStatus === 'overloaded'
                            ? 'border-[#E55B4D]/35 bg-[#E55B4D]/15 text-[#F38074]'
                            : m.workloadStatus === 'underutilized'
                              ? 'border-[#E8B84B]/35 bg-[#E8B84B]/15 text-[#F2CA6B]'
                              : m.workloadStatus === 'balanced'
                                ? 'border-[#5ECBB0]/35 bg-[#5ECBB0]/15 text-[#77D9C1]'
                                : 'border-white/15 bg-white/5 text-[#8796A0]'
                        }`}
                      >
                        {m.utilizationPercent !== null ? `${m.utilizationPercent}% (${m.workloadStatus})` : 'Unconfigured'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {/* AI Recommended Roles vs Role Effort */}
      <section className="tw-card p-5">
        <h3 className="text-sm font-bold text-[#F2F5F7]">
          AI-Recommended Team Roles vs Recorded Task Effort
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-[#8796A0]">Recommended Roles (Project Plan)</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recommendedRoles.length === 0 ? (
                <span className="text-xs text-[#66757F]">No role recommendations generated yet.</span>
              ) : (
                recommendedRoles.map((r, i) => (
                  <span key={i} className="tw-tabular rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-1 text-xs text-[#B7C3CA]">
                    {r.roleName} (x{r.count})
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#8796A0]">Planned Role Task Load</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roleEffortDistribution.length === 0 ? (
                <span className="text-xs text-[#66757F]">No tasks generated yet.</span>
              ) : (
                roleEffortDistribution.map((r) => (
                  <span key={r.roleName} className="tw-tabular rounded-lg border border-[#EE703F]/30 bg-[#EE703F]/12 px-2.5 py-1 text-xs text-[#F7966F]">
                    {r.roleName}: {r.totalTasks} tasks ({r.actualHours}/{r.estimatedHours}h)
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function RequirementCoverageSection({ coverage }) {
  if (!coverage) return null;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="tw-card p-5">
          <p className="text-xs font-semibold text-[#8796A0]">Planning Coverage (Reqs &rarr; Stories)</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#F7966F]">{coverage.planningCoveragePercent}%</p>
          <p className="tw-tabular mt-1 text-xs text-[#8796A0]">
            {coverage.coveredByStories}/{coverage.totalRequirements} reqs in stories · {coverage.coveredByEpics} in epics
          </p>
        </div>
        <div className="tw-card p-5">
          <p className="text-xs font-semibold text-[#8796A0]">Implementation Coverage (Tasks Done)</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#77D9C1]">{coverage.implementationCoveragePercent}%</p>
          <p className="tw-tabular mt-1 text-xs text-[#8796A0]">
            {coverage.reqsWithCompletedImpl}/{coverage.totalRequirements} requirements implemented
          </p>
        </div>
        <div className="tw-card p-5">
          <p className="text-xs font-semibold text-[#8796A0]">Verification Coverage (Passed ACs)</p>
          <p className="tw-tabular mt-1 text-2xl font-bold text-[#8BCBF0]">{coverage.verificationCoveragePercent}%</p>
          <p className="tw-tabular mt-1 text-xs text-[#8796A0]">
            {coverage.reqsWithPassedAc}/{coverage.totalRequirements} requirements QA-verified
          </p>
        </div>
      </div>

      <section className="tw-card p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
          <GitMerge className="h-4 w-4 text-[#EE703F]" />
          Traceability Pipeline Funnel
        </h3>
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-4">
          <div className="tw-card-inset p-3">
            <span className="text-[#8796A0]">Stories w/ AC</span>
            <p className="tw-tabular mt-1 text-lg font-bold text-[#F2F5F7]">
              {coverage.storiesWithAc} / {coverage.totalStories}
            </p>
          </div>
          <div className="tw-card-inset p-3">
            <span className="text-[#8796A0]">Stories in Backlog</span>
            <p className="tw-tabular mt-1 text-lg font-bold text-[#F2F5F7]">
              {coverage.storiesInBacklog} / {coverage.totalStories}
            </p>
          </div>
          <div className="tw-card-inset p-3">
            <span className="text-[#8796A0]">Stories in Sprints</span>
            <p className="tw-tabular mt-1 text-lg font-bold text-[#F2F5F7]">
              {coverage.storiesInSprints} / {coverage.totalStories}
            </p>
          </div>
          <div className="tw-card-inset p-3">
            <span className="text-[#8796A0]">Gaps / Needs Review</span>
            <p className="tw-tabular mt-1 text-lg font-bold text-[#F2CA6B]">
              {coverage.uncoveredRequirementsCount + coverage.orphanedArtifactsCount} / {coverage.needsReviewCount}
            </p>
          </div>
        </div>

        {(coverage.missingLinks || []).length === 0 && (coverage.needsReviewArtifacts || []).length === 0 ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#5ECBB0]/35 bg-[#5ECBB0]/12 p-3 text-xs text-[#9AE8D5]">
            <CheckCircle2 className="h-4 w-4 text-[#5ECBB0]" />
            <span>Complete traceability verified — zero uncovered requirements or broken story links!</span>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
              Traceability Gaps &amp; Artifacts Needing Review
            </p>
            {coverage.missingLinks.map((gap, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-2.5 text-xs text-[#F5D687]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E8B84B]" />
                <div>
                  <span className="font-mono font-bold text-[#F2F5F7]">{gap.code}:</span> {gap.title} —{' '}
                  <span>{gap.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
