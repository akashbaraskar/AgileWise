import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, ClipboardCheck, Sparkles } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import ApprovalPanel from '../../components/workflow/ApprovalPanel';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as kanbanService from '../../services/kanbanService';
import * as lifecycleService from '../../services/lifecycleService';
import * as sprintService from '../../services/sprintService';
import * as workflowService from '../../services/workflowService';

export default function SprintReviewStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [sprints, setSprints] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState('');
  const [report, setReport] = useState(null);

  const [goalAssessment, setGoalAssessment] = useState('partially_achieved');
  const [summaryText, setSummaryText] = useState('');
  const [demonstrationNotes, setDemonstrationNotes] = useState('');
  const [reviewComments, setReviewComments] = useState('');
  const [storyDecisions, setStoryDecisions] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const permissions = useMemo(
    () => (activeProject?._id === projectId ? activeProject.permissions || [] : []),
    [activeProject, projectId]
  );
  const canReview = permissions.includes('sprint:review');

  const loadSprintReport = useCallback(
    async (sprintId) => {
      if (!sprintId) return;
      const res = await lifecycleService.getSprintReviewReport(projectId, sprintId);
      setReport(res);
      const rev = res.review || {};
      setGoalAssessment(rev.goalAssessment || 'partially_achieved');
      setSummaryText(rev.summary || '');
      setDemonstrationNotes(rev.demonstrationNotes || '');
      setReviewComments(rev.reviewComments || '');
      const decisionMap = {};
      for (const sd of rev.storyDecisions || []) {
        decisionMap[String(sd.userStoryId)] = { decision: sd.decision, notes: sd.notes || '' };
      }
      setStoryDecisions(decisionMap);
    },
    [projectId]
  );

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setError(null);
      try {
        const [prog, sprintData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          sprintService.getSprintOverview(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        const list = sprintData.sprints || [];
        setSprints(list);
        const defaultSp =
          list.find((s) => s._id === selectedSprintId) ||
          list.find((s) => s.executionStatus === 'completed') ||
          list.find((s) => s.executionStatus === 'active') ||
          list[0];
        if (defaultSp) {
          setSelectedSprintId(defaultSp._id);
          await loadSprintReport(defaultSp._id);
        }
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
  }, [projectId, selectedSprintId, selectProject, loadSprintReport]);

  async function handleGenerateAiReview() {
    if (!selectedSprintId) return;
    setGeneratingAi(true);
    setError(null);
    try {
      await kanbanService.generateSprintReview(projectId, selectedSprintId);
      await loadSprintReport(selectedSprintId);
      const prog = await workflowService.getWorkflowProgress(projectId);
      setProgress(prog);
      setNotice({
        variant: 'success',
        message: 'AI Sprint Review summary and retrospective highlights generated.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleSaveReview(approvalAction = null) {
    if (!selectedSprintId) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        goalAssessment,
        summary: summaryText.trim() || `Sprint Review for ${report?.sprint?.code || 'Sprint'}`,
        demonstrationNotes: demonstrationNotes.trim(),
        reviewComments: reviewComments.trim(),
        storyDecisions: (report?.stories || []).map((st) => ({
          userStoryId: st._id,
          decision: storyDecisions[st._id]?.decision || (st.executionStatus === 'completed' ? 'accepted' : 'carried_over'),
          notes: storyDecisions[st._id]?.notes || '',
        })),
      };
      if (approvalAction) payload.approvalStatus = approvalAction;

      await lifecycleService.updateSprintReviewReport(projectId, selectedSprintId, payload);
      await loadSprintReport(selectedSprintId);
      const prog = await workflowService.getWorkflowProgress(projectId);
      setProgress(prog);
      if (approvalAction === 'approved') {
        navigate(`/projects/${projectId}/stakeholder-feedback`);
        return;
      }
      setNotice({ variant: 'success', message: 'Sprint review notes saved cleanly.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSaving(false);
    }
  }

  if (loading && !progress) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Sprint Review..." />
      </div>
    );
  }

  const stories = report?.stories || [];
  const metrics = report?.metrics || {};
  const rev = report?.review;
  const completedStories = stories.filter((s) => s.executionStatus === 'completed');

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="sprint-review"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {sprints.length > 0 ? (
              <select
                value={selectedSprintId}
                onChange={(e) => {
                  setSelectedSprintId(e.target.value);
                  loadSprintReport(e.target.value);
                }}
                className="tw-input px-3 py-2 text-sm font-semibold"
              >
                {sprints.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code}: {sp.name} ({sp.executionStatus})
                  </option>
                ))}
              </select>
            ) : null}

            {canReview && selectedSprintId ? (
              <button
                type="button"
                disabled={generatingAi}
                onClick={handleGenerateAiReview}
                className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {generatingAi ? 'Generating Review...' : 'Generate AI Sprint Review'}
              </button>
            ) : null}
          </div>
        }
      />

      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} onDismiss={() => setError(null)} />
      ) : null}

      {sprints.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No Sprints Available to Review"
          description="Create and execute a sprint in Stages 8 and 9 to conduct a formal Sprint Review."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="tw-card p-4">
              <p className="text-[13px] text-[#8796A0]">Delivered Stories</p>
              <p className="tw-tabular mt-1 text-2xl font-bold text-[#77D9C1]">
                {completedStories.length} / {stories.length}
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[13px] text-[#8796A0]">Story Points Delivered</p>
              <p className="tw-tabular mt-1 text-2xl font-bold text-[#F69B78]">
                {metrics.completedStoryPoints ?? 0} / {metrics.totalStoryPoints ?? 0} pts
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[13px] text-[#8796A0]">Tasks Completed</p>
              <p className="tw-tabular mt-1 text-2xl font-bold text-[#F2F5F7]">
                {metrics.completedTasks ?? 0} / {metrics.totalTasks ?? 0} ({metrics.taskCompletionPercent ?? 0}%)
              </p>
            </div>
            <div className="tw-card p-4">
              <p className="text-[13px] text-[#8796A0]">Goal Assessment</p>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-bold capitalize text-[#F2F5F7]">
                <Award className="h-5 w-5 text-[#E8B84B]" />
                {goalAssessment.replace('_', ' ')}
              </p>
            </div>
          </div>

          {/* Story-by-story Review */}
          <section className="tw-card space-y-3 p-6">
            <h2 className="text-lg font-semibold text-[#F2F5F7]">
              Sprint Scope Evaluation ({stories.length} Stories)
            </h2>
            <div className="space-y-3">
              {stories.map((st) => {
                const dec = storyDecisions[st._id] || {
                  decision: st.executionStatus === 'completed' ? 'accepted' : 'carried_over',
                  notes: '',
                };
                return (
                  <div
                    key={st._id}
                    className="tw-card-inset flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-white/10 bg-[#171E23] px-2 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                          {st.code}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            st.executionStatus === 'completed'
                              ? 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]'
                              : 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]'
                          }`}
                        >
                          {st.executionStatus === 'completed' ? 'Delivered' : 'Incomplete'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#F2F5F7]">{st.title}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={!canReview}
                        value={dec.decision}
                        onChange={(e) =>
                          setStoryDecisions((prev) => ({
                            ...prev,
                            [st._id]: { ...dec, decision: e.target.value },
                          }))
                        }
                        className="tw-input px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="accepted">Accept Increment</option>
                        <option value="rejected">Rejected / Needs Rework</option>
                        <option value="carried_over">Carry Over to Next Sprint</option>
                      </select>
                      <input
                        type="text"
                        disabled={!canReview}
                        value={dec.notes}
                        onChange={(e) =>
                          setStoryDecisions((prev) => ({
                            ...prev,
                            [st._id]: { ...dec, notes: e.target.value },
                          }))
                        }
                        placeholder="Reviewer note..."
                        className="tw-input px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Demonstration & Summary Notes */}
          <section className="tw-card space-y-4 p-6">
            <h2 className="text-lg font-semibold text-[#F2F5F7]">
              Demonstration Notes &amp; Review Record
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#B7C3CA]">Sprint Goal Outcome</label>
                <select
                  disabled={!canReview}
                  value={goalAssessment}
                  onChange={(e) => setGoalAssessment(e.target.value)}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="achieved">Achieved</option>
                  <option value="partially_achieved">Partially Achieved</option>
                  <option value="not_achieved">Not Achieved</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#B7C3CA]">Review Comments</label>
                <input
                  type="text"
                  disabled={!canReview}
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  placeholder="Stakeholder questions, demo highlights, UX sign-off notes..."
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Executive Summary</label>
              <textarea
                rows={3}
                disabled={!canReview}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Demonstration Notes</label>
              <textarea
                rows={3}
                disabled={!canReview}
                value={demonstrationNotes}
                onChange={(e) => setDemonstrationNotes(e.target.value)}
                placeholder="Document features demonstrated, environment tested, and walkthrough decisions..."
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
          </section>

          <ApprovalPanel
            title="Sprint Review Sign-off"
            description="Record demonstration outcome and approve Sprint Review to proceed to Stage 12: Stakeholder Feedback."
            status={rev?.approvalStatus === 'approved' ? 'approved' : 'pending_review'}
            canApprove={canReview}
            saving={saving}
            onSaveDraft={() => handleSaveReview(null)}
            onApprove={() => handleSaveReview('approved')}
            onRequestChanges={() => handleSaveReview('changes_requested')}
            approveLabel="Approve Sprint Review & Continue"
          />
        </>
      )}

      <PreviousNextNavigation projectId={projectId} currentStage="sprint-review" />
    </div>
  );
}
