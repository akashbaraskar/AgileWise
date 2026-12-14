import { AlertTriangle, Bot, Check, RefreshCw, Sparkles, UserCheck, X } from 'lucide-react';
import { SPRINT_HEALTH_CLASSES, SPRINT_HEALTH_LABELS } from '../../utils/constants';

export default function SprintAiInsightsPanel({
  analysis,
  reallocationPlan,
  canAnalyze,
  canReallocate,
  isReadOnly,
  busyAction,
  onAnalyzeProgress,
  onGenerateReallocation,
  onDecideReallocation,
}) {
  return (
    <section className="tw-card p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Bot className="h-4 w-4 text-[#EE703F]" />
            AI Sprint Progress Insights &amp; Reallocation Advisor
          </h2>
          <p className="mt-0.5 text-xs text-[#8796A0]">
            Gemini evaluates real Kanban throughput, blockers, overdue items, and team capacity. Reallocations require your explicit approval.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canAnalyze ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onAnalyzeProgress}
              className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busyAction === 'analyze' ? 'Analyzing Sprint...' : 'Analyze Sprint Progress'}
            </button>
          ) : null}

          {canReallocate && !isReadOnly ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onGenerateReallocation}
              className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#77D9C1]" />
              {busyAction === 'reallocate' ? 'Evaluating Workload...' : 'Suggest Reallocations'}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="tw-card-inset p-4">
          {analysis ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                    SPRINT_HEALTH_CLASSES[analysis.overallHealth] || ''
                  }`}
                >
                  Health: {SPRINT_HEALTH_LABELS[analysis.overallHealth] || analysis.overallHealth}
                </span>
                <span className="tw-tabular font-mono text-xs font-bold text-[#F2F5F7]">
                  Score: {analysis.healthScore}/100
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#B7C3CA]">{analysis.summary}</p>

              {(analysis.atRiskTaskCodes || []).length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-[#F38074]">At-Risk Tasks:</span>
                  {analysis.atRiskTaskCodes.map((code) => (
                    <span
                      key={code}
                      className="rounded border border-[#E55B4D]/35 bg-[#E55B4D]/15 px-1.5 py-0.5 font-mono font-bold text-[#F38074]"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              ) : null}

              {(analysis.bottlenecks || []).length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8796A0]">
                    Detected Bottlenecks
                  </p>
                  {analysis.bottlenecks.map((b, idx) => (
                    <div key={idx} className="rounded-lg border border-[#E8B84B]/30 bg-[#171E23] p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 font-semibold text-[#F2F5F7]">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#E8B84B]" />
                          {b.title}
                        </span>
                        <span className="rounded bg-[#E8B84B]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#F2CA6B]">
                          {b.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#8796A0]">{b.description}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {(analysis.recommendations || []).length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8796A0]">
                    Corrective Actions
                  </p>
                  {analysis.recommendations.map((rec, idx) => (
                    <div key={idx} className="rounded-lg border border-white/[0.08] bg-[#171E23] p-2.5 text-xs">
                      <p className="font-semibold text-[#F2F5F7]">{rec.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#8796A0]">{rec.rationale}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[#8796A0]">
              No AI Sprint Progress Analysis generated yet. Click &ldquo;Analyze Sprint Progress&rdquo; to inspect bottlenecks and delivery health.
            </p>
          )}
        </div>

        <div className="tw-card-inset p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B7C3CA]">
            <UserCheck className="h-3.5 w-3.5 text-[#77D9C1]" />
            AI Task Reallocation Queue
          </p>

          {reallocationPlan ? (
            <div className="mt-2 space-y-2.5">
              <p className="text-xs text-[#B7C3CA]">{reallocationPlan.summary}</p>
              {(reallocationPlan.recommendations || []).length === 0 ? (
                <p className="rounded-lg border border-[#5ECBB0]/30 bg-[#5ECBB0]/12 p-2.5 text-xs text-[#77D9C1]">
                  Team workload is currently balanced — no task reallocations recommended.
                </p>
              ) : (
                reallocationPlan.recommendations.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-lg border border-white/[0.08] bg-[#171E23] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#F7966F]">
                        {item.taskCode}: {item.taskTitle}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          item.status === 'approved'
                            ? 'bg-[#5ECBB0]/15 text-[#77D9C1]'
                            : item.status === 'rejected'
                              ? 'bg-white/5 text-[#8796A0]'
                              : item.status === 'stale'
                                ? 'bg-[#E8B84B]/15 text-[#F2CA6B]'
                                : 'bg-[#EE703F]/15 text-[#F7966F]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-[#B7C3CA]">
                      {item.fromAssigneeName} &rarr; <strong className="text-[#F2F5F7]">{item.toAssigneeName}</strong>
                    </p>
                    <p className="mt-1 text-[11px] text-[#8796A0]">{item.reason}</p>
                    <p className="mt-0.5 text-[11px] text-[#77D9C1]">
                      Impact: {item.expectedImpact}
                    </p>

                    {item.status === 'pending' && canReallocate && !isReadOnly ? (
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onDecideReallocation(reallocationPlan._id, item._id, 'approved')
                          }
                          className="tw-btn-mint inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                        >
                          <Check className="h-3 w-3" />
                          Approve &amp; Reassign
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDecideReallocation(reallocationPlan._id, item._id, 'rejected')
                          }
                          className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                        >
                          <X className="h-3 w-3" />
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#8796A0]">
              Click &ldquo;Suggest Reallocations&rdquo; to evaluate overloaded members or unassigned work. No assignment changes until approved.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
