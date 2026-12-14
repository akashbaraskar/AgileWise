import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Info,
  Pencil,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRIORITY_OPTIONS } from '../utils/constants';
import {
  PriorityBadge,
  RequirementTypeBadge,
} from './RequirementBadges';

const SEVERITY_BADGES = {
  high: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  medium: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  low: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
};

const REVIEW_STATUS_BADGES = {
  pending: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  approved: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  rejected: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export default function AiAnalysisResults({
  analysis,
  projectId,
  canReview = false,
  onReviewItem,
}) {
  const [typeTab, setTypeTab] = useState('all');
  const [editingIndex, setEditingIndex] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [processingIndex, setProcessingIndex] = useState(null);

  if (!analysis || !analysis.parsedOutput) return null;

  const output = analysis.parsedOutput;
  const extracted = output.requirements || [];
  const functionalCount = extracted.filter((r) => r.type === 'functional').length;
  const nfrCount = extracted.filter((r) => r.type === 'non_functional').length;

  const filteredExtracted = extracted.filter((item) => {
    if (typeTab === 'all') return true;
    return item.type === typeTab;
  });

  const score = Math.round(output.completeness?.score ?? 0);
  const scoreBarColor =
    score >= 80 ? 'bg-[#5ECBB0]' : score >= 50 ? 'bg-[#E8B84B]' : 'bg-[#E55B4D]';

  function startEdit(item, idx) {
    setEditingIndex(idx);
    setEditDraft({
      title: item.title,
      description: item.description,
      type: item.type,
      priority: item.priority,
    });
  }

  async function handleAction(idx, action, overrides = {}) {
    if (!onReviewItem) return;
    setProcessingIndex(idx);
    try {
      await onReviewItem({
        index: idx,
        action,
        ...overrides,
      });
      setEditingIndex(null);
      setEditDraft(null);
    } finally {
      setProcessingIndex(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Overview Grid: Summary + Completeness + Classification */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="tw-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#F2F5F7]">AI Analysis Summary</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-0.5 text-xs font-medium text-[#F7966F]">
              <Cpu className="h-3.5 w-3.5" />
              {analysis.modelName}
            </span>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B7C3CA]">{output.summary}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
            <span className="text-xs font-medium text-[#8796A0]">Classification:</span>
            <RequirementTypeBadge requirementType={output.classification?.primaryType} />
            <PriorityBadge priority={output.suggestedPriority?.moscow} />
            {(output.classification?.nfrCategories || []).map((cat) => (
              <span
                key={cat}
                className="rounded-md border border-[#9CA8FF]/30 bg-[#9CA8FF]/12 px-2 py-0.5 text-xs font-medium text-[#B8C2FF]"
              >
                {cat}
              </span>
            ))}
          </div>
          {output.suggestedPriority?.rationale ? (
            <p className="mt-2 text-xs text-[#8796A0]">
              <span className="font-semibold text-[#B7C3CA]">Priority Rationale:</span>{' '}
              {output.suggestedPriority.rationale}
            </p>
          ) : null}
        </div>

        {/* Completeness Assessment */}
        <div className="tw-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F2F5F7]">Completeness</h2>
            <span className="tw-tabular text-2xl font-bold text-[#F2F5F7]">{score}%</span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div className={`h-full rounded-full transition-all duration-300 ${scoreBarColor}`} style={{ width: `${score}%` }} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#B7C3CA]">
            {output.completeness?.explanation}
          </p>
          <p className="tw-card-inset mt-3 flex items-start gap-1.5 p-2.5 text-[11px] text-[#8796A0]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#67B8E3]" />
            <span>
              AI-generated scores and confidence estimates require human verification before backlog
              approval.
            </span>
          </p>
        </div>
      </div>

      {/* Extracted Requirements with Human Review & Approval */}
      <section className="tw-card p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#F2F5F7]">
              Extracted Requirements ({extracted.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Items remain pending review until explicitly edited, approved, or rejected by an
              authorized reviewer.
            </p>
          </div>

          <div className="tw-pill-group inline-flex text-xs font-medium">
            <button
              type="button"
              onClick={() => setTypeTab('all')}
              className={`rounded-full px-3 py-1 transition ${
                typeTab === 'all' ? 'bg-[#EE703F] text-white font-semibold' : 'text-[#8796A0] hover:text-[#F2F5F7]'
              }`}
            >
              All ({extracted.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeTab('functional')}
              className={`rounded-full px-3 py-1 transition ${
                typeTab === 'functional'
                  ? 'bg-[#EE703F] text-white font-semibold'
                  : 'text-[#8796A0] hover:text-[#F2F5F7]'
              }`}
            >
              Functional ({functionalCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeTab('non_functional')}
              className={`rounded-full px-3 py-1 transition ${
                typeTab === 'non_functional'
                  ? 'bg-[#EE703F] text-white font-semibold'
                  : 'text-[#8796A0] hover:text-[#F2F5F7]'
              }`}
            >
              Non-Functional ({nfrCount})
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredExtracted.map((item) => {
            const idx = item.index ?? extracted.indexOf(item);
            const isEditing = editingIndex === idx;
            const isBusy = processingIndex === idx;
            const reviewStatus = item.reviewStatus || 'pending';
            const confidencePct = Math.round((item.confidence ?? 0) * 100);

            return (
              <div
                key={idx}
                className="tw-card-inset p-4 transition"
              >
                {isEditing && editDraft ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#B7C3CA]">Title</label>
                        <input
                          type="text"
                          value={editDraft.title}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, title: e.target.value }))
                          }
                          className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">Type</label>
                          <select
                            value={editDraft.type}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, type: e.target.value }))
                            }
                            className="tw-input mt-1 w-full px-2 py-1.5 text-xs"
                          >
                            <option value="functional">Functional</option>
                            <option value="non_functional">Non-Functional</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#B7C3CA]">
                            Priority
                          </label>
                          <select
                            value={editDraft.priority}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, priority: e.target.value }))
                            }
                            className="tw-input mt-1 w-full px-2 py-1.5 text-xs"
                          >
                            {PRIORITY_OPTIONS.filter((p) => p.value !== 'unset').map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B7C3CA]">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft.description}
                        onChange={(e) =>
                          setEditDraft((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className="tw-input mt-1 w-full px-3 py-1.5 text-sm"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIndex(null);
                          setEditDraft(null);
                        }}
                        className="tw-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(idx, 'approve', editDraft)}
                        className="tw-btn-mint inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isBusy ? 'Approving...' : 'Save & Approve to Backlog'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <RequirementTypeBadge requirementType={item.type} />
                        <PriorityBadge priority={item.priority} />
                        {item.nfrCategory ? (
                          <span className="rounded-md border border-[#9CA8FF]/30 bg-[#9CA8FF]/12 px-2 py-0.5 text-[11px] font-medium text-[#B8C2FF]">
                            {item.nfrCategory}
                          </span>
                        ) : null}
                        <span className="tw-tabular rounded-md border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#B7C3CA]">
                          AI confidence: {confidencePct}%
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                            REVIEW_STATUS_BADGES[reviewStatus] || REVIEW_STATUS_BADGES.pending
                          }`}
                        >
                          {reviewStatus === 'pending' ? 'Pending Review' : reviewStatus}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-[#F2F5F7]">{item.title}</h3>
                      <p className="text-sm text-[#B7C3CA]">{item.description}</p>
                      <p className="rounded-lg border border-white/[0.07] bg-[#0E1316]/70 px-3 py-2 text-xs italic text-[#8796A0]">
                        Source excerpt: &ldquo;{item.sourceText}&rdquo;
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {reviewStatus === 'approved' && item.approvedRequirementId ? (
                        <Link
                          to={`/projects/${projectId}/requirements/${item.approvedRequirementId}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-3 py-1.5 text-xs font-semibold text-[#77D9C1] hover:bg-[#5ECBB0]/22"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> View Approved Req
                        </Link>
                      ) : canReview && reviewStatus !== 'approved' ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(item, idx)}
                            className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(idx, 'approve')}
                            className="tw-btn-mint inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                          {reviewStatus !== 'rejected' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(idx, 'reject')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E55B4D]/35 bg-[#E55B4D]/12 px-2.5 py-1.5 text-xs font-medium text-[#F38074] hover:bg-[#E55B4D]/20 disabled:opacity-60"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Ambiguities, Missing Information, and Clarification Questions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="tw-card p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <AlertTriangle className="h-4 w-4 text-[#E8B84B]" />
            Detected Ambiguities ({output.ambiguities?.length || 0})
          </h2>
          {!output.ambiguities || output.ambiguities.length === 0 ? (
            <p className="mt-3 text-sm text-[#8796A0]">
              No major ambiguities flagged in this stakeholder input.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {output.ambiguities.map((amb, i) => (
                <div key={i} className="tw-card-inset p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F2F5F7]">
                      &ldquo;{amb.statement}&rdquo;
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase ${
                        SEVERITY_BADGES[amb.severity] || SEVERITY_BADGES.medium
                      }`}
                    >
                      {amb.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#B7C3CA]">{amb.reason}</p>
                  <p className="mt-2 text-xs font-medium text-[#F7966F]">
                    Ask: {amb.clarificationQuestion}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="tw-card p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <ShieldAlert className="h-4 w-4 text-[#E55B4D]" />
              Missing Information ({output.missingInformation?.length || 0})
            </h2>
            {!output.missingInformation || output.missingInformation.length === 0 ? (
              <p className="mt-3 text-sm text-[#8796A0]">No critical gaps detected.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {output.missingInformation.map((gap, i) => (
                  <li key={i} className="tw-card-inset px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-[#F2F5F7]">{gap.area}</p>
                    <p className="mt-0.5 text-xs text-[#B7C3CA]">{gap.details}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="tw-card p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <HelpCircle className="h-4 w-4 text-[#67B8E3]" />
              Clarification Questions ({output.clarificationQuestions?.length || 0})
            </h2>
            {!output.clarificationQuestions || output.clarificationQuestions.length === 0 ? (
              <p className="mt-3 text-sm text-[#8796A0]">No additional questions generated.</p>
            ) : (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#B7C3CA]">
                {output.clarificationQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      {/* Run Audit Metadata */}
      <div className="tw-card flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#8796A0]">
        <span>
          Run ID: <code className="font-mono text-[#B7C3CA]">{analysis._id}</code> &middot; Triggered
          by <strong className="text-[#F2F5F7]">{analysis.triggeredBy?.name || 'User'}</strong>
        </span>
        <span className="tw-tabular">
          Latency: <strong className="text-[#F2F5F7]">{analysis.latencyMs} ms</strong> &middot;{' '}
          {new Date(analysis.createdAt).toLocaleString()}
        </span>
      </div>
    </div>
  );
}
