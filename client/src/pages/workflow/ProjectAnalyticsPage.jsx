import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Camera, Filter, Kanban } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import AiInsightsAndForecastPanel from '../../components/analytics/AiInsightsAndForecastPanel';
import AnalyticsSummaryAndHealth from '../../components/analytics/AnalyticsSummaryAndHealth';
import ProjectReportsSection from '../../components/analytics/ProjectReportsSection';
import RiskManagementSection from '../../components/analytics/RiskManagementSection';
import {
  CumulativeFlowChart,
  ProjectBurnupChart,
  SprintBurndownChart,
  SprintVelocityChart,
  TaskDistributionCharts,
} from '../../components/analytics/SprintAnalyticsCharts';
import StakeholderFeedbackSection from '../../components/analytics/StakeholderFeedbackSection';
import {
  RequirementCoverageSection,
  TeamAnalyticsSection,
} from '../../components/analytics/TeamAndCoverageSections';
import { useProject } from '../../hooks/useProject';
import * as analyticsService from '../../services/analyticsService';
import {
  TASK_CATEGORY_OPTIONS,
  TASK_EXECUTION_STATUS_LABELS,
  TASK_PRIORITY_OPTIONS,
} from '../../utils/constants';

const TABS = [
  { id: 'overview', label: '1. Project Overview' },
  { id: 'sprint-analytics', label: '2. Sprint Analytics' },
  { id: 'team-analytics', label: '3. Team Analytics' },
  { id: 'coverage', label: '4. Requirement Coverage' },
  { id: 'ai-insights', label: '5. AI Insights' },
  { id: 'risks', label: '6. Risk Management' },
  { id: 'feedback', label: '7. Stakeholder Feedback' },
  { id: 'reports', label: '8. Reports' },
];

