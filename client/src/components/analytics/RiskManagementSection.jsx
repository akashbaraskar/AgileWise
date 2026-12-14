import { useState } from 'react';
import { Check, Plus, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import {
  RISK_CATEGORY_OPTIONS,
  RISK_STATUS_CLASSES,
  RISK_STATUS_OPTIONS,
  TASK_PRIORITY_CLASSES,
} from '../../utils/constants';

export default function RiskManagementSection({
  risks = [],
  sprints = [],
  members = [],
  canManage,
  canGenerateAi,
  busyAction,
  onCreateRisk,
  onUpdateRisk,
  onDeleteRisk,
  onGenerateAiRisks,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('schedule_delay');
  const [severity, setSeverity] = useState('medium');
  const [likelihood, setLikelihood] = useState('medium');
  const [potentialImpact, setPotentialImpact] = useState('');
  const [recommendedMitigation, setRecommendedMitigation] = useState('');
  const [affectedSprintId, setAffectedSprintId] = useState('');
  const [ownerMemberId, setOwnerMemberId] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    const ok = await onCreateRisk({
      title: title.trim(),
      description: description.trim(),
      category,
      severity,
      likelihood,
      potentialImpact: potentialImpact.trim(),
      recommendedMitigation: recommendedMitigation.trim(),
      affectedSprintId: affectedSprintId || null,
      ownerMemberId: ownerMemberId || null,
    });
    if (ok) {
      setTitle('');
      setDescription('');
      setPotentialImpact('');
      setRecommendedMitigation('');
      setFormOpen(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="tw-card p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
              <ShieldAlert className="h-5 w-5 text-[#E55B4D]" />
              Project Risk Register ({risks.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#8796A0]">
              Track schedule, technical, dependency, security, and capacity risks. AI-generated risks remain clearly labeled until acknowledged.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {canGenerateAi ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={onGenerateAiRisks}
                className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {busyAction === 'generate-risks' ? 'Identifying Risks...' : 'Identify Risks with AI'}
              </button>
            ) : null}
            {canManage ? (
              <button
                type="button"
                onClick={() => setFormOpen((p) => !p)}
                className="tw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Risk
              </button>
            ) : null}
          </div>
        </div>

        {formOpen && canManage ? (
          <form onSubmit={handleCreate} className="tw-card-inset mt-4 grid gap-3 p-4 text-xs sm:grid-cols-3">
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Risk title..."
              className="tw-input px-3 py-2 sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="tw-input px-3 py-2"
            >
              {RISK_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <textarea
              rows={2}
              required
              minLength={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Risk description..."
              className="tw-input px-3 py-2 sm:col-span-3"
            />

            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="tw-input px-3 py-2"
            >
              <option value="low">Severity: Low</option>
              <option value="medium">Severity: Medium</option>
              <option value="high">Severity: High</option>
              <option value="critical">Severity: Critical</option>
            </select>
            <select
              value={likelihood}
              onChange={(e) => setLikelihood(e.target.value)}
              className="tw-input px-3 py-2"
            >
              <option value="low">Likelihood: Low</option>
              <option value="medium">Likelihood: Medium</option>
              <option value="high">Likelihood: High</option>
            </select>
            <select
              value={affectedSprintId}
              onChange={(e) => setAffectedSprintId(e.target.value)}
              className="tw-input px-3 py-2"
            >
              <option value="">Affected Sprint (Optional)</option>
              {sprints.map((sp) => (
                <option key={sp._id} value={sp._id}>
                  {sp.code}: {sp.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              minLength={5}
              value={potentialImpact}
              onChange={(e) => setPotentialImpact(e.target.value)}
              placeholder="Potential impact..."
              className="tw-input px-3 py-2 sm:col-span-2"
            />
            <select
              value={ownerMemberId}
              onChange={(e) => setOwnerMemberId(e.target.value)}
              className="tw-input px-3 py-2"
            >
              <option value="">Risk Owner (Optional)</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={recommendedMitigation}
              onChange={(e) => setRecommendedMitigation(e.target.value)}
              placeholder="Mitigation plan..."
              className="tw-input px-3 py-2 sm:col-span-2"
            />
            <button
              type="submit"
              className="tw-btn-primary px-4 py-2 font-semibold"
            >
              Save Risk
            </button>
          </form>
        ) : null}

        <div className="mt-4 space-y-3">
          {risks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/12 bg-[#11171B] p-6 text-center text-xs text-[#8796A0]">
              No risks registered yet. Add a project risk manually or click &ldquo;Identify Risks with AI&rdquo;.
            </p>
          ) : (
            risks.map((risk) => (
              <div key={risk._id} className="tw-card-inset p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-bold text-[#F2F5F7]">
                      {risk.code}
                    </span>
                    <span className="font-bold text-[#F2F5F7]">{risk.title}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        TASK_PRIORITY_CLASSES[risk.severity] || ''
                      }`}
                    >
                      {risk.severity} · likelihood: {risk.likelihood}
                    </span>
                    {risk.isAiSuggestionPendingReview ? (
                      <span className="rounded-full border border-[#EE703F]/35 bg-[#EE703F]/14 px-2 py-0.5 text-[10px] font-semibold text-[#F7966F]">
                        AI Suggestion (Pending Review)
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        RISK_STATUS_CLASSES[risk.status] || ''
                      }`}
                    >
                      {risk.status}
                    </span>
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => onDeleteRisk(risk._id)}
                        className="rounded p-1 text-[#8796A0] hover:bg-[#E55B4D]/15 hover:text-[#F38074]"
                        title="Delete risk"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="mt-1.5 text-[#B7C3CA]">{risk.description}</p>
                <p className="mt-1 text-[11px] text-[#8796A0]">
                  <strong className="text-[#B7C3CA]">Impact:</strong> {risk.potentialImpact}
                </p>
                {risk.recommendedMitigation ? (
                  <p className="mt-1 text-[11px] text-[#77D9C1]">
                    <strong>Mitigation:</strong> {risk.recommendedMitigation}
                  </p>
                ) : null}

                {canManage ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={risk.status}
                      onChange={(e) => onUpdateRisk(risk._id, { status: e.target.value })}
                      className="tw-input px-2.5 py-1 text-[11px] font-semibold"
                    >
                      {RISK_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Status: {opt.label}
                        </option>
                      ))}
                    </select>
                    {risk.isAiSuggestionPendingReview ? (
                      <button
                        type="button"
                        onClick={() => onUpdateRisk(risk._id, { acknowledgeAiSuggestion: true })}
                        className="tw-btn-mint inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                      >
                        <Check className="h-3 w-3" />
                        Acknowledge Risk
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
