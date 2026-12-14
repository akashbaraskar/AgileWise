import { useState } from 'react';
import { Bot, MessageSquarePlus, Sparkles } from 'lucide-react';
import RoleBadge from '../RoleBadge';

const ASSESSMENT_BADGES = {
  achieved: 'border-[#5ECBB0]/35 bg-[#5ECBB0]/15 text-[#77D9C1]',
  partially_achieved: 'border-[#E8B84B]/35 bg-[#E8B84B]/15 text-[#F2CA6B]',
  not_achieved: 'border-[#E55B4D]/35 bg-[#E55B4D]/15 text-[#F38074]',
};

const ASSESSMENT_LABELS = {
  achieved: 'Goal Achieved',
  partially_achieved: 'Goal Partially Achieved',
  not_achieved: 'Goal Not Achieved',
};

export default function SprintReviewPanel({
  sprint,
  sprintReview,
  canGenerateReview,
  canSubmitFeedback,
  busyAction,
  onGenerateReview,
  onSubmitFeedback,
}) {
  const [sentiment, setSentiment] = useState('positive');
  const [feedback, setFeedback] = useState('');
  const [actionSuggestion, setActionSuggestion] = useState('');

  async function handleFeedbackSubmit(e) {
    e.preventDefault();
    if (!feedback.trim()) return;
    const ok = await onSubmitFeedback({
      sentiment,
      feedback: feedback.trim(),
      actionSuggestion: actionSuggestion.trim(),
    });
    if (ok) {
      setFeedback('');
      setActionSuggestion('');
    }
  }

  return (
    <section className="tw-card p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
            <Bot className="h-4 w-4 text-[#EE703F]" />
            AI Sprint Review &amp; Retrospective ({sprint?.code})
          </h2>
          <p className="mt-0.5 text-xs text-[#8796A0]">
            AI summarizes factual delivery outcomes, carryover items, and retrospective action items, combined with team feedback.
          </p>
        </div>

        {canGenerateReview ? (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onGenerateReview}
            className="tw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {busyAction === 'review'
              ? 'Generating Review...'
              : sprintReview
                ? 'Refresh AI Sprint Review'
                : 'Generate AI Sprint Review'}
          </button>
        ) : null}
      </div>

      {sprintReview ? (
        <div className="mt-4 space-y-4">
          <div className="tw-card-inset p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                  ASSESSMENT_BADGES[sprintReview.goalAssessment] || ''
                }`}
              >
                {ASSESSMENT_LABELS[sprintReview.goalAssessment] || sprintReview.goalAssessment}
              </span>
              <span className="tw-tabular text-[11px] text-[#8796A0]">
                Generated {new Date(sprintReview.updatedAt || sprintReview.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#B7C3CA]">{sprintReview.summary}</p>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 p-3.5">
              <h3 className="text-xs font-bold text-[#77D9C1]">Key Achievements</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                {(sprintReview.achievements || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#E8B84B]/30 bg-[#E8B84B]/10 p-3.5">
              <h3 className="text-xs font-bold text-[#F2CA6B]">Incomplete &amp; Carryover Work</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                {(sprintReview.incompleteWorkSummary || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/10 p-3.5">
              <h3 className="text-xs font-bold text-[#F7966F]">Carryover Recommendations</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                {(sprintReview.carryoverRecommendations || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="tw-card-inset p-3.5">
              <h3 className="text-xs font-bold text-[#F2F5F7]">What Went Well</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                {(sprintReview.retrospectiveInsights?.wentWell || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="tw-card-inset p-3.5">
              <h3 className="text-xs font-bold text-[#F2F5F7]">Needs Improvement</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#B7C3CA]">
                {(sprintReview.retrospectiveInsights?.needsImprovement || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="tw-card-inset p-3.5">
              <h3 className="text-xs font-bold text-[#F2F5F7]">Retrospective Action Items</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#B7C3CA]">
                {(sprintReview.retrospectiveInsights?.actionItems || []).map((item, idx) => (
                  <li key={idx} className="rounded-lg border border-white/[0.07] bg-[#171E23] p-2">
                    <p className="font-semibold text-[#F2F5F7]">{item.title}</p>
                    <p className="text-[11px] text-[#8796A0]">
                      Owner: {item.ownerRole} · Priority: {item.priority}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8796A0]">
              Team Retrospective Feedback ({(sprintReview.developerFeedback || []).length})
            </h3>

            {(sprintReview.developerFeedback || []).length > 0 ? (
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {sprintReview.developerFeedback.map((fb) => (
                  <div
                    key={fb._id}
                    className="tw-card-inset p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#F2F5F7]">{fb.authorName}</span>
                        {fb.authorRole ? <RoleBadge role={fb.authorRole} /> : null}
                      </div>
                      <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7C3CA]">
                        {fb.sentiment}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#B7C3CA]">{fb.feedback}</p>
                    {fb.actionSuggestion ? (
                      <p className="mt-1 text-[11px] font-medium text-[#77D9C1]">
                        Suggestion: {fb.actionSuggestion}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            {canSubmitFeedback ? (
              <form
                onSubmit={handleFeedbackSubmit}
                className="tw-card-inset mt-3 grid gap-2 p-3 sm:grid-cols-4"
              >
                <select
                  value={sentiment}
                  onChange={(e) => setSentiment(e.target.value)}
                  className="tw-input px-2.5 py-2 text-xs"
                >
                  <option value="positive">Positive</option>
                  <option value="neutral">Neutral</option>
                  <option value="concerned">Concerned</option>
                </select>
                <input
                  type="text"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share sprint retrospective feedback..."
                  required
                  className="tw-input px-3 py-2 text-xs sm:col-span-2"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={actionSuggestion}
                    onChange={(e) => setActionSuggestion(e.target.value)}
                    placeholder="Action idea (optional)"
                    className="tw-input w-full px-2.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="tw-btn-primary inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#8796A0]">
          No Sprint Review &amp; Retrospective report generated yet. Generate one during or after sprint execution to capture delivery insights and team feedback.
        </p>
      )}
    </section>
  );
}
