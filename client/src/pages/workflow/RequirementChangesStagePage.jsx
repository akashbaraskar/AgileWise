import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileDiff,
  History,
  Plus,
  XCircle,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as lifecycleService from '../../services/lifecycleService';
import * as workflowService from '../../services/workflowService';

const CHANGE_STATUS_CLASSES = {
  pending_review: 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]',
  approved: 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]',
  rejected: 'border-[#E55B4D]/30 bg-[#E55B4D]/12 text-[#F4A69E]',
};

export default function RequirementChangesStagePage() {
  const { projectId } = useParams();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [changeRequests, setChangeRequests] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [form, setForm] = useState({
    changeType: 'modify_requirement',
    targetRequirementId: '',
    title: '',
    description: '',
    reason: '',
    priority: 'should',
    proposedTitle: '',
    proposedRawText: '',
  });
  const [historyReq, setHistoryReq] = useState(null);

  const permissions = useMemo(
    () => (activeProject?._id === projectId ? activeProject.permissions || [] : []),
    [activeProject, projectId]
  );
  const canCreate = permissions.includes('change:create');
  const canAnalyze = permissions.includes('change:analyze');
  const canApprove = permissions.includes('change:approve');

  const [reloadTick, setReloadTick] = useState(0);
  const loadAll = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setError(null);
      try {
        const [prog, changeData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          lifecycleService.listChangeRequests(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setChangeRequests(changeData.changeRequests || []);
        setRequirements(changeData.requirements || []);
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

  async function handleCreateChange(e) {
    e.preventDefault();
    setBusyId('create');
    setError(null);
    try {
      await lifecycleService.createChangeRequest(projectId, {
        changeType: form.changeType,
        targetRequirementId:
          form.changeType === 'modify_requirement' && form.targetRequirementId
            ? form.targetRequirementId
            : null,
        title: form.title.trim(),
        description: form.description.trim(),
        reason: form.reason.trim(),
        priority: form.priority,
        proposedTitle: form.proposedTitle.trim(),
        proposedRawText: form.proposedRawText.trim(),
      });
      setCreateModalOpen(false);
      setForm({
        changeType: 'modify_requirement',
        targetRequirementId: '',
        title: '',
        description: '',
        reason: '',
        priority: 'should',
        proposedTitle: '',
        proposedRawText: '',
      });
      setNotice({ variant: 'success', message: 'Change request created.' });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyId(null);
    }
  }

  async function handleAnalyzeImpact(cr) {
    setBusyId(`analyze-${cr._id}`);
    setError(null);
    try {
      await lifecycleService.analyzeChangeRequestImpact(projectId, cr._id);
      setNotice({
        variant: 'success',
        message: `AI impact analysis completed for ${cr.code}. Review affected epics, stories, criteria, and backlog items.`,
      });
      await loadAll();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecide(cr, action) {
    setBusyId(`decide-${cr._id}`);
    setError(null);
    try {
      await lifecycleService.decideChangeRequest(projectId, cr._id, {
        action,
        decisionNote: action === 'approve' ? 'Approved in Change Management Stage' : 'Rejected in Change Review',
      });
      setNotice({
        variant: 'success',
        message:
          action === 'approve'
            ? `Change request ${cr.code} approved. Requirement updated cleanly with version history and selective downstream review flags.`
            : `Change request ${cr.code} rejected.`,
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
        <Spinner size="lg" label="Loading Requirement Change Management..." />
      </div>
    );
  }

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="changes"
        progress={progress}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              New Change Request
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

      {/* Change Requests */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#F2F5F7]">
          Requirement Change Requests ({changeRequests.length})
        </h2>

        {changeRequests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#171E23] p-10 text-center text-sm text-[#8796A0]">
            <FileDiff className="mx-auto mb-2 h-8 w-8 text-[#66757F]" />
            No requirement change requests yet. Submit a change or convert stakeholder feedback in Stage 12.
          </div>
        ) : (
          <div className="space-y-4">
            {changeRequests.map((cr) => {
              const affectedCount =
                (cr.affectedEpicIds?.length || 0) +
                (cr.affectedStoryIds?.length || 0) +
                (cr.affectedCriteriaIds?.length || 0) +
                (cr.affectedBacklogIds?.length || 0);

              return (
                <div
                  key={cr._id}
                  className="tw-card space-y-3 p-5"
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-white/10 bg-[#11171B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#77D9C1]">
                          {cr.code}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            CHANGE_STATUS_CLASSES[cr.status] || CHANGE_STATUS_CLASSES.pending_review
                          }`}
                        >
                          {cr.status.replace('_', ' ')}
                        </span>
                        <span className="rounded-full border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2.5 py-0.5 text-xs font-medium text-[#8FD0F0]">
                          {cr.changeType === 'modify_requirement' ? 'Modify Requirement' : 'Add Requirement'}
                        </span>
                        <span className="rounded-full border border-white/10 bg-[#11171B] px-2.5 py-0.5 text-xs font-semibold uppercase text-[#B7C3CA]">
                          {cr.priority}
                        </span>
                        {cr.targetRequirementId ? (
                          <span className="tw-tabular text-xs font-medium text-[#8796A0]">
                            Target: {cr.targetRequirementId.code} (v{cr.targetRequirementId.version || 1})
                          </span>
                        ) : null}
                      </div>

                      <h3 className="text-base font-semibold text-[#F2F5F7]">{cr.title}</h3>
                      <p className="text-sm text-[#B7C3CA]">{cr.description}</p>
                      <p className="text-xs text-[#8796A0]">
                        <strong className="text-[#B7C3CA]">Reason:</strong> {cr.reason}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canAnalyze && cr.status === 'pending_review' ? (
                        <button
                          type="button"
                          disabled={busyId === `analyze-${cr._id}`}
                          onClick={() => handleAnalyzeImpact(cr)}
                          className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                        >
                          <Bot className="h-3.5 w-3.5 text-[#5ECBB0]" />
                          {busyId === `analyze-${cr._id}` ? 'Analyzing...' : 'AI Impact Analysis'}
                        </button>
                      ) : null}
                      {canApprove && cr.status === 'pending_review' ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === `decide-${cr._id}`}
                            onClick={() => handleDecide(cr, 'approve')}
                            className="tw-btn-mint inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `decide-${cr._id}`}
                            onClick={() => handleDecide(cr, 'reject')}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/12 px-3 py-1.5 text-xs font-semibold text-[#F4A69E] transition hover:bg-[#E55B4D]/22"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {cr.impactAnalysis?.summary ? (
                    <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-4 text-xs text-[#F2F5F7]">
                      <div className="flex flex-wrap items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
                        <span className="tw-tabular font-bold text-[#F4D078]">
                          AI Impact Analysis ({cr.impactAnalysis.implementationImpact?.toUpperCase()} Impact ·{' '}
                          {affectedCount} Downstream Artifact(s))
                        </span>
                      </div>
                      <p className="mt-1 text-[#E3EAEE]">{cr.impactAnalysis.summary}</p>
                      {cr.impactAnalysis.recommendedBacklogAction ? (
                        <p className="mt-1 font-medium text-[#F4D078]">
                          Recommended Backlog Action: {cr.impactAnalysis.recommendedBacklogAction}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Requirement Version History */}
      <section className="tw-card space-y-3 p-6">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[#5ECBB0]" />
          <h2 className="text-lg font-semibold text-[#F2F5F7]">
            Requirement Version History ({requirements.length} Requirements)
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {requirements.map((req) => (
            <div
              key={req._id}
              className="tw-card-inset flex items-center justify-between gap-2 p-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#F2F5F7]">{req.code}</span>
                  <span className="tw-tabular rounded-full border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2 py-0.5 text-[11px] font-bold text-[#8FD0F0]">
                    v{req.version || 1}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm font-medium text-[#B7C3CA]">{req.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryReq(req)}
                className="tw-btn-secondary tw-tabular shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold"
              >
                History ({req.versionHistory?.length || 0})
              </button>
            </div>
          ))}
        </div>
      </section>

      <PreviousNextNavigation projectId={projectId} currentStage="changes" />

      {/* Create Change Request Modal */}
      {createModalOpen ? (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Submit Requirement Change Request"
        >
          <form onSubmit={handleCreateChange} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Change Type</label>
                <select
                  value={form.changeType}
                  onChange={(e) => setForm((p) => ({ ...p, changeType: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="modify_requirement">Modify Existing Requirement</option>
                  <option value="add_requirement">Propose New Requirement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Priority</label>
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

            {form.changeType === 'modify_requirement' ? (
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Target Requirement *</label>
                <select
                  required
                  value={form.targetRequirementId}
                  onChange={(e) => {
                    const chosen = requirements.find((r) => r._id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      targetRequirementId: e.target.value,
                      proposedTitle: chosen?.title || p.proposedTitle,
                      proposedRawText: chosen?.rawText || p.proposedRawText,
                    }));
                  }}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  <option value="">Select Requirement...</option>
                  {requirements.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.code}: {r.title} (v{r.version || 1})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Change Title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Description of Change *</label>
              <textarea
                rows={2}
                required
                minLength={10}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Business Reason *</label>
              <input
                type="text"
                required
                minLength={5}
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'create'}
                className="tw-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Submit Change Request
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Version History Modal */}
      {historyReq ? (
        <Modal
          isOpen={Boolean(historyReq)}
          onClose={() => setHistoryReq(null)}
          title={`Version History: ${historyReq.code}`}
          subtitle={`Current Version: v${historyReq.version || 1}`}
        >
          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-3">
              <p className="text-xs font-bold text-[#77D9C1]">
                Current (v{historyReq.version || 1})
              </p>
              <p className="mt-1 font-semibold text-[#F2F5F7]">{historyReq.title}</p>
              <p className="mt-0.5 text-xs text-[#B7C3CA]">{historyReq.rawText}</p>
            </div>
            {(historyReq.versionHistory || []).length === 0 ? (
              <p className="text-xs text-[#8796A0]">No archived revisions yet.</p>
            ) : (
              [...(historyReq.versionHistory || [])].reverse().map((snap, idx) => (
                <div key={idx} className="tw-card-inset p-3">
                  <p className="tw-tabular text-xs font-bold text-[#B7C3CA]">
                    v{snap.version} · {snap.changeRequestCode || 'Archived'}
                  </p>
                  <p className="mt-1 font-semibold text-[#F2F5F7]">{snap.title}</p>
                  <p className="mt-0.5 text-xs text-[#8796A0]">{snap.rawText}</p>
                </div>
              ))
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
