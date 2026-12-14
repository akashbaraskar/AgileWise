import { CheckCircle2, RotateCcw, Save } from 'lucide-react';
import StageStatusIndicator from './StageStatusIndicator';

export default function ApprovalPanel({
  title = 'Stage Review & Approval',
  description = 'Review and approve this stage before proceeding to downstream Agile phases.',
  status = 'pending_review',
  statusLabel,
  canApprove = true,
  saving = false,
  approving = false,
  onSaveDraft,
  onApprove,
  onRequestChanges,
  approveLabel = 'Approve & Continue',
  metadataText = '',
  disabledApproveReason = '',
}) {
  const isApproved = status === 'approved' || status === 'completed';

  return (
    <section className="tw-card p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-semibold text-[#F2F5F7]">{title}</h2>
            <StageStatusIndicator status={status} label={statusLabel} size="sm" />
          </div>
          <p className="text-sm text-[#8796A0]">{description}</p>
          {metadataText ? (
            <p className="text-[13px] font-medium text-[#8796A0]">{metadataText}</p>
          ) : null}
          {disabledApproveReason ? (
            <p className="text-[13px] font-medium text-[#F2CA6B]">{disabledApproveReason}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSaveDraft ? (
            <button
              type="button"
              disabled={saving || approving}
              onClick={onSaveDraft}
              className="tw-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          ) : null}

          {onRequestChanges && canApprove ? (
            <button
              type="button"
              disabled={saving || approving}
              onClick={onRequestChanges}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8B84B]/35 bg-[#E8B84B]/12 px-4 py-2.5 text-sm font-semibold text-[#F2CA6B] transition hover:bg-[#E8B84B]/20 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Request Changes
            </button>
          ) : null}

          {onApprove && canApprove ? (
            <button
              type="button"
              disabled={saving || approving || Boolean(disabledApproveReason)}
              onClick={onApprove}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-45 ${
                isApproved ? 'tw-btn-mint' : 'tw-btn-primary'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {approving
                ? 'Approving...'
                : isApproved
                  ? 'Approved · Continue'
                  : approveLabel}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
