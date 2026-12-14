import { useEffect, useState } from 'react';
import { Clock, FolderKanban, Sparkles } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import AiAnalysisResults from '../components/AiAnalysisResults';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import { useProject } from '../hooks/useProject';
import * as aiService from '../services/aiService';
import * as requirementService from '../services/requirementService';
import { SOURCE_TYPE_OPTIONS } from '../utils/constants';

const MAX_RAW_CHARS = 10000;

export default function AiAnalysisPage() {
  const { activeProject, loadingProjects, can } = useProject();
  const [searchParams] = useSearchParams();
  const requestedRunId = searchParams.get('runId');

  const [mode, setMode] = useState('raw'); // 'raw' | 'existing'
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [sourceType, setSourceType] = useState('stakeholder_form');
  const [selectedReqId, setSelectedReqId] = useState('');

  const [projectRequirements, setProjectRequirements] = useState([]);
  const [runs, setRuns] = useState([]);
  const [activeRun, setActiveRun] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const projectId = activeProject?._id;
  const canAnalyze = can('requirement:analyze');
  const canReview = can('requirement:update');

  useEffect(() => {
    if (!projectId) return undefined;
    let active = true;

    async function loadWorkspaceData() {
      setLoadingHistory(true);
      try {
        const [reqRes, runsRes] = await Promise.all([
          requirementService.listRequirements(projectId, { page: 1, limit: 50 }),
          aiService.listProjectRuns(projectId, { page: 1, limit: 15 }),
        ]);
        if (!active) return;
        setProjectRequirements(reqRes.requirements || []);
        setRuns(runsRes.runs || []);

        if (requestedRunId) {
          const match = (runsRes.runs || []).find((r) => r._id === requestedRunId);
          if (match) {
            setActiveRun(match);
          } else {
            const fetched = await aiService.getRunById(projectId, requestedRunId);
            if (active) setActiveRun(fetched);
          }
        } else if (runsRes.runs?.length > 0) {
          const latestCompleted = runsRes.runs.find((r) => r.status !== 'failed');
          if (latestCompleted) setActiveRun(latestCompleted);
        }
      } catch (err) {
        if (active) {
          setError({ message: err.message, details: err.details || [] });
        }
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    loadWorkspaceData();
    return () => {
      active = false;
    };
  }, [projectId, requestedRunId]);

  async function handleAnalyze(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'raw' && rawText.trim().length < 10) {
      setError({
        message: 'Please enter at least 10 characters of stakeholder requirements.',
        details: [],
      });
      return;
    }

    if (mode === 'existing' && !selectedReqId) {
      setError({ message: 'Please select a project requirement to analyse.', details: [] });
      return;
    }

    setAnalyzing(true);
    try {
      const payload =
        mode === 'existing'
          ? { requirementId: selectedReqId }
          : {
              title: title.trim(),
              rawText: rawText.trim(),
              sourceType,
            };

      const res = await aiService.analyzeInput(projectId, payload);
      setActiveRun(res.analysis);
      setRuns((prev) => [res.analysis, ...prev.filter((r) => r._id !== res.analysis._id)]);
      setNotice({
        variant: 'success',
        message:
          'AI requirement analysis complete. Review the extracted items below before approving them into the backlog.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      // Refresh runs so failed audit record appears in history
      try {
        const refreshed = await aiService.listProjectRuns(projectId, { page: 1, limit: 15 });
        setRuns(refreshed.runs || []);
      } catch {
        // Ignore secondary refresh error
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleReviewItem(decision) {
    if (!activeRun) return;
    setError(null);
    setNotice(null);
    try {
      const res = await aiService.reviewExtractedRequirements(projectId, activeRun._id, [
        decision,
      ]);
      setActiveRun(res.analysis);
      setRuns((prev) => prev.map((r) => (r._id === res.analysis._id ? res.analysis : r)));

      if (decision.action === 'approve' && res.createdRequirements?.length > 0) {
        const created = res.createdRequirements[0];
        setNotice({
          variant: 'success',
          message: `Approved and added ${created.code} ("${created.title}") to the Requirement Backlog.`,
        });
      } else {
        setNotice({
          variant: 'info',
          message: 'Extracted requirement suggestion marked as rejected.',
        });
      }
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  if (loadingProjects) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading project workspace..." />
      </div>
    );
  }

  if (!activeProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No active project selected"
        description="Select or create a project first before running AI requirement analysis."
        action={
          <Link
            to="/projects"
            className="tw-btn-primary inline-flex items-center px-4 py-2 text-sm"
          >
            Go to Projects
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-bold text-[#F2F5F7]">
            {activeProject.key}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#F2F5F7]">
            AI Requirement Analysis
          </h1>
        </div>
        <p className="mt-1 text-sm text-[#8796A0]">
          Transform unstructured stakeholder input into classified requirements, ambiguity flags,
          and clarification questions using server-side Google Gemini AI.
        </p>
      </div>

      {notice ? (
        <AlertBanner
          variant={notice.variant}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {error ? (
        <AlertBanner
          variant="error"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Input Form */}
        <section className="tw-card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
            <h2 className="text-base font-semibold text-[#F2F5F7]">Stakeholder Input</h2>

            <div className="tw-pill-group inline-flex text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode('raw')}
                className={`rounded-full px-3 py-1 transition ${
                  mode === 'raw' ? 'bg-[#EE703F] text-white font-semibold' : 'text-[#8796A0] hover:text-[#F2F5F7]'
                }`}
              >
                Unstructured Text
              </button>
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`rounded-full px-3 py-1 transition ${
                  mode === 'existing' ? 'bg-[#EE703F] text-white font-semibold' : 'text-[#8796A0] hover:text-[#F2F5F7]'
                }`}
              >
                Existing Requirement
              </button>
            </div>
          </div>

          {!canAnalyze ? (
            <div className="mt-4">
              <AlertBanner
                variant="info"
                message="Only Project Owners and Product Owners / BAs can trigger new AI analyses. You can review completed project runs below."
              />
            </div>
          ) : null}

          <form onSubmit={handleAnalyze} className="mt-4 space-y-4">
            {mode === 'raw' ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ai-title"
                      className="block text-sm font-medium text-[#B7C3CA]"
                    >
                      Input Title <span className="text-xs font-normal text-[#66757F]">(optional)</span>
                    </label>
                    <input
                      id="ai-title"
                      type="text"
                      maxLength={200}
                      disabled={!canAnalyze || analyzing}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Customer Onboarding Notes"
                      className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ai-source"
                      className="block text-sm font-medium text-[#B7C3CA]"
                    >
                      Elicitation Source
                    </label>
                    <select
                      id="ai-source"
                      disabled={!canAnalyze || analyzing}
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value)}
                      className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
                    >
                      {SOURCE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="ai-rawtext"
                      className="block text-sm font-medium text-[#B7C3CA]"
                    >
                      Unstructured Stakeholder Requirement
                    </label>
                    <span className="tw-tabular text-xs text-[#66757F]">
                      {rawText.length} / {MAX_RAW_CHARS.toLocaleString()} chars
                    </span>
                  </div>
                  <textarea
                    id="ai-rawtext"
                    rows={6}
                    maxLength={MAX_RAW_CHARS}
                    disabled={!canAnalyze || analyzing}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste meeting notes, email excerpts, or stakeholder requests (e.g., 'The customer should be able to create an account using their email...')"
                    className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="ai-req-select"
                  className="block text-sm font-medium text-[#B7C3CA]"
                >
                  Select Project Requirement
                </label>
                <select
                  id="ai-req-select"
                  disabled={!canAnalyze || analyzing}
                  value={selectedReqId}
                  onChange={(e) => setSelectedReqId(e.target.value)}
                  className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Choose a requirement --</option>
                  {projectRequirements.map((req) => (
                    <option key={req._id} value={req._id}>
                      [{req.code}] {req.title} ({req.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                disabled={!canAnalyze || analyzing}
                className="tw-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing ? 'Analysing with Gemini...' : 'Analyse Requirement'}
              </button>
            </div>
          </form>
        </section>

        {/* Analysis Run History */}
        <section className="tw-card p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Clock className="h-4 w-4 text-[#8796A0]" />
            Recent Analysis Runs
          </h2>

          {loadingHistory ? (
            <div className="py-10 text-center">
              <Spinner label="Loading history..." />
            </div>
          ) : runs.length === 0 ? (
            <p className="mt-4 text-xs text-[#8796A0]">
              No AI analysis runs recorded for this project yet.
            </p>
          ) : (
            <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
              {runs.map((run) => {
                const isSelected = activeRun?._id === run._id;
                return (
                  <button
                    key={run._id}
                    type="button"
                    onClick={() => setActiveRun(run)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#EE703F]/45 bg-[#EE703F]/12'
                        : 'border-white/[0.08] bg-[#11171B]/75 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#F2F5F7]">
                        {run.requirementId?.code
                          ? `[${run.requirementId.code}] `
                          : ''}
                        {run.inputTitle || run.inputText.slice(0, 38)}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          run.status === 'failed'
                            ? 'bg-[#E55B4D]/15 text-[#F38074]'
                            : run.status === 'approved'
                              ? 'bg-[#5ECBB0]/15 text-[#77D9C1]'
                              : 'bg-[#EE703F]/15 text-[#F7966F]'
                        }`}
                      >
                        {run.status}
                      </span>
                    </div>
                    <p className="tw-tabular mt-1 text-[11px] text-[#8796A0]">
                      {run.modelName} &middot; {run.latencyMs} ms &middot;{' '}
                      {new Date(run.createdAt).toLocaleDateString()}
                    </p>
                    {run.status === 'failed' && run.errorMessage ? (
                      <p className="mt-1 truncate text-[11px] text-[#F38074]">{run.errorMessage}</p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Results / Loading / Empty State */}
      {analyzing ? (
        <div className="tw-card flex flex-col items-center justify-center py-16">
          <Spinner size="lg" label="Analysing unstructured stakeholder input with Gemini AI..." />
        </div>
      ) : activeRun && activeRun.status !== 'failed' ? (
        <AiAnalysisResults
          analysis={activeRun}
          projectId={projectId}
          canReview={canReview}
          onReviewItem={handleReviewItem}
        />
      ) : activeRun && activeRun.status === 'failed' ? (
        <AlertBanner
          variant="error"
          title="Analysis Run Failed"
          message={activeRun.errorMessage || 'The AI analysis run did not succeed.'}
        />
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Ready to analyse stakeholder requirements"
          description="Submit unstructured stakeholder text above or select an existing requirement to classify functional/NFR items, detect ambiguities, and generate clarification questions."
        />
      )}
    </div>
  );
}
