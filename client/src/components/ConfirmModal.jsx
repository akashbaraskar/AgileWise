import Modal from './Modal';

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
}) {
  const btnCls =
    variant === 'danger'
      ? 'bg-[#E55B4D] hover:bg-[#EB6E61] text-white shadow-[0_4px_14px_-4px_rgba(229,91,77,0.45)]'
      : 'tw-btn-primary';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} subtitle={message} maxWidth="max-w-md">
      {children ? <div className="mb-4">{children}</div> : null}
      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="tw-btn-secondary px-4 py-2 text-sm disabled:opacity-60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${btnCls}`}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
