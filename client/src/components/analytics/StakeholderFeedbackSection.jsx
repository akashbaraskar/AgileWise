import { useState } from 'react';
import { Bot, Check, MessageSquarePlus, Sparkles, X } from 'lucide-react';
import {
  FEEDBACK_CATEGORY_OPTIONS,
  FEEDBACK_STATUS_OPTIONS,
} from '../../utils/constants';

export default function StakeholderFeedbackSection({
  feedback = [],
  sprints = [],
  canSubmit,
  canManage,
  canAnalyze,
  busyAction,
  onCreateFeedback,
  onTriageFeedback,
  onAnalyzeFeedback,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('feature_request');
  const [targetType, setTargetType] = useState('project');
  const [targetId, setTargetId] = useState('');
  const [description, setDescription] = useState('');
  const [triageNoteMap, setTriageNoteMap] = useState({});

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onCreateFeedback({
      title: title.trim(),
      category,
      targetType,
      targetId: targetType === 'sprint' && targetId ? targetId : null,
      description: description.trim(),
    });
    if (ok) {
      setTitle('');
      setDescription('');
    }
  }

  return (
    <div className="space-y-4">
      {canSubmit ? (
        <section className="tw-card p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#F2F5F7]">
            <MessageSquarePlus className="h-5 w-5 text-[#EE703F]" />
            Submit Stakeholder &amp; Team Feedback
          </h3>
          <p className="mt-0.5 text-xs text-[#8796A0]">
            AI analyzes feedback for duplicate requests and matching requirements/stories, while backlog updates require Product Owner approval.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Feedback headline..."
              className="tw-input px-3 py-2 sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="tw-input px-3 py-2"
            >
              {FEEDBACK_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              className="tw-input px-3 py-2"
            >
              <option value="project">Target: Entire Project</option>
              <option value="sprint">Target: Specific Sprint</option>
            </select>

            {targetType === 'sprint' ? (
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="tw-input px-3 py-2 sm:col-span-2"
              >
                <option value="">Select Sprint...</option>
                {sprints.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code}: {sp.name}
                  </option>
                ))}
              </select>
            ) : null}

            <textarea
              rows={2}
              required
              minLength={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the requested change, bug report, or clarification..."
              className="tw-input px-3 py-2 sm:col-span-3"
            />
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="tw-btn-primary px-4 py-2 font-semibold"
              >
                Submit Feedback
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="tw-card p-5">
        <h3 className="text-sm font-bold text-[#F2F5F7]">
          Submitted Feedback Queue ({feedback.length})
        </h3>
        <div className="mt-3 space-y-3">
          {feedback.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/12 bg-[#11171B] p-6 text-center text-xs text-[#8796A0]">
              No stakeholder feedback submitted yet.
            </p>
          ) : (
            feedback.map((item) => (
              <div key={item._id} className="tw-card-inset p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#EE703F]/30 bg-[#EE703F]/14 px-2 py-0.5 font-mono font-bold text-[#F7966F]">
                      {item.code}
                    </span>
                    <span className="font-bold text-[#F2F5F7]">{item.title}</span>
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7C3CA]">
                      {item.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F2F5F7]">
                    {item.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="mt-1.5 text-[#B7C3CA]">{item.description}</p>
                <p className="mt-1 text-[11px] text-[#8796A0]">
                  Submitted by {item.authorId?.name || 'Member'} ({item.authorRole}) · Target:{' '}
                  {item.targetCode || item.targetType}
                </p>

                {item.aiTriage && item.aiTriage.decisionStatus !== 'not_analyzed' ? (
                  <div className="mt-3 rounded-xl border border-[#EE703F]/30 bg-[#231B18]/70 p-3 text-[11px]">
                    <div className="flex items-center justify-between gap-2 font-bold text-[#F7966F]">
                      <span className="flex items-center gap-1">
                        <Bot className="h-3.5 w-3.5" />
                        AI Feedback Triage Recommendation ({item.aiTriage.decisionStatus})
                      </span>
                      <span>Priority: {item.aiTriage.suggestedPriority}</span>
                    </div>
                    <p className="mt-1 text-[#B7C3CA]">{item.aiTriage.summary}</p>
                    <p className="mt-1 font-medium text-[#77D9C1]">
                      Suggested Action: {item.aiTriage.recommendedBacklogAction}
                    </p>
                    {(item.aiTriage.relatedRequirementCodes || []).length > 0 ? (
                      <p className="mt-1 text-[#8796A0]">
                        Related Reqs: {item.aiTriage.relatedRequirementCodes.join(', ')}
                      </p>
                    ) : null}
                    {(item.aiTriage.duplicateFeedbackCodes || []).length > 0 ? (
                      <p className="mt-0.5 text-[#F2CA6B]">
                        Potential Duplicates: {item.aiTriage.duplicateFeedbackCodes.join(', ')}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {canAnalyze ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => onAnalyzeFeedback(item._id)}
                      className="tw-btn-secondary inline-flex items-center gap-1 px-3 py-1 text-[11px] disabled:opacity-60"
                    >
                      <Sparkles className="h-3 w-3 text-[#EE703F]" />
                      {busyAction === `analyze-feedback-${item._id}` ? 'Analyzing...' : 'Analyze with AI'}
                    </button>
                  ) : null}

                  {canManage ? (
                    <>
                      <select
                        value={item.status}
                        onChange={(e) =>
                          onTriageFeedback(item._id, {
                            status: e.target.value,
                            triageNote: triageNoteMap[item._id] ?? item.triageNote ?? '',
                          })
                        }
                        className="tw-input px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {FEEDBACK_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            Status: {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={triageNoteMap[item._id] ?? item.triageNote ?? ''}
                        onChange={(e) =>
                          setTriageNoteMap((p) => ({ ...p, [item._id]: e.target.value }))
                        }
                        placeholder="PO triage note..."
                        className="tw-input min-w-[180px] flex-1 px-2.5 py-1 text-[11px]"
                      />
                      {item.aiTriage?.decisionStatus === 'pending_review' ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onTriageFeedback(item._id, { aiDecision: 'approved', status: 'accepted' })
                            }
                            className="tw-btn-mint inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                          >
                            <Check className="h-3 w-3" />
                            Accept AI Suggestion
                          </button>
                          <button
                            type="button"
                            onClick={() => onTriageFeedback(item._id, { aiDecision: 'dismissed' })}
                            className="tw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                          >
                            <X className="h-3 w-3" />
                            Dismiss AI
                          </button>
                        </>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
