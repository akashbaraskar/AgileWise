import { useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { REPORT_TYPE_OPTIONS } from '../../utils/constants';

export default function ProjectReportsSection({
  reports = [],
  canGenerate,
  canExport,
  busyAction,
  onGenerateReport,
  onExportCsv,
}) {
  const [reportType, setReportType] = useState('project_status');
  const [selectedReport, setSelectedReport] = useState(null);

  const previewReport = selectedReport || reports[0] || null;

  return (
    <div className="space-y-5">
      <section className="tw-card p-5 print:hidden">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
              <FileText className="h-5 w-5 text-[#EE703F]" />
              Project Reports &amp; Data Exports
            </h3>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Generate immutable historical snapshots for printing or export tabular datasets to CSV.
            </p>
          </div>

          {canExport ? (
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'tasks', label: 'Tasks CSV' },
                { key: 'stories', label: 'Stories CSV' },
                { key: 'workload', label: 'Workload CSV' },
                { key: 'risks', label: 'Risks CSV' },
              ].map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => onExportCsv(btn.key)}
                  className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px]"
                >
                  <Download className="h-3 w-3" />
                  {btn.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {canGenerate ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="tw-input px-3 py-2 text-xs font-semibold"
            >
              {REPORT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onGenerateReport(reportType)}
              className="tw-btn-primary px-4 py-2 text-xs disabled:opacity-60"
            >
              {busyAction === 'generate-report' ? 'Generating...' : 'Generate Report'}
            </button>
            {previewReport ? (
              <button
                type="button"
                onClick={() => window.print()}
                className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Preview
              </button>
            ) : null}
          </div>
        ) : null}

        {reports.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {reports.map((rep) => (
              <button
                key={rep._id}
                type="button"
                onClick={() => setSelectedReport(rep)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  previewReport?._id === rep._id
                    ? 'border-[#EE703F]/45 bg-[#EE703F]/14 text-[#F7966F]'
                    : 'border-white/12 bg-[#11171B] text-[#B7C3CA] hover:border-white/25'
                }`}
              >
                {rep.code}: {rep.title}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {previewReport ? (
        <section className="tw-card p-6 print:border-none print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-4 print:border-slate-200">
            <div>
              <span className="font-mono text-xs font-bold text-[#F7966F] print:text-indigo-700">
                {previewReport.code} · {previewReport.reportingPeriod?.label}
              </span>
              <h2 className="mt-1 text-xl font-bold text-[#F2F5F7] print:text-slate-900">{previewReport.title}</h2>
            </div>
            <span className="tw-tabular text-xs text-[#8796A0] print:text-slate-500">
              Generated {new Date(previewReport.createdAt).toLocaleString()}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#B7C3CA] print:text-slate-700">
            {previewReport.executiveSummary}
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-4 text-xs print:border-emerald-200 print:bg-emerald-50">
              <h4 className="font-bold text-[#77D9C1] print:text-emerald-900">Completed Work ({(previewReport.completedWork || []).length})</h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[#B7C3CA] print:text-emerald-900">
                {(previewReport.completedWork || []).slice(0, 12).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-4 text-xs print:border-amber-200 print:bg-amber-50">
              <h4 className="font-bold text-[#F2CA6B] print:text-amber-900">Pending Work ({(previewReport.pendingWork || []).length})</h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[#B7C3CA] print:text-amber-900">
                {(previewReport.pendingWork || []).slice(0, 12).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>

          {(previewReport.risksAndBlockers || []).length > 0 ? (
            <div className="mt-4 rounded-xl border border-[#E55B4D]/30 bg-[#E55B4D]/10 p-4 text-xs print:border-rose-200 print:bg-rose-50">
              <h4 className="font-bold text-[#F38074] print:text-rose-900">Active Risks &amp; Blockers</h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[#B7C3CA] print:text-rose-900">
                {previewReport.risksAndBlockers.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
