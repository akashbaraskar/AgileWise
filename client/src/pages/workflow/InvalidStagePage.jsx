import { AlertTriangle, Compass } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

export default function InvalidStagePage() {
  const { projectId } = useParams();

  return (
    <div className="tw-card mx-auto max-w-2xl border-[#E8B84B]/30 p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E8B84B]/35 bg-[#E8B84B]/14 text-[#F2CA6B]">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-[#F2F5F7]">Workflow Stage Not Found</h1>
      <p className="mt-2 text-sm text-[#8796A0]">
        The requested lifecycle stage does not exist in AgileWise&apos;s 14-stage workflow.
        Continue from Stage 1 (Product Vision) or jump to Sprint Planning.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to={`/projects/${projectId}/workflow/vision`}
          className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Compass className="h-4 w-4" />
          Go to Stage 1: Product Vision
        </Link>
        <Link
          to={`/projects/${projectId}/workflow/sprint-planning`}
          className="tw-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          Stage 8: Sprint Planning
        </Link>
      </div>
    </div>
  );
}
