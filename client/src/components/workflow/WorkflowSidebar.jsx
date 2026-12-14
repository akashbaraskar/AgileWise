import { NavLink } from 'react-router-dom';
import {
  Lock,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  WORKFLOW_STAGES,
  getStageRoute,
  getStatusStyle,
  normalizeStageKey,
} from '../../config/workflowStages';

export default function WorkflowSidebar({
  projectId,
  progress,
  onCloseMobile,
}) {
  const stageMap = new Map(
    (progress?.stages || []).map((s) => [normalizeStageKey(s.key), s])
  );

  const linkClass = ({ isActive }) =>
    `group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] transition ${
      isActive
        ? 'border border-[#EE703F]/30 bg-[#EE703F]/14 text-[#F7966F] font-semibold'
        : 'border border-transparent text-[#B7C3CA] font-medium hover:bg-white/[0.05] hover:text-[#F2F5F7]'
    }`;

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between px-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#66757F]">
          Lifecycle Stages
        </span>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-[#8796A0] hover:bg-white/[0.06] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <nav className="space-y-0.5" aria-label="Agile Lifecycle Stages">
        {WORKFLOW_STAGES.map((stage) => {
          const statusItem = stageMap.get(stage.key);
          const status = statusItem?.status || 'not_started';
          const style = getStatusStyle(status);
          const unlocked = statusItem ? statusItem.unlocked !== false : true;
          const alerts = statusItem?.needsReviewCount || 0;
          const isDone = ['completed', 'approved', 'ready'].includes(status);

          return (
            <NavLink
              key={stage.key}
              to={getStageRoute(projectId, stage.key)}
              onClick={onCloseMobile}
              title={statusItem?.lockReason || `${stage.order}. ${stage.title}`}
              className={linkClass}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="tw-tabular w-5 shrink-0 text-right font-mono text-[11px] font-semibold text-[#66757F] group-hover:text-[#8796A0]">
                  {stage.order}.
                </span>
                <span className="truncate">{stage.title}</span>
              </div>

              <div className="flex shrink-0 items-center">
                {alerts > 0 ? (
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-[#E8B84B]"
                    title={`${alerts} item(s) need review`}
                  />
                ) : !unlocked ? (
                  <Lock className="h-3.5 w-3.5 text-[#66757F]" />
                ) : isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#5ECBB0]" />
                ) : (
                  <span className={`h-2 w-2 rounded-full ${style.dotClass}`} />
                )}
              </div>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
