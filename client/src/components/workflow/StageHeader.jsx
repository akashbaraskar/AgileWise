import { AlertTriangle } from 'lucide-react';
import { getStageMeta } from '../../config/workflowStages';
import StageStatusIndicator from './StageStatusIndicator';
import StageProgressIndicator from './StageProgressIndicator';

export default function StageHeader({
  stageKey,
  title,
  description,
  progress,
  actions,
  showProgressBar = true,
}) {
  const meta = getStageMeta(stageKey);
  const progressStage = (progress?.stages || []).find(
    (s) => s.key === (meta?.key || stageKey)
  );

  const displayTitle = title || meta?.title || 'Workflow Stage';
  const displayDescription = description || meta?.description || '';

  return (
    <div className="space-y-4">
      <div className="tw-card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              {meta ? (
                <span className="tw-tabular rounded-full border border-white/12 bg-white/[0.05] px-3 py-0.5 text-[12px] font-semibold text-[#B7C3CA]">
                  Stage {meta.order} of 14 · {meta.group}
                </span>
              ) : null}
              {progressStage ? (
                <StageStatusIndicator
                  status={progressStage.status}
                  label={progressStage.statusLabel}
                  unlocked={progressStage.unlocked}
                  needsReviewCount={progressStage.needsReviewCount || 0}
                />
              ) : null}
            </div>
            <h1 className="text-[26px] font-bold leading-tight text-[#F2F5F7] sm:text-[30px]">
              {displayTitle}
            </h1>
            {displayDescription ? (
              <p className="max-w-3xl text-[14.5px] leading-relaxed text-[#8796A0]">
                {displayDescription}
              </p>
            ) : null}
          </div>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">{actions}</div>
          ) : null}
        </div>

        {progressStage && !progressStage.unlocked && progressStage.lockReason ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-4 py-3 text-sm text-[#F5D687]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B84B]" />
            <span>{progressStage.lockReason}</span>
          </div>
        ) : null}

        {progressStage?.needsReviewCount > 0 ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/10 px-4 py-3 text-sm text-[#F5D687]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E8B84B]" />
            <span>
              <strong>{progressStage.needsReviewCount}</strong> item(s) in this stage are flagged
              for review due to an upstream vision, requirement, or backlog update. Approved items
              remain preserved until you review them.
            </span>
          </div>
        ) : null}
      </div>

      {showProgressBar && progress ? (
        <StageProgressIndicator currentStage={meta?.key || stageKey} progress={progress} />
      ) : null}
    </div>
  );
}
