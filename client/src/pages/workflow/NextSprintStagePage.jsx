import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, History, RotateCcw, Sparkles } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as lifecycleService from '../../services/lifecycleService';
import * as workflowService from '../../services/workflowService';

export default function NextSprintStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [summary, setSummary] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recommending, setRecommending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [durationWeeks, setDurationWeeks] = useState(2);
  const [estimatedCapacityPoints, setEstimatedCapacityPoints] = useState(20);
  const [carryIds, setCarryIds] = useState([]);
  const [newStoryIds, setNewStoryIds] = useState([]);

  const permissions = useMemo(
    () => (activeProject?._id === projectId ? activeProject.permissions || [] : []),
    [activeProject, projectId]
  );
  const canManageIteration =
    permissions.includes('iteration:manage') || permissions.includes('sprint:manage');

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setError(null);
      try {
        const [prog, data] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          lifecycleService.getNextSprintSummary(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setSummary(data);
        setSprintName((prev) => prev || `Sprint ${data.nextSprintNumber || 2}`);
        setEstimatedCapacityPoints(
          data.teamCapacity?.recommendedMaxPointsPerSprint || 20
        );
        setCarryIds((data.incompleteStories || []).map((s) => String(s._id)));
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      active = false;
    };
  }, [projectId, selectProject]);

  async function handleGenerateRecommendation() {
    setRecommending(true);
    setError(null);
    try {
      const res = await lifecycleService.generateNextSprintRecommendations(projectId);
      setRecommendation(res.recommendation);
      if (res.recommendation?.recommendedSprintName) {
        setSprintName(res.recommendation.recommendedSprintName);
      }
      if (res.recommendation?.recommendedSprintGoal) {
        setSprintGoal(res.recommendation.recommendedSprintGoal);
      }
      if (res.recommendation?.recommendedDurationWeeks) {
        setDurationWeeks(res.recommendation.recommendedDurationWeeks);
      }
      setNotice({
        variant: 'success',
        message: 'AI Next Sprint composition & priority recommendations generated.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setRecommending(false);
    }
  }

  async function handleStartNextSprint(e) {
    if (e) e.preventDefault();
    setStarting(true);
    setError(null);
    try {
      await lifecycleService.startNextSprintIteration(projectId, {
        sprintName: sprintName.trim(),
        sprintGoal: sprintGoal.trim() || `Deliver priority backlog increment for ${sprintName}`,
        durationWeeks: Number(durationWeeks) || 2,
        estimatedCapacityPoints: Number(estimatedCapacityPoints) || 20,
        carryForwardStoryIds: carryIds,
        additionalStoryIds: newStoryIds,
      });
      navigate(`/projects/${projectId}/workflow/sprint-planning`);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setStarting(false);
    }
  }

  function toggleSelection(setter, id) {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  if (loading && !summary) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Next Sprint & Backlog Update..." />
      </div>
    );
  }

  const historicalSprints = summary?.historicalSprints || [];
  const incompleteStories = summary?.incompleteStories || [];
  const eligibleBacklogItems = summary?.eligibleBacklogItems || [];
  const acceptedFeedback = summary?.acceptedFeedback || [];
  const approvedChanges = summary?.approvedChanges || [];

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="next-sprint"
        progress={progress}
        actions={
          canManageIteration ? (
            <button
              type="button"
              disabled={recommending}
              onClick={handleGenerateRecommendation}
              className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {recommending ? 'Generating Plan...' : 'AI Next Sprint Recommendation'}
            </button>
          ) : null
        }
      />

      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} onDismiss={() => setError(null)} />
      ) : null}

      {recommendation ? (
        <section className="space-y-2 rounded-2xl border border-[#EE703F]/30 bg-[#EE703F]/10 p-5 text-sm text-[#F2F5F7]">
          <h2 className="font-bold text-[#F69B78]">AI Iteration Recommendation: {recommendation.recommendedSprintName}</h2>
          <p className="text-[#E3EAEE]">{recommendation.previousSprintSummary}</p>
          <p className="text-xs font-medium text-[#77D9C1]">
            Goal Suggestion: {recommendation.recommendedSprintGoal}
          </p>
        </section>
      ) : null}

      {/* Previous Sprint Outcomes & Preserved History */}
      <section className="tw-card space-y-3 p-6">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[#5ECBB0]" />
          <h2 className="text-lg font-semibold text-[#F2F5F7]">
            Preserved Sprint History ({historicalSprints.length} Completed Iteration{historicalSprints.length === 1 ? '' : 's'})
          </h2>
        </div>
        {historicalSprints.length === 0 ? (
          <p className="text-sm text-[#8796A0]">No completed sprint snapshots archived yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {historicalSprints.map((sp) => (
              <div key={sp._id} className="tw-card-inset p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#77D9C1]">{sp.code}</span>
                  <span className="rounded-full border border-[#5ECBB0]/30 bg-[#5ECBB0]/12 px-2.5 py-0.5 text-xs font-semibold text-[#77D9C1]">
                    Completed
                  </span>
                </div>
                <p className="mt-1 font-semibold text-[#F2F5F7]">{sp.name}</p>
                <p className="tw-tabular mt-1 text-xs text-[#8796A0]">
                  Delivered {sp.completionSnapshot?.completedStoryPoints ?? 0} /{' '}
                  {sp.totalStoryPoints ?? 0} pts · {sp.completionSnapshot?.completedTasksPercent ?? 0}% tasks
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Next Sprint Configuration + Carryover + New Backlog Selection */}
      <form onSubmit={handleStartNextSprint} className="space-y-6">
        <section className="tw-card space-y-4 p-6">
          <h2 className="text-lg font-semibold text-[#F2F5F7]">
            Configure Next Iteration (Sprint {summary?.nextSprintNumber || 2})
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Sprint Name *</label>
              <input
                type="text"
                required
                value={sprintName}
                onChange={(e) => setSprintName(e.target.value)}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Duration (Weeks)</label>
              <input
                type="number"
                min={1}
                max={4}
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(e.target.value)}
                className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Capacity Target (Points)</label>
              <input
                type="number"
                min={1}
                max={200}
                value={estimatedCapacityPoints}
                onChange={(e) => setEstimatedCapacityPoints(e.target.value)}
                className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#B7C3CA]">Next Sprint Goal *</label>
            <textarea
              rows={2}
              required
              minLength={5}
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              placeholder="Summarize the next delivery increment, feedback fixes, and prioritized backlog features..."
              className="tw-input mt-1 w-full px-3 py-2 text-sm"
            />
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="tw-card space-y-3 p-5">
            <h3 className="text-base font-semibold text-[#F2F5F7]">
              Carry Over Incomplete Stories ({incompleteStories.length})
            </h3>
            {incompleteStories.length === 0 ? (
              <p className="text-sm text-[#8796A0]">All stories from previous sprints are completed!</p>
            ) : (
              <div className="space-y-2">
                {incompleteStories.map((st) => (
                  <label
                    key={st._id}
                    className="tw-card-inset flex cursor-pointer items-center justify-between gap-2 p-3 transition hover:border-white/20"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={carryIds.includes(String(st._id))}
                        onChange={() => toggleSelection(setCarryIds, String(st._id))}
                        className="accent-[#EE703F]"
                      />
                      <div>
                        <span className="font-mono text-xs font-bold text-[#77D9C1]">{st.code}</span>
                        <p className="text-sm font-medium text-[#F2F5F7]">{st.title}</p>
                      </div>
                    </div>
                    <span className="tw-tabular text-xs font-semibold text-[#F4D078]">{st.storyPoints || 0} pts</span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="tw-card space-y-3 p-5">
            <h3 className="text-base font-semibold text-[#F2F5F7]">
              Pull Approved Backlog Stories ({eligibleBacklogItems.length})
            </h3>
            {eligibleBacklogItems.length === 0 ? (
              <p className="text-sm text-[#8796A0]">
                No unassigned approved backlog items remaining. Add new items in Backlog or Changes if needed.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {eligibleBacklogItems.map((bl) => {
                  const sId = String(bl.userStoryId?._id || bl.userStoryId);
                  return (
                    <label
                      key={bl._id}
                      className="tw-card-inset flex cursor-pointer items-center justify-between gap-2 p-3 transition hover:border-white/20"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={newStoryIds.includes(sId)}
                          onChange={() => toggleSelection(setNewStoryIds, sId)}
                          className="accent-[#EE703F]"
                        />
                        <div>
                          <span className="font-mono text-xs font-bold text-[#77D9C1]">
                            {bl.userStoryId?.code || bl.code}
                          </span>
                          <p className="text-sm font-medium text-[#F2F5F7]">{bl.title}</p>
                        </div>
                      </div>
                      <span className="tw-tabular rounded-full border border-[#EE703F]/30 bg-[#EE703F]/12 px-2 py-0.5 text-xs font-bold text-[#F69B78]">
                        {bl.priority?.toUpperCase()} · {bl.estimatedStoryPoints || 0} pts
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Integrated Feedback & Approved Changes Context */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="tw-card p-5">
            <h3 className="text-base font-semibold text-[#F2F5F7]">
              Triaged Stakeholder Feedback ({acceptedFeedback.length})
            </h3>
            <p className="mt-1 text-xs text-[#8796A0]">
              Accepted / under-review items available to inform next sprint priorities.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-[#B7C3CA]">
              {acceptedFeedback.length === 0 ? (
                <li className="text-[#66757F]">None pending.</li>
              ) : (
                acceptedFeedback.slice(0, 5).map((f) => (
                  <li key={f._id} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ECBB0]" />
                    <span>
                      <strong className="text-[#F2F5F7]">{f.code}</strong>: {f.title}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="tw-card p-5">
            <h3 className="text-base font-semibold text-[#F2F5F7]">
              Approved Requirement Changes ({approvedChanges.length})
            </h3>
            <p className="mt-1 text-xs text-[#8796A0]">
              Recent approved requirement modifications incorporated into backlog scope.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-[#B7C3CA]">
              {approvedChanges.length === 0 ? (
                <li className="text-[#66757F]">No approved requirement changes.</li>
              ) : (
                approvedChanges.slice(0, 5).map((cr) => (
                  <li key={cr._id} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#67B8E3]" />
                    <span>
                      <strong className="text-[#F2F5F7]">{cr.code}</strong>: {cr.title}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EE703F]/30 bg-[#EE703F]/10 p-5">
          <div>
            <p className="text-base font-bold text-[#F2F5F7]">Ready to Launch Next Sprint Loop?</p>
            <p className="text-sm text-[#B7C3CA]">
              Creates Sprint {summary?.nextSprintNumber || 2} cleanly, preserves prior sprint history,
              and takes you directly to Stage 8: Sprint Planning (skipping Stages 1–3).
            </p>
          </div>
          {canManageIteration ? (
            <button
              type="submit"
              disabled={starting}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              {starting ? 'Starting Next Sprint...' : 'Start Next Sprint'}
            </button>
          ) : null}
        </div>
      </form>

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="next-sprint"
        nextStageOverride="sprint-planning"
        nextLabel="Return to Stage 8: Sprint Planning"
      />
    </div>
  );
}
