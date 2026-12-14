import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Bot, MessageSquare, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as analyticsService from '../../services/analyticsService';
import * as lifecycleService from '../../services/lifecycleService';
import * as workflowService from '../../services/workflowService';

const STATUS_BADGE = {
  submitted: 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]',
  under_review: 'border-[#67B8E3]/30 bg-[#67B8E3]/12 text-[#8FD0F0]',
  accepted: 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]',
  deferred: 'border-white/12 bg-white/[0.06] text-[#B7C3CA]',
  resolved: 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]',
  rejected: 'border-[#E55B4D]/30 bg-[#E55B4D]/12 text-[#F4A69E]',
};

export default function StakeholderFeedbackStagePage() {
  const { projectId } = useParams();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [form, setForm] = useState({
    targetType: 'project',
    category: 'feature_request',
    priority: 'should',
    title: '',
    description: '',
  });

  const permissions = useMemo(
    () => (activeProject?._id === projectId ? activeProject.permissions || [] : []),
    [activeProject, projectId]
  );
  const canCreate = permissions.includes('feedback:create');
  const canManage = permissions.includes('feedback:manage');
  const canAnalyze = permissions.includes('feedback:analyze');
  const canCreateChange = permissions.includes('change:create');

  const [reloadTick, setReloadTick] = useState(0);
  const loadAll = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setError(null);
      try {
        const [prog, fbRes] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          analyticsService.listFeedback(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setFeedbackList(fbRes.feedback || []);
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
  }, [projectId, selectProject, reloadTick]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await analyticsService.createFeedback(projectId, {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
      });
      setForm({
        targetType: 'project',
        category: 'feature_request',
        priority: 'should',
        title: '',
        description: '',
      });
      setNotice({ variant: 'success', message: 'Stakeholder feedback recorded.' });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTriage(feedbackId, updates) {
    setBusyId(feedbackId);
    setError(null);
    try {
      await analyticsService.triageFeedback(projectId, feedbackId, updates);
      setNotice({ variant: 'success', message: 'Feedback triage updated.' });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyId(null);
    }
  }

  async function handleAnalyze(feedbackId) {
    setBusyId(`ai-${feedbackId}`);
    setError(null);
    try {
      await analyticsService.analyzeFeedback(projectId, feedbackId);
      setNotice({ variant: 'success', message: 'AI feedback analysis completed.' });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConvertToChange(item) {
    setBusyId(`cr-${item._id}`);
    setError(null);
    try {
      const res = await lifecycleService.convertFeedbackToChangeRequest(projectId, item._id);
      setNotice({
        variant: 'success',
        message: `Escalated ${item.code} to Change Request ${res.changeRequest?.code || ''}. Review impact in Stage 13.`,
      });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyId(null);
    }
  }

  if (loading && !progress) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Stakeholder Feedback..." />
      </div>
    );
  }

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader stageKey="feedback" progress={progress} />

      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? (
        <AlertBanner variant="error" message={error.message} details={error.details} onDismiss={() => setError(null)} />
      ) : null}

      {canCreate ? (
        <form
          onSubmit={handleSubmit}
          className="tw-card space-y-4 p-6"
        >
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#F2F5F7]">
            <Plus className="h-5 w-5 text-[#EE703F]" />
            Submit Stakeholder Feedback
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Target Scope</label>
              <select
                value={form.targetType}
                onChange={(e) => setForm((p) => ({ ...p, targetType: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="project">Project</option>
                <option value="sprint">Current Sprint</option>
                <option value="requirement">Requirement</option>
                <option value="user_story">User Story</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="feature_request">Feature Request</option>
                <option value="improvement">Improvement</option>
                <option value="bug_report">Bug Report</option>
                <option value="requirement_clarification">Requirement Clarification</option>
                <option value="general_feedback">General Feedback</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#B7C3CA]">Suggested Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="must">Must Have</option>
                <option value="should">Should Have</option>
                <option value="could">Could Have</option>
                <option value="wont">Won&apos;t Have</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#B7C3CA]">Feedback Summary *</label>
            <input
              type="text"
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Add CSV export for monthly billing audit"
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#B7C3CA]">Detailed Context *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Explain the stakeholder need, affected users, and expected impact..."
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="tw-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Feedback Queue */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#F2F5F7]">
          Feedback Queue &amp; Escalation ({feedbackList.length})
        </h2>

        {feedbackList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#171E23] p-10 text-center text-sm text-[#8796A0]">
            <MessageSquare className="mx-auto mb-2 h-8 w-8 text-[#66757F]" />
            No stakeholder feedback recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {feedbackList.map((item) => (
              <div
                key={item._id}
                className="tw-card p-5"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                        {item.code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          STATUS_BADGE[item.status] || STATUS_BADGE.submitted
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                      <span className="rounded-full border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2.5 py-0.5 text-xs font-semibold text-[#8FD0F0]">
                        {item.category.replace('_', ' ')}
                      </span>
                      <span className="rounded-full border border-white/10 bg-[#11171B] px-2.5 py-0.5 text-xs font-semibold uppercase text-[#B7C3CA]">
                        {item.priority || 'should'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F2F5F7]">{item.title}</h3>
                    <p className="text-sm text-[#B7C3CA]">{item.description}</p>
                    {item.aiTriage?.summary ? (
                      <div className="mt-2 rounded-xl border border-[#EE703F]/25 bg-[#EE703F]/10 p-3 text-xs text-[#F2F5F7]">
                        <strong className="text-[#F69B78]">AI Analysis:</strong> {item.aiTriage.summary}
                        {item.aiTriage.recommendedBacklogAction ? (
                          <p className="mt-1 text-[#B7C3CA]">
                            Recommended Action: {item.aiTriage.recommendedBacklogAction}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canManage ? (
                      <select
                        disabled={busyId === item._id}
                        value={item.status}
                        onChange={(e) => handleTriage(item._id, { status: e.target.value })}
                        className="tw-input px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="accepted">Accepted</option>
                        <option value="deferred">Deferred</option>
                        <option value="resolved">Resolved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    ) : null}

                    {canAnalyze ? (
                      <button
                        type="button"
                        disabled={busyId === `ai-${item._id}`}
                        onClick={() => handleAnalyze(item._id)}
                        className="tw-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        <Bot className="h-3.5 w-3.5 text-[#5ECBB0]" />
                        {busyId === `ai-${item._id}` ? 'Analyzing...' : 'AI Triage'}
                      </button>
                    ) : null}

                    {item.convertedChangeRequestId ? (
                      <Link
                        to={`/projects/${projectId}/workflow/changes`}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/12 px-3 py-1.5 text-xs font-semibold text-[#77D9C1] transition hover:bg-[#5ECBB0]/22"
                      >
                        View Change Request
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : canCreateChange ? (
                      <button
                        type="button"
                        disabled={busyId === `cr-${item._id}`}
                        onClick={() => handleConvertToChange(item)}
                        className="tw-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        Convert to Change Request
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <PreviousNextNavigation projectId={projectId} currentStage="feedback" />
    </div>
  );
}
