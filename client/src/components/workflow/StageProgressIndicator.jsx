import { Layers } from 'lucide-react';
import { WORKFLOW_STAGES, normalizeStageKey } from '../../config/workflowStages';

export default function StageProgressIndicator({ currentStage, progress }) {
  const normalized = normalizeStageKey(currentStage);
  const currentMeta =
    WORKFLOW_STAGES.find((s) => s.key === normalized) || WORKFLOW_STAGES[0];

  const stageItems = progress?.stages || [];
  const completedCount = stageItems.filter((s) =>
    ['completed', 'approved', 'ready'].includes(s.status)
  ).length;
  const totalStages = stageItems.length || WORKFLOW_STAGES.length;
  const percent = totalStages > 0 ? Math.round((completedCount / totalStages) * 100) : 0;

  return (
    <div className="tw-card flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tw-tabular inline-flex items-center gap-1.5 rounded-full border border-[#EE703F]/35 bg-[#EE703F]/14 px-3 py-1 text-[12px] font-semibold text-[#F7966F]">
          <Layers className="h-3.5 w-3.5" />
          Stage {currentMeta.order} of {totalStages}
        </span>
        <span className="tw-tabular text-sm font-medium text-[#B7C3CA]">
          {completedCount} of {totalStages} lifecycle stages completed
        </span>
        {progress?.currentSprint ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2.5 py-0.5 text-[12px] font-semibold text-[#77D9C1]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5ECBB0]" />
            {progress.currentSprint.name} ({progress.currentSprint.executionStatus})
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-3 sm:min-w-56">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#5ECBB0] to-[#EE703F] transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="tw-tabular w-10 text-right text-[13px] font-semibold text-[#F2F5F7]">
          {percent}%
        </span>
      </div>
    </div>
  );
}
