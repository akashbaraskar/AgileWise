import { Bot, CheckCircle2, Info, XCircle } from 'lucide-react';
import {
  BACKLOG_ANALYSIS_CATEGORY_LABELS,
  RISK_SEVERITY_CLASSES,
} from '../../utils/constants';

export default function BacklogAnalysisPanel({
  analysis,
  canUpdate = false,
  onUpdateStatus,
}) {
  if (!analysis || !analysis.analyzedAt) return null;

  const recs = analysis.recommendations || [];

  return (
    <section className="tw-card border-[#EE703F]/30 p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <Bot className="h-5 w-5 text-[#EE703F]" />
              AI Backlog Analysis Report
            </h2>
            <span className="tw-tabular rounded-full border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-0.5 text-xs font-semibold text-[#F7966F]">
              Health Score: {analysis.overallHealthScore ?? '—'}/100
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8796A0]">{analysis.summary}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F2CA6B]">
          <Info className="h-3.5 w-3.5" />
          Advisory until approved by authorized user
        </span>
      </div>

      {recs.length === 0 ? (
        <p className="mt-4 text-xs text-[#77D9C1]">
          No critical backlog issues detected in the latest AI review.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {recs.map((rec) => {
            const sevCls =
              RISK_SEVERITY_CLASSES[rec.severity] || RISK_SEVERITY_CLASSES.medium;
            return (
              <div
                key={rec._id}
                className={`rounded-xl border p-4 ${
                  rec.status === 'dismissed'
                    ? 'border-white/[0.06] bg-[#11171B]/60 opacity-60'
                    : rec.status === 'acknowledged'
                      ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/10'
                      : 'border-white/[0.08] bg-[#11171B]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${sevCls}`}>
                      {rec.severity}
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-[#B7C3CA]">
                      {BACKLOG_ANALYSIS_CATEGORY_LABELS[rec.category] || rec.category}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase text-[#8796A0]">
                    {rec.status}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-semibold text-[#F2F5F7]">{rec.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B7C3CA]">{rec.description}</p>

                {(rec.affectedCodes || []).length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {rec.affectedCodes.map((code, i) => (
                      <span
                        key={i}
                        className="rounded border border-[#EE703F]/30 bg-[#EE703F]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F7966F]"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                ) : null}

                <p className="mt-2 rounded-lg border border-white/[0.07] bg-[#171E23] p-2 text-xs text-[#B7C3CA]">
                  <strong className="text-[#F2F5F7]">Recommended Action:</strong> {rec.suggestedAction}
                </p>

                {canUpdate && rec._id ? (
                  <div className="mt-3 flex items-center justify-end gap-2">
                    {rec.status !== 'acknowledged' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(rec._id, 'acknowledged')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2.5 py-1 text-[11px] font-semibold text-[#77D9C1] hover:bg-[#5ECBB0]/22"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Acknowledge
                      </button>
                    ) : null}
                    {rec.status !== 'dismissed' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(rec._id, 'dismissed')}
                        className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                      >
                        <XCircle className="h-3 w-3" />
                        Dismiss
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
