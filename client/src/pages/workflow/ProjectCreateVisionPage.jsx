import { useState } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import Spinner from '../../components/Spinner';
import { useProject } from '../../hooks/useProject';
import * as projectService from '../../services/projectService';

export default function ProjectCreateVisionPage() {
  const navigate = useNavigate();
  const { refreshProjects, selectProject } = useProject();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const result = await projectService.createProjectWithAiPlan({
        name: name.trim(),
        description: description.trim(),
      });
      await refreshProjects();
      selectProject(result.project._id);
      navigate(`/projects/${result.project._id}/workflow/plan`, { replace: true });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[#EE703F]/30 bg-gradient-to-br from-[#231B18] via-[#171E23] to-[#152024] p-6 shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EE703F]/35 bg-[#EE703F]/15 px-3 py-1 text-xs font-semibold text-[#F7966F]">
              <Bot className="h-3.5 w-3.5" />
              Stage 1 of 6 &middot; AI Project Planning
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#F2F5F7]">
              Start a New Project
            </h1>
            <p className="mt-1 text-sm text-[#B7C3CA]">
              Enter only your <strong className="text-[#F2F5F7]">Project Name</strong> and{' '}
              <strong className="text-[#F2F5F7]">Project Description</strong>. Google Gemini AI
              will generate your Product Vision, Team Recommendation, Technology Stack, Architecture,
              and Timeline for you to review and approve.
            </p>
          </div>
          <Link
            to="/projects"
            className="tw-btn-secondary px-4 py-2 text-sm"
          >
            Back to Projects
          </Link>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-6">
          {[
            '1. Project Info',
            '2. AI Project Plan',
            '3. Requirements',
            '4. Epics',
            '5. Stories',
            '6. Criteria',
          ].map((label, idx) => (
            <div
              key={label}
              className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-semibold ${
                idx === 0
                  ? 'border-[#EE703F] bg-[#EE703F] text-white'
                  : 'border-white/10 bg-white/[0.04] text-[#8796A0]'
              }`}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="AI Project Plan Generation Failed"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="tw-card space-y-5 p-6"
      >
        <div>
          <label htmlFor="simple-project-name" className="block text-sm font-semibold text-[#F2F5F7]">
            Project Name <span className="text-[#E55B4D]">*</span>
          </label>
          <input
            id="simple-project-name"
            type="text"
            required
            minLength={3}
            maxLength={120}
            disabled={generating}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., SmartFleet Logistics Optimizer"
            className="tw-input mt-1.5 w-full px-4 py-2.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="simple-project-description"
            className="block text-sm font-semibold text-[#F2F5F7]"
          >
            Project Description <span className="text-[#E55B4D]">*</span>
          </label>
          <p className="mt-0.5 text-xs text-[#8796A0]">
            Describe what you want to build, who it helps, and any domain context. AI uses this to
            recommend the optimal team, technology stack, architecture, and roadmap.
          </p>
          <textarea
            id="simple-project-description"
            rows={5}
            required
            minLength={10}
            maxLength={2500}
            disabled={generating}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., A real-time fleet routing and predictive maintenance platform for regional delivery companies with driver mobile tracking, dispatch dashboards, and automated maintenance alerts..."
            className="tw-input mt-1.5 w-full px-4 py-3 text-sm"
          />
          <p className="tw-tabular mt-1 text-right text-xs text-[#66757F]">{description.length} / 2500</p>
        </div>

        {generating ? (
          <div className="rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/10 p-6 text-center">
            <Spinner
              size="lg"
              label="Analyzing project idea with Gemini AI and building your Vision, Team, Tech Stack, Architecture, and Timeline..."
            />
          </div>
        ) : null}

        <div className="flex flex-col-reverse items-stretch justify-between gap-3 pt-2 sm:flex-row sm:items-center">
          <Link
            to="/projects"
            className="tw-btn-secondary px-5 py-2.5 text-center text-sm"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={generating}
            className="tw-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? 'Generating Project Plan...' : 'Generate Project Plan with AI'}
          </button>
        </div>
      </form>
    </div>
  );
}
