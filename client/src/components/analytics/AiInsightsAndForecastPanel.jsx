import { Bot, Check, Sparkles, X } from 'lucide-react';
import { PROJECT_HEALTH_LABELS, SPRINT_HEALTH_CLASSES } from '../../utils/constants';

export default function AiInsightsAndForecastPanel({
  analysis,
  analysisHistory = [],
  canAnalyze,
  canApproveRecs,
  busyAction,
  onAnalyzeProject,
  onDecideRecommendation,
}) {
  return (
    <div className="space-y-5">
      <section className="tw-card p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
              <Bot className="h-5 w-5 text-[#EE703F]" />
              AI Project Analysis &amp; Intelligent Delivery Forecast
            </h3>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Gemini analyzes real backlog, velocity, workload, coverage, blockers, and schedule variance. All recommendations remain advisory until approved.
            </p>
          </div>

          {canAnalyze ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onAnalyzeProject}
              className="tw-btn-primary inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {busyAction === 'analyze-project' ? 'Analyzing Project...' : 'Analyze Project with AI'}
            </button>
          ) : null}
        </div>

        {analysis ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-[#EE703F]/30 bg-[#231B18]/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                    SPRINT_HEALTH_CLASSES[analysis.overallHealth] || ''
                  }`}
                >
                  AI Health Assessment:{' '}
                  {PROJECT_HEALTH_LABELS[analysis.overallHealth] || analysis.overallHealth}
                </span>
                <span className="tw-tabular text-[11px] text-[#8796A0]">
                  Generated {new Date(analysis.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-[#F2F5F7]">
                {analysis.executiveSummary}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#B7C3CA]">
                {analysis.healthExplanation}
              </p>
            </div>

            {analysis.forecastAnalysis ? (
              <div className="tw-card-inset p-4 text-xs">
                <h4 className="font-bold text-[#F2F5F7]">AI Delivery Forecast Explanation</h4>
                <p className="mt-1.5 leading-relaxed text-[#B7C3CA]">
                  {analysis.forecastAnalysis.narrative}
                </p>
                <p className="mt-1.5 font-medium text-[#F2CA6B]">
                  Uncertainty Note: {analysis.forecastAnalysis.uncertaintyNote}
                </p>
              </div>
            ) : null}

            <div className="grid gap-3 md:grid-cols-3">
              {[
                { title: 'Major Delivery Risks', items: analysis.majorDeliveryRisks },
                { title: 'Technical Bottlenecks', items: analysis.technicalBottlenecks },
                { title: 'Workload & Schedule Concerns', items: [...(analysis.teamWorkloadConcerns || []), ...(analysis.scheduleConcerns || [])] },
                { title: 'Scope & Quality Concerns', items: [...(analysis.scopeManagementConcerns || []), ...(analysis.qualityConcerns || [])] },
                { title: 'Missing Requirement Coverage', items: analysis.missingRequirementCoverage },
                { title: 'Suggested Upcoming Priorities', items: analysis.suggestedUpcomingPriorities },
              ].map((block) => (
                <div key={block.title} className="tw-card-inset p-3.5 text-xs">
                  <h4 className="font-bold text-[#F2F5F7]">{block.title}</h4>
                  {(block.items || []).length === 0 ? (
                    <p className="mt-1.5 text-[11px] text-[#66757F]">None flagged.</p>
                  ) : (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-[#B7C3CA]">
                      {block.items.map((txt, idx) => (
                        <li key={idx}>{txt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
                Advisory Corrective Recommendations ({(analysis.recommendations || []).length})
              </h4>
              {(analysis.recommendations || []).map((rec) => (
                <div key={rec._id} className="tw-card-inset p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#F2F5F7]">{rec.title}</span>
                      <span className="rounded border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7C3CA]">
                        {rec.severity}
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        rec.status === 'approved'
                          ? 'border-[#5ECBB0]/35 bg-[#5ECBB0]/15 text-[#77D9C1]'
                          : rec.status === 'dismissed'
                            ? 'border-white/15 bg-white/5 text-[#8796A0]'
                            : 'border-[#EE703F]/35 bg-[#EE703F]/15 text-[#F7966F]'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#B7C3CA]">{rec.description}</p>
                  <p className="mt-1 font-medium text-[#77D9C1]">
                    Suggested Action: {rec.suggestedAction}
                  </p>
                  {(rec.supportingMetrics || []).length > 0 ? (
                    <p className="mt-1 text-[11px] text-[#8796A0]">
                      Supporting Metrics: {rec.supportingMetrics.join(' · ')}
                    </p>
                  ) : null}
                  {rec.status === 'advisory' && canApproveRecs ? (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => onDecideRecommendation(analysis._id, rec._id, 'approved')}
                        className="tw-btn-mint inline-flex items-center gap-1 px-3 py-1 text-[11px]"
                      >
                        <Check className="h-3 w-3" />
                        Approve Recommendation
                      </button>
                      <button
                        type="button"
                        onClick={() => onDecideRecommendation(analysis._id, rec._id, 'dismissed')}
                        className="tw-btn-secondary inline-flex items-center gap-1 px-3 py-1 text-[11px]"
                      >
                        <X className="h-3 w-3" />
                        Dismiss
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-white/12 bg-[#11171B] p-6 text-center text-xs text-[#8796A0]">
            Click <strong className="text-[#F2F5F7]">Analyze Project with AI</strong> to generate an executive summary, bottleneck diagnosis, and forecast explanation.
          </p>
        )}
      </section>

      {analysisHistory.length > 1 ? (
        <section className="tw-card p-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
            Past AI Project Analyses ({analysisHistory.length})
          </h4>
          <div className="mt-2 space-y-2">
            {analysisHistory.slice(1).map((item) => (
              <div key={item._id} className="tw-card-inset flex items-center justify-between px-3.5 py-2 text-xs">
                <span className="truncate font-medium text-[#F2F5F7]">{item.executiveSummary}</span>
                <span className="tw-tabular ml-3 shrink-0 font-mono text-[11px] text-[#8796A0]">
                  {new Date(item.createdAt).toLocaleDateString()} · {item.overallHealth}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
