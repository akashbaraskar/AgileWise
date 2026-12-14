import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import AlertBanner from './AlertBanner';
import Modal from './Modal';

export default function AddInputModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  subtitle,
  label,
  placeholder,
  helperText,
  submittingLabel = 'Refining with Gemini AI...',
  submitLabel = 'Submit Additional Input',
  minLength = 3,
  maxLength = 4000,
}) {
  const [inputText, setInputText] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = inputText.trim();
  const isTooShort = trimmed.length > 0 && trimmed.length < minLength;
  const isEmpty = trimmed.length === 0;
  const validationMessage =
    touched && isEmpty
      ? 'Please enter additional requirements, corrections, or context before submitting.'
      : touched && isTooShort
        ? `Please enter at least ${minLength} characters.`
        : '';

  function handleClose() {
    if (submitting) return;
    setError(null);
    setTouched(false);
    onClose();
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setTouched(true);
    setError(null);

    if (trimmed.length < minLength) {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(trimmed);
      setInputText('');
      setTouched(false);
      onClose();
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      subtitle={subtitle}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {error ? (
          <AlertBanner
            variant="error"
            message={error.message}
            details={error.details}
            onDismiss={() => setError(null)}
          />
        ) : null}

        <div>
          <label
            htmlFor="additional-ai-input"
            className="block text-sm font-medium text-[#B7C3CA]"
          >
            {label}
          </label>
          <textarea
            id="additional-ai-input"
            rows={5}
            maxLength={maxLength}
            disabled={submitting}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (!touched) setTouched(true);
            }}
            onBlur={() => setTouched(true)}
            placeholder={placeholder}
            className="tw-input mt-1.5 w-full px-3.5 py-2.5 text-sm"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <span className={validationMessage ? 'font-medium text-[#F38074]' : 'text-[#8796A0]'}>
              {validationMessage || helperText}
            </span>
            <span className="tw-tabular shrink-0 text-[#66757F]">
              {inputText.length}/{maxLength}
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse justify-end gap-2 border-t border-white/[0.08] pt-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="tw-btn-secondary px-4 py-2 text-sm disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || trimmed.length < minLength}
            className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {submittingLabel}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {submitLabel}
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
