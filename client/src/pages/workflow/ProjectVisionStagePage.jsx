import { useEffect, useState } from 'react';
import { Settings, Sparkles } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import AddInputModal from '../../components/AddInputModal';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import ApprovalPanel from '../../components/workflow/ApprovalPanel';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as projectService from '../../services/projectService';
import * as workflowService from '../../services/workflowService';
import * as lifecycleService from '../../services/lifecycleService';

export default function ProjectVisionStagePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { selectProject, refreshProjects } = useProject();

  const [progress, setProgress] = useState(null);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingVision, setGeneratingVision] = useState(false);
  const [approvingVision, setApprovingVision] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [productVision, setProductVision] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [targetUsers, setTargetUsers] = useState('');
  const [businessGoals, setBusinessGoals] = useState('');
  const [projectScope, setProjectScope] = useState('');
  const [expectedOutcomes, setExpectedOutcomes] = useState('');
  const [constraints, setConstraints] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [proj, prog] = await Promise.all([
          projectService.getProjectDetails(projectId),
          workflowService.getWorkflowProgress(projectId),
        ]);
        if (!active) return;
        selectProject(proj._id);
        setProject(proj);
        setProgress(prog);
        setName(proj.name || '');
        setDescription(proj.description || '');
        const v = proj.vision || {};
        setProductVision(v.productVision || '');
        setProblemStatement(v.problemStatement || '');
        setTargetUsers(v.targetUsers || '');
        setBusinessGoals(v.businessGoals || '');
        setProjectScope(v.projectScope || '');
        setExpectedOutcomes(v.expectedOutcomes || '');
        setConstraints(v.constraints || '');
        setAdditionalContext(v.additionalContext || '');
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [projectId, selectProject]);

  const canUpdate = project?.permissions?.includes('project:update');
  const canGenerateVision =
    project?.permissions?.includes('vision:generate') ||
    project?.permissions?.includes('plan:generate') ||
    canUpdate;
  const canApproveVision =
    project?.permissions?.includes('vision:approve') ||
    project?.permissions?.includes('plan:approve') ||
    canUpdate;

  function applyVisionToForm(v = {}) {
    setProductVision(v.productVision || '');
    setProblemStatement(v.problemStatement || '');
    setTargetUsers(v.targetUsers || '');
    setBusinessGoals(v.businessGoals || '');
    setProjectScope(v.projectScope || '');
    setExpectedOutcomes(v.expectedOutcomes || '');
    setConstraints(v.constraints || '');
    setAdditionalContext(v.additionalContext || '');
  }

  async function handleGenerateVision(additionalPrompt = '') {
    setNotice(null);
    setError(null);
    setGeneratingVision(true);
    try {
      const res = await lifecycleService.generateProductVision(projectId, {
        additionalInput: additionalPrompt,
      });
      setProject((prev) => ({ ...prev, ...(res.project || {}) }));
      applyVisionToForm(res.vision || res.project?.vision || {});
      const refreshedProgress = await workflowService.getWorkflowProgress(projectId);
      setProgress(refreshedProgress);
      setAiModalOpen(false);
      setNotice({
        variant: 'success',
        message: 'Product vision draft generated with Gemini AI. Review, edit, and approve to proceed.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setGeneratingVision(false);
    }
  }

  async function handleApproveVision(action = 'approve', navigateNext = true) {
    setNotice(null);
    setError(null);
    setApprovingVision(true);
    try {
      await projectService.updateProjectVision(projectId, {
        name: name.trim(),
        description: description.trim(),
        productVision: productVision.trim(),
        problemStatement: problemStatement.trim(),
        targetUsers: targetUsers.trim(),
        businessGoals: businessGoals.trim(),
        projectScope: projectScope.trim(),
        expectedOutcomes: expectedOutcomes.trim(),
        constraints: constraints.trim(),
        additionalContext: additionalContext.trim(),
      });
      const res = await lifecycleService.approveProductVision(projectId, action);
      setProject((prev) => ({ ...prev, ...(res.project || {}) }));
      const refreshedProgress = await workflowService.getWorkflowProgress(projectId);
      setProgress(refreshedProgress);
      await refreshProjects();
      if (action === 'approve' && navigateNext) {
        navigate(`/projects/${projectId}/workflow/plan`);
        return;
      }
      setNotice({
        variant: 'success',
        message:
          action === 'approve'
            ? 'Product Vision approved.'
            : 'Requested revisions on Product Vision.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setApprovingVision(false);
    }
  }

  async function handleSave(e, goNext = false) {
    if (e) e.preventDefault();
    setNotice(null);
    setError(null);
    setSaving(true);
    try {
      const updated = await projectService.updateProjectVision(projectId, {
        name: name.trim(),
        description: description.trim(),
        productVision: productVision.trim(),
        problemStatement: problemStatement.trim(),
        targetUsers: targetUsers.trim(),
        businessGoals: businessGoals.trim(),
        projectScope: projectScope.trim(),
        expectedOutcomes: expectedOutcomes.trim(),
        constraints: constraints.trim(),
        additionalContext: additionalContext.trim(),
      });
      setProject((prev) => ({ ...prev, ...updated }));
      const refreshedProgress = await workflowService.getWorkflowProgress(projectId);
      setProgress(refreshedProgress);
      await refreshProjects();

      if (goNext) {
        navigate(`/projects/${projectId}/workflow/plan`);
      } else {
        setNotice({
          variant: 'success',
          message:
            refreshedProgress.counts?.epics > 0
              ? 'Product vision updated. Downstream artifacts were flagged for review.'
              : 'Product vision saved.',
        });
      }
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading project vision..." />
      </div>
    );
  }

  if (error && !project) {
    return <AlertBanner variant="error" message={error.message} details={error.details} />;
  }

  const visionApprovalStatus =
    project?.workflowMeta?.visionApprovalStatus ||
    progress?.stages?.find((s) => s.key === 'vision')?.status ||
    'in_progress';

  return (
    <div className="space-y-6">
      <StageHeader
        stageKey="vision"
        progress={progress}
        actions={
          <>
            {canGenerateVision ? (
              <button
                type="button"
                disabled={generatingVision}
                onClick={() => setAiModalOpen(true)}
                className="tw-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {generatingVision ? 'Generating Vision...' : 'AI Generate / Refine Vision'}
              </button>
            ) : null}
            <Link
              to={`/projects/${projectId}`}
              className="tw-btn-secondary inline-flex items-center gap-2 px-3.5 py-2.5 text-sm"
            >
              <Settings className="h-4 w-4" />
              Team &amp; Settings
            </Link>
          </>
        }
      />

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

      <form onSubmit={(e) => handleSave(e, false)} className="space-y-6">
        <section className="tw-card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vis-name" className="block text-sm font-medium text-[#B7C3CA]">
                Project Name *
              </label>
              <input
                id="vis-name"
                type="text"
                required
                minLength={3}
                maxLength={120}
                disabled={!canUpdate}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-desc" className="block text-sm font-medium text-[#B7C3CA]">
                Project Description *
              </label>
              <textarea
                id="vis-desc"
                rows={2}
                required
                minLength={10}
                maxLength={2000}
                disabled={!canUpdate}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vis-product" className="block text-sm font-medium text-[#B7C3CA]">
                Product Vision *
              </label>
              <textarea
                id="vis-product"
                rows={4}
                required
                minLength={10}
                maxLength={3000}
                disabled={!canUpdate}
                value={productVision}
                onChange={(e) => setProductVision(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-problem" className="block text-sm font-medium text-[#B7C3CA]">
                Problem Statement *
              </label>
              <textarea
                id="vis-problem"
                rows={4}
                required
                minLength={10}
                maxLength={3000}
                disabled={!canUpdate}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-users" className="block text-sm font-medium text-[#B7C3CA]">
                Target Users *
              </label>
              <textarea
                id="vis-users"
                rows={3}
                required
                minLength={3}
                maxLength={2000}
                disabled={!canUpdate}
                value={targetUsers}
                onChange={(e) => setTargetUsers(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-goals" className="block text-sm font-medium text-[#B7C3CA]">
                Business Goals *
              </label>
              <textarea
                id="vis-goals"
                rows={3}
                required
                minLength={5}
                maxLength={3000}
                disabled={!canUpdate}
                value={businessGoals}
                onChange={(e) => setBusinessGoals(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vis-scope" className="block text-sm font-medium text-[#B7C3CA]">
                Project Scope (optional)
              </label>
              <textarea
                id="vis-scope"
                rows={2}
                maxLength={3000}
                disabled={!canUpdate}
                value={projectScope}
                onChange={(e) => setProjectScope(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-outcomes" className="block text-sm font-medium text-[#B7C3CA]">
                Expected Outcomes (optional)
              </label>
              <textarea
                id="vis-outcomes"
                rows={2}
                maxLength={3000}
                disabled={!canUpdate}
                value={expectedOutcomes}
                onChange={(e) => setExpectedOutcomes(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-constraints" className="block text-sm font-medium text-[#B7C3CA]">
                Constraints (optional)
              </label>
              <textarea
                id="vis-constraints"
                rows={2}
                maxLength={3000}
                disabled={!canUpdate}
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vis-context" className="block text-sm font-medium text-[#B7C3CA]">
                Additional Context (optional)
              </label>
              <textarea
                id="vis-context"
                rows={2}
                maxLength={4000}
                disabled={!canUpdate}
                value={additionalContext}
                onChange={(e) => setAdditionalContext(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

        </section>
      </form>

      <ApprovalPanel
        title="Product Vision Sign-off"
        description="Save and approve the Product Vision before advancing to Stage 2: Project Planning."
        status={visionApprovalStatus}
        canApprove={canApproveVision}
        saving={saving}
        approving={approvingVision}
        onSaveDraft={canUpdate ? () => handleSave(null, false) : null}
        onApprove={() => handleApproveVision('approve', true)}
        onRequestChanges={() => handleApproveVision('changes_requested', false)}
        approveLabel="Approve Vision & Continue"
        disabledApproveReason={
          productVision.trim().length < 10 || problemStatement.trim().length < 10
            ? 'Fill in Product Vision and Problem Statement (min 10 chars) before approving.'
            : ''
        }
      />

      <PreviousNextNavigation projectId={projectId} currentStage="vision" />

      <AddInputModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        loading={generatingVision}
        title="Generate or Refine Product Vision with Gemini AI"
        subtitle="Optional: provide domain notes, target market nuances, or stakeholder expectations to shape the product vision."
        label="Additional Context / Business Goals (optional)"
        placeholder="e.g., Focus on clinic receptionists and outpatient doctors; HIPAA audit readiness..."
        submitLabel="Generate Product Vision"
        required={false}
        onSubmit={(text) => handleGenerateVision(text)}
      />
    </div>
  );
}