export default function ProjectAnalyticsPage() {
  const { projectId } = useParams();
  const { activeProject, selectProject } = useProject();

  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [risks, setRisks] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [reports, setReports] = useState([]);

  const [filters, setFilters] = useState({
    preset: 'entire_project',
    sprintId: '',
    epicId: '',
    assigneeId: '',
    category: '',
    priority: '',
    mvpScope: '',
    startDate: '',
    endDate: '',
  });
  const [drilldownStatus, setDrilldownStatus] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const permissions = useMemo(
    () =>
      activeProject?._id === projectId
        ? activeProject.permissions || activeProject.myPermissions || []
        : [],
    [activeProject, projectId]
  );
  const canAnalyzeProject = permissions.includes('project:analyze');
  const canApproveRecs = permissions.includes('recommendation:approve');
  const canManageRisks = permissions.includes('risk:manage');
  const canGenerateRisks = permissions.includes('risk:generate');
  const canSubmitFeedback = permissions.includes('feedback:create');
  const canManageFeedback = permissions.includes('feedback:manage');
  const canAnalyzeFeedback = permissions.includes('feedback:analyze');
  const canGenerateReports = permissions.includes('report:generate');
  const canExport = permissions.includes('analytics:export');

  const fetchAll = useCallback(
    async (activeFilters) => {
      const [, overviewData, risksRes, fbRes, repRes] = await Promise.all([
        selectProject(projectId),
        analyticsService.getDashboardOverview(projectId, activeFilters),
        analyticsService.listRisks(projectId).catch(() => ({ risks: [] })),
        analyticsService.listFeedback(projectId).catch(() => ({ feedback: [] })),
        analyticsService.listReports(projectId).catch(() => ({ reports: [] })),
      ]);
      return { overviewData, risksRes, fbRes, repRes };
    },
    [projectId, selectProject]
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetchAll(filters);
        if (cancelled) return;
        setAnalytics(res.overviewData);
        setRisks(res.risksRes.risks || []);
        setFeedback(res.fbRes.feedback || []);
        setReports(res.repRes.reports || []);
      } catch (err) {
        if (!cancelled) {
          setError({ message: err.message, details: err.details || [] });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [fetchAll, filters]);

  async function refreshDashboard(overrideFilters = filters) {
    setError(null);
    try {
      const res = await fetchAll(overrideFilters);
      setAnalytics(res.overviewData);
      setRisks(res.risksRes.risks || []);
      setFeedback(res.fbRes.feedback || []);
      setReports(res.repRes.reports || []);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  function handleChartFilterClick(kind, key) {
    if (kind === 'status') {
      setDrilldownStatus((prev) => (prev === key ? '' : key));
    } else if (kind === 'priority') {
      setFilters((p) => ({ ...p, priority: p.priority === key ? '' : key }));
    } else if (kind === 'category') {
      setFilters((p) => ({ ...p, category: p.category === key ? '' : key }));
    }
  }

  async function handleCaptureSnapshot() {
    setBusyAction('snapshot');
    setError(null);
    try {
      await analyticsService.captureSnapshot(projectId, filters.sprintId || null);
      await refreshDashboard();
      setNotice({ variant: 'success', message: 'Daily analytics snapshot recorded for today.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAnalyzeProject() {
    setBusyAction('analyze-project');
    setError(null);
    try {
      await analyticsService.analyzeProject(projectId);
      await refreshDashboard();
      setNotice({ variant: 'success', message: 'AI Project Analysis & Forecast generated.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDecideRecommendation(analysisId, recId, decision) {
    setError(null);
    try {
      await analyticsService.decideRecommendation(projectId, analysisId, recId, { decision });
      await refreshDashboard();
      setNotice({ variant: 'info', message: `AI recommendation ${decision}.` });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleCreateRisk(payload) {
    setError(null);
    try {
      await analyticsService.createRisk(projectId, payload);
      await refreshDashboard();
      return true;
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      return false;
    }
  }

  async function handleUpdateRisk(riskId, payload) {
    setError(null);
    try {
      await analyticsService.updateRisk(projectId, riskId, payload);
      await refreshDashboard();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleDeleteRisk(riskId) {
    setError(null);
    try {
      await analyticsService.deleteRisk(projectId, riskId);
      await refreshDashboard();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleGenerateAiRisks() {
    setBusyAction('generate-risks');
    setError(null);
    try {
      await analyticsService.generateAiRisks(projectId);
      await refreshDashboard();
      setNotice({
        variant: 'success',
        message: 'AI risk recommendations generated as pending suggestions.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateFeedback(payload) {
    setError(null);
    try {
      await analyticsService.createFeedback(projectId, payload);
      await refreshDashboard();
      setNotice({ variant: 'success', message: 'Feedback submitted cleanly.' });
      return true;
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      return false;
    }
  }

  async function handleTriageFeedback(feedbackId, payload) {
    setError(null);
    try {
      await analyticsService.triageFeedback(projectId, feedbackId, payload);
      await refreshDashboard();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleAnalyzeFeedback(feedbackId) {
    setBusyAction(`analyze-feedback-${feedbackId}`);
    setError(null);
    try {
      await analyticsService.analyzeFeedback(projectId, feedbackId);
      await refreshDashboard();
      setNotice({ variant: 'success', message: 'AI feedback analysis ready for PO review.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerateReport(reportType) {
    setBusyAction('generate-report');
    setError(null);
    try {
      await analyticsService.generateReport(projectId, {
        reportType,
        sprintId: filters.sprintId || null,
        preset: filters.preset,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
      });
      await refreshDashboard();
      setNotice({ variant: 'success', message: 'Report archived and ready for print preview.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExportCsv(dataset) {
    setError(null);
    try {
      const blob = await analyticsService.exportAnalyticsCsv(projectId, {
        dataset,
        sprintId: filters.sprintId || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agilewise-${dataset}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  if (loading && !analytics) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Project Analytics & Forecasts..." />
      </div>
    );
  }

  const drilldownTasks = (analytics?.filteredTasks || []).filter(
    (t) => !drilldownStatus || t.executionStatus === drilldownStatus
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center print:hidden">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#F7966F]">
            Analytics &amp; Monitoring
          </span>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight text-[#F2F5F7]">
            <BarChart3 className="h-6 w-6 text-[#EE703F]" />
            Dashboard &amp; Project Analytics
          </h1>
          <p className="mt-1 text-sm text-[#8796A0]">
            Real-time delivery telemetry, burndown/burnup trends, measured velocity, deterministic health scoring, risk tracking, and AI forecasts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleCaptureSnapshot}
            className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <Camera className="h-3.5 w-3.5 text-[#77D9C1]" />
            {busyAction === 'snapshot' ? 'Saving...' : 'Capture Today Snapshot'}
          </button>
          <Link
            to={`/projects/${projectId}/development`}
            className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <Kanban className="h-3.5 w-3.5 text-[#EE703F]" />
            Development &amp; Kanban
          </Link>
        </div>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Analytics Request Failed"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}
      {notice ? (
        <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />
      ) : null}

      {/* Global Filters */}
      <section className="tw-card p-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-[#B7C3CA]">
            <Filter className="h-3.5 w-3.5 text-[#EE703F]" />
            Filters:
          </span>

          <select
            value={filters.preset}
            onChange={(e) => setFilters((p) => ({ ...p, preset: e.target.value, sprintId: '' }))}
            className="tw-input px-2.5 py-1.5 font-medium"
          >
            <option value="entire_project">Entire Project (Lifetime)</option>
            <option value="current_sprint">Current Active Sprint</option>
            <option value="previous_sprint">Previous Completed Sprint</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="custom">Custom Date Range</option>
          </select>

          <select
            value={filters.sprintId}
            onChange={(e) => setFilters((p) => ({ ...p, sprintId: e.target.value, preset: 'entire_project' }))}
            className="tw-input px-2.5 py-1.5 font-medium"
          >
            <option value="">All Sprints</option>
            {(analytics?.filterOptions?.sprints || []).map((s) => (
              <option key={s._id} value={s._id}>
                {s.code}: {s.name}
              </option>
            ))}
          </select>

          <select
            value={filters.epicId}
            onChange={(e) => setFilters((p) => ({ ...p, epicId: e.target.value }))}
            className="tw-input px-2.5 py-1.5"
          >
            <option value="">All Epics</option>
            {(analytics?.filterOptions?.epics || []).map((ep) => (
              <option key={ep._id} value={ep._id}>
                {ep.code}: {ep.title}
              </option>
            ))}
          </select>

          <select
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
            className="tw-input px-2.5 py-1.5"
          >
            <option value="">All Categories</option>
            {TASK_CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={filters.priority}
            onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))}
            className="tw-input px-2.5 py-1.5"
          >
            <option value="">All Priorities</option>
            {TASK_PRIORITY_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={filters.mvpScope}
            onChange={(e) => setFilters((p) => ({ ...p, mvpScope: e.target.value }))}
            className="tw-input px-2.5 py-1.5"
          >
            <option value="">All Scopes</option>
            <option value="mvp">MVP</option>
            <option value="post_mvp">Post-MVP</option>
            <option value="future_scope">Future Scope</option>
          </select>

          {filters.preset === 'custom' ? (
            <>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
                className="tw-input px-2 py-1 text-xs"
              />
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
                className="tw-input px-2 py-1 text-xs"
              />
            </>
          ) : null}
        </div>
      </section>

      {/* 8-Tab Navigation (Ternwind Segmented Pills) */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3 print:hidden">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-[#EE703F] text-white shadow-[0_4px_14px_-4px_rgba(238,112,63,0.5)]'
                : 'border border-white/10 bg-[#171E23] text-[#8796A0] hover:border-white/20 hover:text-[#F2F5F7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {!analytics ? (
        <EmptyState
          icon={BarChart3}
          title="Analytics Initializing"
          description="Create requirements, stories, or sprints to populate project analytics."
        />
      ) : activeTab === 'overview' ? (
        <AnalyticsSummaryAndHealth
          summary={analytics.summary}
          progress={analytics.progress}
          health={analytics.health}
          forecast={analytics.forecast}
        />
      ) : activeTab === 'sprint-analytics' ? (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <SprintBurndownChart burndown={analytics.burndown} />
            <ProjectBurnupChart burnup={analytics.burnup} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <SprintVelocityChart velocity={analytics.velocity} />
            <CumulativeFlowChart cfd={analytics.cumulativeFlow} />
          </div>
          <TaskDistributionCharts
            distributions={analytics.distributions}
            onFilterSelect={handleChartFilterClick}
          />

          {analytics.filteredTasks.length > 0 ? (
            <section className="tw-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F2F5F7]">
                  Filtered Task Drilldown ({drilldownTasks.length})
                  {drilldownStatus ? ` · Status: ${TASK_EXECUTION_STATUS_LABELS[drilldownStatus]}` : ''}
                </h3>
                {drilldownStatus ? (
                  <button
                    type="button"
                    onClick={() => setDrilldownStatus('')}
                    className="text-xs font-semibold text-[#F7966F] hover:text-[#EE703F]"
                  >
                    Clear Status Drilldown
                  </button>
                ) : null}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {drilldownTasks.slice(0, 12).map((t) => (
                  <div key={t._id} className="tw-card-inset p-3 text-xs">
                    <div className="flex items-center justify-between font-mono font-bold text-[#F7966F]">
                      <span>{t.code}</span>
                      <span className="text-[#8796A0]">{t.executionStatus}</span>
                    </div>
                    <p className="mt-1 font-semibold text-[#F2F5F7]">{t.title}</p>
                    <p className="tw-tabular mt-0.5 text-[11px] text-[#8796A0]">
                      {t.assigneeId?.name || 'Unassigned'} · {t.actualHours || 0}/{t.estimatedHours}h
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : activeTab === 'team-analytics' ? (
        <TeamAnalyticsSection teamWorkload={analytics.teamWorkload} />
      ) : activeTab === 'coverage' ? (
        <RequirementCoverageSection coverage={analytics.requirementCoverage} />
      ) : activeTab === 'ai-insights' ? (
        <AiInsightsAndForecastPanel
          analysis={analytics.latestAnalysis}
          analysisHistory={analytics.analysisHistory}
          canAnalyze={canAnalyzeProject}
          canApproveRecs={canApproveRecs}
          busyAction={busyAction}
          onAnalyzeProject={handleAnalyzeProject}
          onDecideRecommendation={handleDecideRecommendation}
        />
      ) : activeTab === 'risks' ? (
        <RiskManagementSection
          risks={risks}
          sprints={analytics.filterOptions?.sprints || []}
          members={analytics.filterOptions?.members || []}
          canManage={canManageRisks}
          canGenerateAi={canGenerateRisks}
          busyAction={busyAction}
          onCreateRisk={handleCreateRisk}
          onUpdateRisk={handleUpdateRisk}
          onDeleteRisk={handleDeleteRisk}
          onGenerateAiRisks={handleGenerateAiRisks}
        />
      ) : activeTab === 'feedback' ? (
        <StakeholderFeedbackSection
          feedback={feedback}
          sprints={analytics.filterOptions?.sprints || []}
          canSubmit={canSubmitFeedback}
          canManage={canManageFeedback}
          canAnalyze={canAnalyzeFeedback}
          busyAction={busyAction}
          onCreateFeedback={handleCreateFeedback}
          onTriageFeedback={handleTriageFeedback}
          onAnalyzeFeedback={handleAnalyzeFeedback}
        />
      ) : (
        <ProjectReportsSection
          reports={reports}
          canGenerate={canGenerateReports}
          canExport={canExport}
          busyAction={busyAction}
          onGenerateReport={handleGenerateReport}
          onExportCsv={handleExportCsv}
        />
      )}
    </div>
  );
}
