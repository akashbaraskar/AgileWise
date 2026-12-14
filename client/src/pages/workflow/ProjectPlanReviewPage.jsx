import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  Cpu,
  Layers,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import StageHeader from '../../components/workflow/StageHeader';
import PreviousNextNavigation from '../../components/workflow/PreviousNextNavigation';
import { useProject } from '../../hooks/useProject';
import * as workflowService from '../../services/workflowService';
import {
  RISK_SEVERITY_CLASSES,
  TEAM_ROLE_CATEGORY_LABELS,
  TECH_CATEGORY_LABELS,
} from '../../utils/constants';

function linesToArray(text) {
  return String(text || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function arrayToLines(arr = []) {
  return (Array.isArray(arr) ? arr : []).join('\n');
}

export default function ProjectPlanReviewPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { activeProject, selectProject } = useProject();

  const [progress, setProgress] = useState(null);
  const [bundle, setBundle] = useState({ plan: null, team: null, technology: null });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const [busyAction, setBusyAction] = useState(null); // 'full' | sectionKey | 'approve' | 'save'
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [editingSection, setEditingSection] = useState(null);
  const [draft, setDraft] = useState(null);

  const [confirmState, setConfirmState] = useState(null); // { type: 'full' | 'section', section?: string }

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    async function fetchAll() {
      setLoading(true);
      setError(null);
      try {
        const [prog, planData] = await Promise.all([
          workflowService.getWorkflowProgress(projectId),
          workflowService.getProjectPlan(projectId),
        ]);
        if (!active) return;
        selectProject(projectId);
        setProgress(prog);
        setBundle(planData);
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

  const permissions = activeProject?._id === projectId ? activeProject.permissions || [] : [];
  const canGenerate = permissions.includes('plan:generate');
  const canUpdate = permissions.includes('plan:update');
  const canApprove = permissions.includes('plan:approve');

  const { plan, team, technology } = bundle;
  const isApproved = plan?.approvalStatus === 'approved';
  const hasEdits = Boolean(
    isApproved ||
      plan?.editedSections?.length > 0 ||
      team?.isEdited ||
      technology?.isEdited
  );

  async function handleGenerateFull(confirmOverwrite = false) {
    setConfirmState(null);
    setError(null);
    setNotice(null);
    setBusyAction('full');
    try {
      await workflowService.generateProjectPlan(projectId, { confirmOverwrite });
      setNotice({
        variant: 'success',
        message:
          'Complete AI Project Plan generated. Review the 9 sections below and approve to unlock Requirement Collection.',
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRegenerateSection(section, confirmOverwrite = false) {
    setConfirmState(null);
    setError(null);
    setNotice(null);
    setBusyAction(section);
    try {
      await workflowService.regenerateProjectPlanSection(projectId, {
        section,
        confirmOverwrite,
      });
      setNotice({
        variant: 'success',
        message: `Regenerated section "${section.replace('_', ' ')}".`,
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  function requestRegenerateFull() {
    if (!plan || !hasEdits) {
      handleGenerateFull(false);
    } else {
      setConfirmState({ type: 'full' });
    }
  }

  function requestRegenerateSection(section) {
    const sectionProtected =
      isApproved ||
      (plan?.editedSections || []).includes(section) ||
      (section === 'team_recommendation' && team?.isEdited) ||
      (section === 'technology_stack' && technology?.isEdited);

    if (!sectionProtected) {
      handleRegenerateSection(section, false);
    } else {
      setConfirmState({ type: 'section', section });
    }
  }

  async function handleApprovePlan(action = 'approve') {
    setError(null);
    setNotice(null);
    setBusyAction('approve');
    try {
      await workflowService.approveProjectPlan(projectId, action);
      setNotice({
        variant: action === 'approve' ? 'success' : 'info',
        message:
          action === 'approve'
            ? 'Project Plan approved! Requirement Collection is now unlocked.'
            : 'Project Plan marked for revision.',
      });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function saveSection(section, data) {
    setError(null);
    setNotice(null);
    setBusyAction('save');
    try {
      await workflowService.updateProjectPlanSection(projectId, { section, data });
      setEditingSection(null);
      setDraft(null);
      setNotice({ variant: 'success', message: 'Section changes saved to MongoDB.' });
      reload();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  function startEditSection(section) {
    setEditingSection(section);
    const v = plan.vision || {};
    if (section === 'product_vision') {
      setDraft({
        productVisionStatement: v.productVisionStatement || '',
        productObjectivesText: arrayToLines(v.productObjectives),
      });
    } else if (section === 'problem_solution') {
      setDraft({
        problemStatement: v.problemStatement || '',
        proposedSolution: v.proposedSolution || '',
      });
    } else if (section === 'target_users') {
      setDraft({
        targetUsers: v.targetUsers || '',
        userPersonas: (v.userPersonas || []).map((p) => ({ ...p })),
      });
    } else if (section === 'business_goals') {
      setDraft({
        businessGoalsText: arrayToLines(v.businessGoals),
      });
    } else if (section === 'scope_outcomes') {
      setDraft({
        projectScope: v.projectScope || '',
        expectedOutcomes: v.expectedOutcomes || '',
        outOfScopeText: arrayToLines(v.outOfScopeItems),
        assumptionsText: arrayToLines(v.keyAssumptions),
        constraintsText: arrayToLines(v.constraints),
      });
    } else if (section === 'team_recommendation') {
      setDraft({
        recommendedTeamSize: team?.recommendedTeamSize || 1,
        teamSizeRationale: team?.teamSizeRationale || '',
        roles: (team?.roles || []).map((r) => ({
          ...r,
          responsibilitiesText: arrayToLines(r.responsibilities),
          skillsText: arrayToLines(r.requiredSkills),
        })),
      });
    } else if (section === 'technology_stack') {
      setDraft({
        stackRationale: technology?.stackRationale || '',
        technologies: (technology?.technologies || []).map((t) => ({
          ...t,
          alternativesText: (t.alternatives || []).join(', '),
        })),
      });
    } else if (section === 'architecture') {
      const a = plan.architecture || {};
      setDraft({
        architectureStyle: a.architectureStyle || '',
        dataFlowOverview: a.dataFlowOverview || '',
        externalIntegrationsText: arrayToLines(a.externalIntegrations),
        securityText: arrayToLines(a.securityConsiderations),
        scalabilityText: arrayToLines(a.scalabilityConsiderations),
        majorModules: (a.majorModules || []).map((m) => ({ ...m })),
        systemComponents: (a.systemComponents || []).map((c) => ({ ...c })),
      });
    } else if (section === 'timeline_risks') {
      const t = plan.timeline || {};
      setDraft({
        estimatedDuration: t.estimatedDuration || '',
        assumptionsText: arrayToLines(t.assumptions),
        dependenciesText: arrayToLines(t.dependencies),
        phases: (t.phases || []).map((p) => ({ ...p })),
        milestones: (t.milestones || []).map((m) => ({ ...m })),
        technicalRisks: (t.technicalRisks || []).map((r) => ({ ...r })),
      });
    }
  }

  function renderSectionHeader(sectionKey, Icon, title, subtitle) {
    const isEdited =
      (plan?.editedSections || []).includes(sectionKey) ||
      (sectionKey === 'team_recommendation' && team?.isEdited) ||
      (sectionKey === 'technology_stack' && technology?.isEdited);
    const isBusy = busyAction === sectionKey;

    return (
      <div className="flex flex-col justify-between gap-2 border-b border-white/[0.08] pb-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-[#EE703F]" />
            <h2 className="text-base font-bold text-[#F2F5F7]">{title}</h2>
            {isEdited ? (
              <span className="rounded-full border border-[#67B8E3]/30 bg-[#67B8E3]/12 px-2 py-0.5 text-[10px] font-semibold text-[#8FD0F0]">
                Edited
              </span>
            ) : null}
          </div>
          {subtitle ? <p className="mt-0.5 text-xs text-[#8796A0]">{subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-2">
          {canUpdate && editingSection !== sectionKey ? (
            <button
              type="button"
              onClick={() => startEditSection(sectionKey)}
              className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
          ) : null}
          {canGenerate && editingSection !== sectionKey ? (
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => requestRegenerateSection(sectionKey)}
              className="tw-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
              {isBusy ? 'Regenerating...' : 'Regenerate Section'}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading AI Project Plan..." />
      </div>
    );
  }

  const vision = plan?.vision || {};
  const arch = plan?.architecture || {};
  const timeline = plan?.timeline || {};

  return (
    <div className="tw-animate-enter space-y-6">
      <StageHeader
        stageKey="plan"
        progress={progress}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {plan && canGenerate ? (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={requestRegenerateFull}
                className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${busyAction === 'full' ? 'animate-spin' : ''}`} />
                {busyAction === 'full' ? 'Regenerating Plan...' : 'Regenerate Complete Plan'}
              </button>
            ) : null}

            {plan && canApprove && !isApproved ? (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleApprovePlan('approve')}
                className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busyAction === 'approve' ? 'Approving...' : 'Approve Project Plan'}
              </button>
            ) : null}

            {plan && canApprove && isApproved ? (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleApprovePlan('reject')}
                className="tw-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                Revoke Approval
              </button>
            ) : null}

            <button
              type="button"
              disabled={!isApproved}
              onClick={() => navigate(`/projects/${projectId}/workflow/requirements`)}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue to Requirements
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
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

      {busyAction === 'full' ? (
        <div className="tw-card flex justify-center py-16">
          <Spinner size="lg" label="Generating complete AI Project Plan with Google Gemini..." />
        </div>
      ) : !plan ? (
        <EmptyState
          icon={Sparkles}
          title="No AI Project Plan Generated Yet"
          description="Let Gemini AI analyze this project's name and description to generate a Product Vision, Team Recommendation, Technology Stack, Architecture, and Timeline."
          action={
            canGenerate ? (
              <button
                type="button"
                onClick={() => handleGenerateFull(false)}
                className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                Generate Project Plan with AI
              </button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-6">
          {/* 1. Product Vision */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('product_vision', Compass, '1. Product Vision', 'Core product vision statement and measurable objectives')}
            {editingSection === 'product_vision' && draft ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#B7C3CA]">
                    Product Vision Statement
                  </label>
                  <textarea
                    rows={3}
                    value={draft.productVisionStatement}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, productVisionStatement: e.target.value }))
                    }
                    className="tw-input mt-1 w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#B7C3CA]">
                    Product Objectives (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={draft.productObjectivesText}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, productObjectivesText: e.target.value }))
                    }
                    className="tw-input mt-1 w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'save'}
                    onClick={() =>
                      saveSection('product_vision', {
                        productVisionStatement: draft.productVisionStatement.trim(),
                        productObjectives: linesToArray(draft.productObjectivesText),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="rounded-xl border border-[#EE703F]/25 bg-[#EE703F]/8 p-4 text-sm leading-relaxed text-[#F2F5F7]">
                  {vision.productVisionStatement}
                </p>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
                    Product Objectives
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#B7C3CA]">
                    {(vision.productObjectives || []).map((obj, i) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          {/* 2. Problem and Solution */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('problem_solution', AlertTriangle, '2. Problem and Solution', 'Pain points addressed and proposed product solution')}
            {editingSection === 'problem_solution' && draft ? (
              <div className="space-y-3">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Problem Statement
                    </label>
                    <textarea
                      rows={4}
                      value={draft.problemStatement}
                      onChange={(e) => setDraft((d) => ({ ...d, problemStatement: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Proposed Solution
                    </label>
                    <textarea
                      rows={4}
                      value={draft.proposedSolution}
                      onChange={(e) => setDraft((d) => ({ ...d, proposedSolution: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('problem_solution', {
                        problemStatement: draft.problemStatement.trim(),
                        proposedSolution: draft.proposedSolution.trim(),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="tw-card-inset p-4">
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">Problem Statement</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#E3EAEE]">
                    {vision.problemStatement}
                  </p>
                </div>
                <div className="tw-card-inset p-4">
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">Proposed Solution</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#E3EAEE]">
                    {vision.proposedSolution}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 3. Target Users */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('target_users', Users, '3. Target Users & Personas', 'Primary user groups and persona profiles')}
            {editingSection === 'target_users' && draft ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#B7C3CA]">Target Users</label>
                  <textarea
                    rows={2}
                    value={draft.targetUsers}
                    onChange={(e) => setDraft((d) => ({ ...d, targetUsers: e.target.value }))}
                    className="tw-input mt-1 w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#B7C3CA]">User Personas</p>
                  {draft.userPersonas.map((p, idx) => (
                    <div key={idx} className="tw-card-inset grid gap-2 p-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={p.name}
                        placeholder="Persona Name"
                        onChange={(e) => {
                          const next = [...draft.userPersonas];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setDraft((d) => ({ ...d, userPersonas: next }));
                        }}
                        className="tw-input px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={p.role}
                        placeholder="Role"
                        onChange={(e) => {
                          const next = [...draft.userPersonas];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setDraft((d) => ({ ...d, userPersonas: next }));
                        }}
                        className="tw-input px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={p.goals}
                        placeholder="Primary Goals"
                        onChange={(e) => {
                          const next = [...draft.userPersonas];
                          next[idx] = { ...next[idx], goals: e.target.value };
                          setDraft((d) => ({ ...d, userPersonas: next }));
                        }}
                        className="tw-input px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('target_users', {
                        targetUsers: draft.targetUsers.trim(),
                        userPersonas: draft.userPersonas,
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#B7C3CA]">{vision.targetUsers}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(vision.userPersonas || []).map((p, idx) => (
                    <div key={idx} className="tw-card-inset p-4">
                      <p className="text-sm font-bold text-[#F2F5F7]">{p.name}</p>
                      <p className="text-xs font-semibold text-[#77D9C1]">{p.role}</p>
                      <p className="mt-2 text-xs text-[#B7C3CA]">
                        <strong className="text-[#F2F5F7]">Goals:</strong> {p.goals}
                      </p>
                      {p.painPoints ? (
                        <p className="mt-1 text-xs text-[#8796A0]">
                          <strong className="text-[#B7C3CA]">Pain Points:</strong> {p.painPoints}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 4. Business Goals */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('business_goals', Target, '4. Business Goals', 'Strategic value drivers and business outcomes')}
            {editingSection === 'business_goals' && draft ? (
              <div className="space-y-3">
                <textarea
                  rows={4}
                  value={draft.businessGoalsText}
                  onChange={(e) => setDraft({ businessGoalsText: e.target.value })}
                  className="tw-input w-full px-3 py-2 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('business_goals', {
                        businessGoals: linesToArray(draft.businessGoalsText),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {(vision.businessGoals || []).map((goal, idx) => (
                  <li
                    key={idx}
                    className="tw-card-inset flex items-start gap-2 px-3.5 py-2.5 text-sm text-[#E3EAEE]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5ECBB0]" />
                    <span>{goal}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 5. Scope and Outcomes */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('scope_outcomes', Layers, '5. Scope, Outcomes & AI Assumptions', 'Boundaries, expected deliverables, constraints, and explicitly labeled AI assumptions')}
            {editingSection === 'scope_outcomes' && draft ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">Project Scope</label>
                    <textarea
                      rows={3}
                      value={draft.projectScope}
                      onChange={(e) => setDraft((d) => ({ ...d, projectScope: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">Expected Outcomes</label>
                    <textarea
                      rows={3}
                      value={draft.expectedOutcomes}
                      onChange={(e) => setDraft((d) => ({ ...d, expectedOutcomes: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">Out-of-Scope (one per line)</label>
                    <textarea
                      rows={3}
                      value={draft.outOfScopeText}
                      onChange={(e) => setDraft((d) => ({ ...d, outOfScopeText: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">Key Assumptions (one per line)</label>
                    <textarea
                      rows={3}
                      value={draft.assumptionsText}
                      onChange={(e) => setDraft((d) => ({ ...d, assumptionsText: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#B7C3CA]">Constraints (one per line)</label>
                  <textarea
                    rows={2}
                    value={draft.constraintsText}
                    onChange={(e) => setDraft((d) => ({ ...d, constraintsText: e.target.value }))}
                    className="tw-input mt-1 w-full px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('scope_outcomes', {
                        projectScope: draft.projectScope.trim(),
                        expectedOutcomes: draft.expectedOutcomes.trim(),
                        outOfScopeItems: linesToArray(draft.outOfScopeText),
                        keyAssumptions: linesToArray(draft.assumptionsText),
                        constraints: linesToArray(draft.constraintsText),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">In-Scope</p>
                  <p className="mt-1 text-sm text-[#E3EAEE]">{vision.projectScope}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">Expected Outcomes</p>
                  <p className="mt-1 text-sm text-[#E3EAEE]">{vision.expectedOutcomes}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">Out of Scope</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#B7C3CA]">
                    {(vision.outOfScopeItems || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-3">
                  <p className="text-xs font-semibold uppercase text-[#F4D078]">
                    AI Assumptions &amp; Constraints
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#F4D078]/90">
                    {(vision.keyAssumptions || []).map((a, i) => (
                      <li key={`a-${i}`}>{a}</li>
                    ))}
                    {(vision.constraints || []).map((c, i) => (
                      <li key={`c-${i}`} className="text-[#B7C3CA]">
                        Constraint: {c}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          {/* 6. Team Recommendation */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader(
              'team_recommendation',
              Users,
              `6. Team Recommendation (${team?.recommendedTeamSize || 0} Members)`,
              'Right-sized roles, headcount, responsibilities, and skills based on project complexity'
            )}
            {editingSection === 'team_recommendation' && draft ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">Team Size</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draft.recommendedTeamSize}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, recommendedTeamSize: Number(e.target.value) }))
                      }
                      className="tw-input tw-tabular mt-1 w-full px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Team Size Rationale
                    </label>
                    <textarea
                      rows={2}
                      value={draft.teamSizeRationale}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, teamSizeRationale: e.target.value }))
                      }
                      className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  {draft.roles.map((r, idx) => (
                    <div key={idx} className="tw-card-inset grid gap-2 p-3 sm:grid-cols-4">
                      <input
                        type="text"
                        value={r.roleName}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], roleName: e.target.value };
                          setDraft((d) => ({ ...d, roles: next }));
                        }}
                        className="tw-input px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={r.count}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], count: Number(e.target.value) };
                          setDraft((d) => ({ ...d, roles: next }));
                        }}
                        className="tw-input tw-tabular px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={r.responsibilitiesText}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], responsibilitiesText: e.target.value };
                          setDraft((d) => ({ ...d, roles: next }));
                        }}
                        placeholder="Responsibilities (1 per line)"
                        className="tw-input px-2.5 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={r.skillsText}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], skillsText: e.target.value };
                          setDraft((d) => ({ ...d, roles: next }));
                        }}
                        placeholder="Skills (1 per line)"
                        className="tw-input px-2.5 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('team_recommendation', {
                        recommendedTeamSize: Number(draft.recommendedTeamSize),
                        teamSizeRationale: draft.teamSizeRationale.trim(),
                        roles: draft.roles.map((r) => ({
                          roleName: r.roleName.trim(),
                          category: r.category,
                          count: Number(r.count),
                          responsibilities: linesToArray(r.responsibilitiesText),
                          requiredSkills: linesToArray(r.skillsText),
                        })),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="tw-card-inset p-3.5 text-sm text-[#B7C3CA]">
                  <strong className="text-[#F2F5F7]">Why this team size fits:</strong>{' '}
                  {team?.teamSizeRationale}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(team?.roles || []).map((role, idx) => (
                    <div key={idx} className="tw-card-inset p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#F2F5F7]">{role.roleName}</span>
                        <span className="tw-tabular rounded-full border border-[#EE703F]/30 bg-[#EE703F]/12 px-2.5 py-0.5 text-xs font-bold text-[#F69B78]">
                          &times;{role.count}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[#8796A0]">
                        {TEAM_ROLE_CATEGORY_LABELS[role.category] || role.category}
                      </p>
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[#B7C3CA]">
                        {(role.responsibilities || []).map((resp, i) => (
                          <li key={i}>{resp}</li>
                        ))}
                      </ul>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {(role.requiredSkills || []).map((sk, i) => (
                          <span
                            key={i}
                            className="rounded border border-white/10 bg-[#171E23] px-1.5 py-0.5 text-[10px] font-medium text-[#B7C3CA]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 7. Technology Stack */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader(
              'technology_stack',
              Cpu,
              '7. Technology Stack Recommendation',
              'Domain-tailored technologies chosen for scalability, cost, and maintainability'
            )}
            {editingSection === 'technology_stack' && draft ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#B7C3CA]">
                    Stack Rationale
                  </label>
                  <textarea
                    rows={2}
                    value={draft.stackRationale}
                    onChange={(e) => setDraft((d) => ({ ...d, stackRationale: e.target.value }))}
                    className="tw-input mt-1 w-full px-3 py-2 text-xs"
                  />
                </div>
                {draft.technologies.map((tech, idx) => (
                  <div key={idx} className="tw-card-inset grid gap-2 p-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={tech.technologyName}
                      onChange={(e) => {
                        const next = [...draft.technologies];
                        next[idx] = { ...next[idx], technologyName: e.target.value };
                        setDraft((d) => ({ ...d, technologies: next }));
                      }}
                      className="tw-input px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={tech.purpose}
                      onChange={(e) => {
                        const next = [...draft.technologies];
                        next[idx] = { ...next[idx], purpose: e.target.value };
                        setDraft((d) => ({ ...d, technologies: next }));
                      }}
                      className="tw-input px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={tech.suitabilityReason}
                      onChange={(e) => {
                        const next = [...draft.technologies];
                        next[idx] = { ...next[idx], suitabilityReason: e.target.value };
                        setDraft((d) => ({ ...d, technologies: next }));
                      }}
                      className="tw-input px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('technology_stack', {
                        stackRationale: draft.stackRationale.trim(),
                        technologies: draft.technologies.map((t) => ({
                          category: t.category,
                          technologyName: t.technologyName.trim(),
                          purpose: t.purpose.trim(),
                          suitabilityReason: t.suitabilityReason.trim(),
                          alternatives: String(t.alternativesText || '')
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="tw-card-inset p-3.5 text-sm text-[#B7C3CA]">
                  {technology?.stackRationale}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(technology?.technologies || []).map((tech, idx) => (
                    <div key={idx} className="tw-card-inset p-4">
                      <span className="rounded border border-[#67B8E3]/30 bg-[#67B8E3]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#8FD0F0]">
                        {TECH_CATEGORY_LABELS[tech.category] || tech.category}
                      </span>
                      <p className="mt-2 text-sm font-bold text-[#F2F5F7]">{tech.technologyName}</p>
                      <p className="mt-1 text-xs text-[#B7C3CA]">{tech.purpose}</p>
                      <p className="mt-1.5 text-xs text-[#8796A0]">
                        <strong className="text-[#B7C3CA]">Why suitable:</strong> {tech.suitabilityReason}
                      </p>
                      {tech.alternatives?.length > 0 ? (
                        <p className="mt-1.5 text-[11px] text-[#66757F]">
                          Alternatives: {tech.alternatives.join(', ')}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 8. Architecture */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('architecture', ShieldCheck, '8. Architecture Recommendation', 'Architecture style, modules, components, data flow, security & scalability')}
            {editingSection === 'architecture' && draft ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Architecture Style
                    </label>
                    <input
                      type="text"
                      value={draft.architectureStyle}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, architectureStyle: e.target.value }))
                      }
                      className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Data Flow Overview
                    </label>
                    <textarea
                      rows={2}
                      value={draft.dataFlowOverview}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, dataFlowOverview: e.target.value }))
                      }
                      className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Security Considerations (1 per line)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.securityText}
                      onChange={(e) => setDraft((d) => ({ ...d, securityText: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Scalability Considerations (1 per line)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.scalabilityText}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, scalabilityText: e.target.value }))
                      }
                      className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('architecture', {
                        architectureStyle: draft.architectureStyle.trim(),
                        dataFlowOverview: draft.dataFlowOverview.trim(),
                        majorModules: draft.majorModules,
                        systemComponents: draft.systemComponents,
                        externalIntegrations: linesToArray(draft.externalIntegrationsText),
                        securityConsiderations: linesToArray(draft.securityText),
                        scalabilityConsiderations: linesToArray(draft.scalabilityText),
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-[#8796A0]">Style:</span>
                  <span className="rounded-lg border border-[#5ECBB0]/30 bg-[#5ECBB0]/12 px-3 py-1 text-sm font-bold text-[#77D9C1]">
                    {arch.architectureStyle}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#B7C3CA]">{arch.dataFlowOverview}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">Major Modules</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-[#B7C3CA]">
                      {(arch.majorModules || []).map((m, i) => (
                        <li key={i}>
                          <strong className="text-[#F2F5F7]">{m.name}:</strong> {m.responsibility}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">System Components</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-[#B7C3CA]">
                      {(arch.systemComponents || []).map((c, i) => (
                        <li key={i}>
                          <strong className="text-[#F2F5F7]">{c.name}:</strong> {c.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">Security</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                      {(arch.securityConsiderations || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">Scalability</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                      {(arch.scalabilityConsiderations || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 9. Timeline and Risks */}
          <section className="tw-card space-y-4 p-6">
            {renderSectionHeader('timeline_risks', CalendarClock, '9. Timeline, Milestones & Technical Risks', 'Estimated development schedule, phases, risks, and dependencies')}
            {editingSection === 'timeline_risks' && draft ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Estimated Duration
                    </label>
                    <input
                      type="text"
                      value={draft.estimatedDuration}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, estimatedDuration: e.target.value }))
                      }
                      className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#B7C3CA]">
                      Timeline Assumptions (1 per line)
                    </label>
                    <textarea
                      rows={2}
                      value={draft.assumptionsText}
                      onChange={(e) => setDraft((d) => ({ ...d, assumptionsText: e.target.value }))}
                      className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSection(null)}
                    className="tw-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveSection('timeline_risks', {
                        estimatedDuration: draft.estimatedDuration.trim(),
                        assumptions: linesToArray(draft.assumptionsText),
                        dependencies: linesToArray(draft.dependenciesText),
                        phases: draft.phases,
                        milestones: draft.milestones,
                        technicalRisks: draft.technicalRisks,
                      })
                    }
                    className="tw-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                  >
                    Save Section
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="tw-tabular rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/12 px-3.5 py-1.5 text-sm font-bold text-[#F69B78]">
                    Estimated Duration: {timeline.estimatedDuration}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">Development Phases</p>
                    <ul className="mt-2 space-y-2 text-xs">
                      {(timeline.phases || []).map((ph, i) => (
                        <li key={i} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                          <span className="font-bold text-[#F2F5F7]">{ph.phaseName}</span> (
                          {ph.duration}) — <span className="text-[#8796A0]">{ph.focus}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="tw-card-inset p-4">
                    <p className="text-xs font-semibold uppercase text-[#8796A0]">Milestones</p>
                    <ul className="mt-2 space-y-2 text-xs">
                      {(timeline.milestones || []).map((ms, i) => (
                        <li key={i} className="rounded-lg border border-white/[0.06] bg-[#171E23] p-2">
                          <span className="font-bold text-[#F2F5F7]">{ms.name}</span> (
                          {ms.targetWeek}) — <span className="text-[#8796A0]">{ms.deliverables}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase text-[#8796A0]">Technical Risks</p>
                  {(timeline.technicalRisks || []).map((rk, i) => (
                    <div
                      key={i}
                      className="tw-card-inset flex flex-col justify-between gap-2 p-3 text-xs sm:flex-row sm:items-center"
                    >
                      <div>
                        <span className="font-semibold text-[#F2F5F7]">{rk.risk}</span>
                        <p className="mt-0.5 text-[#8796A0]">Mitigation: {rk.mitigation}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          RISK_SEVERITY_CLASSES[rk.severity] || RISK_SEVERITY_CLASSES.medium
                        }`}
                      >
                        {rk.severity}
                      </span>
                    </div>
                  ))}
                </div>

                {timeline.assumptions?.length > 0 ? (
                  <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-3 text-xs text-[#F4D078]">
                    <strong>Estimation Assumptions:</strong> {timeline.assumptions.join(' · ')}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>
      )}

      <PreviousNextNavigation
        projectId={projectId}
        currentStage="plan"
        disableNext={!isApproved}
      />

      {confirmState ? (
        <ConfirmModal
          isOpen={Boolean(confirmState)}
          onClose={() => setConfirmState(null)}
          onConfirm={() =>
            confirmState.type === 'full'
              ? handleGenerateFull(true)
              : handleRegenerateSection(confirmState.section, true)
          }
          variant="danger"
          title={
            confirmState.type === 'full'
              ? 'Overwrite Edited or Approved Project Plan?'
              : 'Overwrite Edited or Approved Section?'
          }
          message="This will replace developer-edited or approved content with new Gemini AI output and flag downstream artifacts for review."
          confirmLabel="Confirm Regenerate"
        />
      ) : null}
    </div>
  );
}
