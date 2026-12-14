import { useEffect, useState } from 'react';
import {
  Download,
  FileText,
  History,
  Printer,
  RefreshCw,
} from 'lucide-react';
import Modal from '../Modal';
import Spinner from '../Spinner';
import AlertBanner from '../AlertBanner';
import {
  SimpleBarChartCard,
  SimpleLineChartCard,
  SimplePieChartCard,
} from '../workflow/StageChartsGrid';
import * as lifecycleService from '../../services/lifecycleService';

export default function KanbanProjectReportModal({
  isOpen,
  onClose,
  projectId,
  sprintId,
  canGenerate = true,
}) {
  const [report, setReport] = useState(null);
  const [historicalReports, setHistoricalReports] = useState([]);
  const [selectedHistoricalId, setSelectedHistoricalId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!isOpen || !sprintId) return;
    let active = true;
    async function load() {
      setError(null);
      try {
        const res = await lifecycleService.getKanbanProjectReport(projectId, sprintId);
        if (!active) return;
        setReport(res);
        setHistoricalReports(res.historicalReports || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to build Kanban project report.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isOpen, projectId, sprintId]);

  async function handleSaveReportSnapshot() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await lifecycleService.generateKanbanProjectReport(projectId, sprintId);
      setReport(res.report);
      setHistoricalReports(res.historicalReports || []);
      setNotice('Saved official Sprint Development & Kanban Report snapshot.');
    } catch (err) {
      setError(err.message || 'Failed to save report.');
    } finally {
      setSaving(false);
    }
  }

  function handleSelectHistorical(id) {
    setSelectedHistoricalId(id);
    if (!id) return;
    const found = historicalReports.find((r) => r._id === id);
    if (found?.metricsSnapshot) {
      setReport(found.metricsSnapshot);
    }
  }

  function handlePrintOrPdf() {
    window.print();
  }

  if (!isOpen) return null;

  const ps = report?.projectSummary || {};
  const ds = report?.developmentSummary || {};
  const tp = report?.taskPerformance || {};
  const sp = report?.sprintPerformance || {};
  const va = report?.visualAnalytics || {};
  const ts = report?.technicalSummary || {};
  const ib = report?.issuesAndBlockers || {};
  const fs = report?.finalSummary || {};

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Kanban Development & Project Report"
      subtitle={ps.projectName ? `${ps.projectName} · ${ps.sprintCode} (${ps.sprintName})` : 'Generated directly from live database state'}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-6">
        {/* Report Toolbar */}
        <div className="tw-card-inset flex flex-wrap items-center justify-between gap-3 p-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {historicalReports.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <History className="h-4 w-4 text-[#8796A0]" />
                <select
                  value={selectedHistoricalId}
                  onChange={(e) => handleSelectHistorical(e.target.value)}
                  className="tw-input px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="">Live Current Snapshot</option>
                  {historicalReports.map((hr) => (
                    <option key={hr._id} value={hr._id}>
                      {hr.code} — {new Date(hr.createdAt).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canGenerate ? (
              <button
                type="button"
                disabled={saving || loading}
                onClick={handleSaveReportSnapshot}
                className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${saving ? 'animate-spin' : ''}`} />
                {saving ? 'Saving Snapshot...' : 'Save Report Snapshot'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={handlePrintOrPdf}
              className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Report
            </button>
            <button
              type="button"
              onClick={handlePrintOrPdf}
              className="tw-btn-mint inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
          </div>
        </div>

        {notice ? <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} /> : null}
        {error ? <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} /> : null}

        {loading || !report ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" label="Compiling live project & Kanban report..." />
          </div>
        ) : (
          <div className="space-y-6 text-sm text-[#B7C3CA] print:text-slate-800">
            <div className="flex flex-wrap items-center justify-between border-b border-white/[0.08] pb-3 print:border-slate-200">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-bold text-[#F2F5F7] print:text-slate-900">
                  <FileText className="h-5 w-5 text-[#EE703F]" />
                  {ps.projectName} — {ps.sprintCode} Delivery Report
                </h2>
                <p className="tw-tabular text-xs text-[#8796A0]">
                  Generated: {report.generatedAt ? new Date(report.generatedAt).toLocaleString() : 'N/A'} · Duration: {ps.sprintDuration || 'Not Available'}
                </p>
              </div>
              <span className="rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-3 py-1 text-xs font-bold text-[#77D9C1]">
                QA Readiness: {fs.qaReadiness || 'Not Available'}
              </span>
            </div>

            {/* A. Project & Sprint Summary */}
            <section className="space-y-2">
              <h3 className="text-base font-bold text-[#F2F5F7] print:text-slate-900">A. Project &amp; Sprint Summary</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  ['Total Tasks', ps.totalTasks ?? 0],
                  ['Completed', ps.completedTasks ?? 0],
                  ['In Progress', ps.inProgressTasks ?? 0],
                  ['Pending', ps.pendingTasks ?? 0],
                  ['Blocked', ps.blockedTasks ?? 0],
                ].map(([k, v]) => (
                  <div key={k} className="tw-card-inset p-3">
                    <p className="text-xs text-[#8796A0]">{k}</p>
                    <p className="tw-tabular mt-0.5 text-lg font-bold text-[#F2F5F7]">{v}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* B. Development Summary */}
            <section className="space-y-2">
              <h3 className="text-base font-bold text-[#F2F5F7] print:text-slate-900">B. Development Summary</h3>
              <div className="grid gap-2.5 sm:grid-cols-5">
                {[
                  ['Frontend', ds.frontendStatus],
                  ['Backend', ds.backendStatus],
                  ['Database', ds.databaseStatus],
                  ['Authentication', ds.authenticationStatus],
                  ['API Integration', ds.apiIntegrationStatus],
                ].map(([label, val]) => (
                  <div key={label} className="tw-card-inset p-3">
                    <p className="text-xs font-medium text-[#8796A0]">{label}</p>
                    <p className="mt-0.5 font-semibold capitalize text-[#F2F5F7]">
                      {val || 'Not Available'}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* C & D. Task Performance & Sprint Performance */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-base font-bold text-[#F2F5F7] print:text-slate-900">C. Developer Task Performance</h3>
                {tp.tasksByDeveloper?.length > 0 ? (
                  <div className="tw-card-inset overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/[0.03] text-[#8796A0]">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Developer</th>
                          <th className="px-3 py-2 font-semibold">Total</th>
                          <th className="px-3 py-2 font-semibold">Done</th>
                          <th className="px-3 py-2 font-semibold">Blocked</th>
                          <th className="px-3 py-2 font-semibold">Est / Act Hrs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {tp.tasksByDeveloper.map((dev) => (
                          <tr key={dev.email}>
                            <td className="px-3 py-2 font-medium text-[#F2F5F7]">{dev.name}</td>
                            <td className="tw-tabular px-3 py-2">{dev.totalTasks}</td>
                            <td className="tw-tabular px-3 py-2 font-semibold text-[#77D9C1]">{dev.completedTasks}</td>
                            <td className="tw-tabular px-3 py-2 text-[#F38074]">{dev.blockedTasks}</td>
                            <td className="tw-tabular px-3 py-2">{dev.estimatedHours}h / {dev.actualHours}h</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-[#8796A0]">Not Available</p>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-[#F2F5F7] print:text-slate-900">D. Sprint Performance Metrics</h3>
                <div className="tw-card-inset grid grid-cols-2 gap-3 p-4 text-xs">
                  <div>
                    <p className="text-[#8796A0]">Planned Story Points</p>
                    <p className="tw-tabular text-base font-bold text-[#F2F5F7]">{sp.plannedStoryPoints ?? 0} pts</p>
                  </div>
                  <div>
                    <p className="text-[#8796A0]">Completed Story Points</p>
                    <p className="tw-tabular text-base font-bold text-[#77D9C1]">{sp.completedStoryPoints ?? 0} pts</p>
                  </div>
                  <div>
                    <p className="text-[#8796A0]">Remaining Story Points</p>
                    <p className="tw-tabular text-base font-bold text-[#F2CA6B]">{sp.remainingStoryPoints ?? 0} pts</p>
                  </div>
                  <div>
                    <p className="text-[#8796A0]">Sprint Completion Rate</p>
                    <p className="tw-tabular text-base font-bold text-[#F7966F]">{sp.sprintCompletionPercent ?? 0}%</p>
                  </div>
                </div>
              </div>
            </section>

            {/* E. Real Visual Analytics */}
            <section className="space-y-3">
              <h3 className="text-base font-bold text-[#F2F5F7] print:text-slate-900">E. Visual Delivery Analytics</h3>
              <div className="grid gap-5 lg:grid-cols-2">
                <SimpleBarChartCard
                  title="Task Status Distribution"
                  subtitle="Tasks across all 7 Kanban columns"
                  data={va.taskStatusDistribution || []}
                  series={[{ key: 'count', label: 'Tasks', color: '#EE703F' }]}
                />
                <SimpleBarChartCard
                  title="Developer Workload Distribution"
                  subtitle="Assigned hours and completed vs active tasks per member"
                  data={va.developerWorkloadDistribution || []}
                  series={[
                    { key: 'completed', label: 'Done', color: '#77D9C1' },
                    { key: 'active', label: 'Active', color: '#EE703F' },
                  ]}
                />
                <SimplePieChartCard
                  title="Sprint Completion Chart"
                  subtitle="Completed vs remaining sprint tasks"
                  data={va.sprintCompletionChart || []}
                />
                <SimpleBarChartCard
                  title="Task Priority Distribution"
                  subtitle="Critical, High, Medium, and Low task breakdown"
                  data={va.taskPriorityDistribution || []}
                  series={[{ key: 'count', label: 'Tasks', color: '#E8B84B' }]}
                />
                <SimpleBarChartCard
                  title="Planned vs Completed Story Points"
                  subtitle="Committed sprint points compared against finished delivery"
                  data={va.plannedVsCompletedPoints || []}
                  series={[
                    { key: 'planned', label: 'Planned', color: '#66757F' },
                    { key: 'completed', label: 'Completed', color: '#77D9C1' },
                  ]}
                />
                <SimpleLineChartCard
                  title="Sprint Burndown Trend"
                  subtitle="Recorded daily sprint snapshots"
                  data={va.sprintBurndown || []}
                  xKey="day"
                  series={[
                    { key: 'remainingPoints', label: 'Remaining Pts', color: '#E55B4D' },
                    { key: 'completedPoints', label: 'Completed Pts', color: '#77D9C1' },
                  ]}
                  emptyMessage="Burndown history not yet captured for this sprint (Not Available)."
                />
              </div>
            </section>

            {/* F, G, H. Technical Summary, Issues & Blockers, Final Summary */}
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="tw-card-inset space-y-2 p-4 text-xs">
                <h3 className="text-sm font-bold text-[#F2F5F7]">F. Technical Summary</h3>
                <p><strong className="text-[#F2F5F7]">Build Status:</strong> {ts.buildStatus}</p>
                <p><strong className="text-[#F2F5F7]">Code Review:</strong> {ts.codeReviewStatus}</p>
                <p><strong className="text-[#F2F5F7]">Git Initialized:</strong> {ts.gitInitialized ? 'Yes' : 'No'}</p>
                <p><strong className="text-[#F2F5F7]">Completed Modules:</strong> {ts.completedModules?.length || 0}</p>
              </div>

              <div className="tw-card-inset space-y-2 p-4 text-xs">
                <h3 className="text-sm font-bold text-[#F2F5F7]">G. Issues &amp; Blockers</h3>
                <p><strong className="text-[#F2F5F7]">Open Bugs:</strong> {ib.openBugs?.length || 0}</p>
                <p><strong className="text-[#F2F5F7]">Blocked Tasks:</strong> {ib.blockedTasks?.length || 0}</p>
                <p><strong className="text-[#F2F5F7]">Overdue Tasks:</strong> {ib.overdueTasks?.length || 0}</p>
                <p><strong className="text-[#F2F5F7]">Unresolved Dependencies:</strong> {ib.unresolvedDependencies?.length || 0}</p>
              </div>

              <div className="tw-card-inset space-y-2 p-4 text-xs">
                <h3 className="text-sm font-bold text-[#F2F5F7]">H. Final Summary</h3>
                <p><strong className="text-[#F2F5F7]">Overall Progress:</strong> {fs.overallDevelopmentProgressPercent ?? 0}%</p>
                <p><strong className="text-[#F2F5F7]">QA Readiness:</strong> {fs.qaReadiness}</p>
                {(fs.recommendedNextActions || []).length > 0 ? (
                  <ul className="list-disc space-y-0.5 pl-4 text-[#B7C3CA]">
                    {fs.recommendedNextActions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          </div>
        )}
      </div>
    </Modal>
  );
}
