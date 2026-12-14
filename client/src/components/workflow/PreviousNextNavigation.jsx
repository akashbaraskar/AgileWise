import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAdjacentStages, getStageRoute } from '../../config/workflowStages';

export default function PreviousNextNavigation({
  projectId,
  currentStage,
  nextLabel,
  nextStageOverride,
  onBeforeNext,
  disableNext = false,
}) {
  const navigate = useNavigate();
  const { prev, current, next } = getAdjacentStages(currentStage);

  const effectiveNext = nextStageOverride
    ? { key: nextStageOverride, title: nextLabel || 'Next Stage' }
    : next;

  const handleNext = async () => {
    if (onBeforeNext) {
      const ok = await onBeforeNext();
      if (ok === false) return;
    }
    if (effectiveNext) {
      navigate(getStageRoute(projectId, effectiveNext.key));
    }
  };

  if (!current) return null;

  return (
    <nav
      aria-label="Workflow Stage Navigation"
      className="tw-card mt-6 flex flex-col items-stretch justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-center">
        {prev ? (
          <button
            type="button"
            onClick={() => navigate(getStageRoute(projectId, prev.key))}
            className="tw-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>
              Stage {prev.order}: {prev.shortTitle}
            </span>
          </button>
        ) : (
          <span className="text-[13px] font-medium text-[#8796A0]">
            Start of 14-Stage Agile Lifecycle
          </span>
        )}
      </div>

      <div className="tw-tabular text-center text-[13px] font-semibold text-[#B7C3CA]">
        Stage {current.order} of 14 · {current.title}
      </div>

      <div className="flex items-center justify-end">
        {effectiveNext ? (
          <button
            type="button"
            disabled={disableNext}
            onClick={handleNext}
            className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>
              {nextLabel ||
                (next
                  ? `Next · Stage ${next.order}: ${next.shortTitle}`
                  : 'Continue')}
            </span>
            {nextStageOverride === 'sprint-planning' ? (
              <RotateCcw className="h-4 w-4 shrink-0" />
            ) : (
              <ArrowRight className="h-4 w-4 shrink-0" />
            )}
          </button>
        ) : null}
      </div>
    </nav>
  );
}
