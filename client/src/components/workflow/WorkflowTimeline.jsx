import { Link } from 'react-router-dom';
import { Lock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  WORKFLOW_STAGES,
  getStageRoute,
  getStatusStyle,
  normalizeStageKey,
} from '../../config/workflowStages';

export default function WorkflowTimeline({
  projectId,
  currentStage,
  progress,
  onSelectStage,
}) {
  const normalizedCurrent = normalizeStageKey(currentStage);
  const progressByKey = new Map(
    (progress?.stages || []).map((item) => [normalizeStageKey(item.key), item])
  );

  const items = WORKFLOW_STAGES.map((meta) => {
    const serverItem = progressByKey.get(meta.key);
    return {
      ...meta,
      title: serverItem?.title || meta.title,
      status: serverItem?.status || 'not_started',
      statusLabel: serverItem?.statusLabel || getStatusStyle(serverItem?.status).label,
      unlocked: serverItem ? serverItem.unlocked !== false : true,
      lockReason: serverItem?.lockReason || null,
      needsReviewCount: serverItem?.needsReviewCount || 0,
    };
  });

  return (
    <div className="tw-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-semibold text-[#F2F5F7]">
            14-Stage Agile Lifecycle Pipeline
          </h2>
          <p className="text-[13px] text-[#8796A0]">
            Navigate across discovery, backlog engineering, sprint delivery, QA, and iteration planning.
          </p>
        </div>
        {progress?.currentSprint ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-3 py-1 text-[12px] font-semibold text-[#77D9C1]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5ECBB0]" />
            Active Focus: {progress.currentSprint.name}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((stage) => {
          const isCurrent = stage.key === normalizedCurrent;
          const style = getStatusStyle(stage.status);
          const to = getStageRoute(projectId, stage.key);
          const isDone = ['completed', 'approved', 'ready'].includes(stage.status);

          const content = (
            <div
              title={stage.lockReason || `${stage.order}. ${stage.title} — ${stage.statusLabel}`}
              className={`group flex h-full flex-col justify-between rounded-xl border p-2.5 transition ${
                isCurrent
                  ? 'border-[#EE703F]/60 bg-[#231B18] ring-1 ring-[#EE703F]/30'
                  : stage.unlocked
                    ? `${style.cardClass} hover:border-white/25`
                    : 'border-white/[0.06] bg-[#11161A]/80 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`tw-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                    isCurrent
                      ? 'border-[#EE703F] bg-[#EE703F] text-white'
                      : style.stepCircleClass
                  }`}
                >
                  {isDone && !isCurrent ? <CheckCircle2 className="h-3.5 w-3.5" /> : stage.order}
                </span>
                {!stage.unlocked ? (
                  <Lock className="h-3.5 w-3.5 text-[#66757F]" />
                ) : stage.needsReviewCount > 0 ? (
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full bg-[#E8B84B]/20 px-1.5 py-0.5 text-[11px] font-bold text-[#F2CA6B]"
                    title={`${stage.needsReviewCount} need review`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {stage.needsReviewCount}
                  </span>
                ) : (
                  <span className={`h-2 w-2 rounded-full ${style.dotClass}`} />
                )}
              </div>

              <div className="mt-2">
                <p className="text-[12.5px] font-semibold leading-snug text-[#F2F5F7]">
                  {stage.title}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#8796A0]">
                  {stage.statusLabel}
                </p>
              </div>
            </div>
          );

          if (onSelectStage) {
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => onSelectStage(stage)}
                className="text-left"
              >
                {content}
              </button>
            );
          }

          return (
            <Link key={stage.key} to={to} className="block">
              {content}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
