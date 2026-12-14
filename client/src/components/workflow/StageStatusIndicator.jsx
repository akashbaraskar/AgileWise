import { CheckCircle2, Clock, AlertTriangle, PlayCircle, Circle, Lock } from 'lucide-react';
import { getStatusStyle } from '../../config/workflowStages';

const ICONS = {
  completed: CheckCircle2,
  approved: CheckCircle2,
  ready: CheckCircle2,
  in_progress: PlayCircle,
  generated: PlayCircle,
  pending_review: Clock,
  changes_requested: AlertTriangle,
  blocked: AlertTriangle,
  failed: AlertTriangle,
  not_started: Circle,
};

export default function StageStatusIndicator({
  status = 'not_started',
  label,
  unlocked = true,
  needsReviewCount = 0,
  size = 'md',
}) {
  const meta = getStatusStyle(status);
  const Icon = !unlocked ? Lock : ICONS[status] || Circle;
  const displayLabel = !unlocked ? 'Locked' : label || meta.label;
  const badgeClass = !unlocked
    ? 'bg-white/5 text-[#8796A0] border-white/15'
    : meta.badgeClass;

  const sizeClass =
    size === 'sm' ? 'px-2.5 py-0.5 text-[12px]' : 'px-3 py-1 text-[12px]';

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${sizeClass} ${badgeClass}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span>{displayLabel}</span>
      </span>
      {needsReviewCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/14 px-2.5 py-0.5 text-[12px] font-semibold text-[#F2CA6B]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {needsReviewCount} Need Review
        </span>
      ) : null}
    </div>
  );
}
