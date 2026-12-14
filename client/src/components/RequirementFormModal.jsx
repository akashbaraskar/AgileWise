import { useState } from 'react';
import {
  PRIORITY_OPTIONS,
  REQUIREMENT_CATEGORY_OPTIONS,
  REQUIREMENT_STATUS_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
  SOURCE_TYPE_OPTIONS,
} from '../utils/constants';
import AlertBanner from './AlertBanner';
import Modal from './Modal';

export default function RequirementFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  allowClassificationEdit = false,
}) {
  const isEditing = Boolean(initialData);

  const [title, setTitle] = useState(initialData?.title || '');
  const [rawText, setRawText] = useState(initialData?.rawText || '');
  const [sourceType, setSourceType] = useState(initialData?.sourceType || 'stakeholder_form');
  const [category, setCategory] = useState(initialData?.category || '');
  const [stakeholderInfo, setStakeholderInfo] = useState(initialData?.stakeholderInfo || '');
  const [additionalNotes, setAdditionalNotes] = useState(initialData?.additionalNotes || '');
  const [businessValue, setBusinessValue] = useState(initialData?.businessValue || '');
  const [rationale, setRationale] = useState(initialData?.rationale || '');
  const [relatedObjective, setRelatedObjective] = useState(initialData?.relatedObjective || '');
  const [requirementType, setRequirementType] = useState(
    initialData?.requirementType || 'unclassified'
  );
  const [suggestedPriority, setSuggestedPriority] = useState(
    initialData?.suggestedPriority || 'unset'
  );
  const [status, setStatus] = useState(initialData?.status || 'submitted');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        rawText: rawText.trim(),
        sourceType,
        category: category.trim(),
        stakeholderInfo: stakeholderInfo.trim(),
        additionalNotes: additionalNotes.trim(),
        businessValue: businessValue.trim(),
        rationale: rationale.trim(),
        relatedObjective: relatedObjective.trim(),
      };
      if (isEditing && allowClassificationEdit) {
        payload.requirementType = requirementType;
        payload.suggestedPriority = suggestedPriority;
        if (status !== 'analyzing') {
          payload.status = status;
        }
      }
      await onSubmit(payload);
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
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={isEditing ? `Edit Requirement ${initialData.code}` : 'Submit Stakeholder Requirement'}
      subtitle={
        isEditing
          ? 'Update the requirement details or classification.'
          : 'Capture unstructured stakeholder needs, meeting notes, or problem statements.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <AlertBanner variant="error" message={error.message} details={error.details} />
        ) : null}

        <div>
          <label htmlFor="req-title" className="block text-sm font-medium text-[#B7C3CA]">
            Requirement Title
          </label>
          <input
            id="req-title"
            type="text"
            required
            minLength={3}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Support password reset via email verification link"
            className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="req-rawtext" className="block text-sm font-medium text-[#B7C3CA]">
            Requirement Description / Raw Stakeholder Input
          </label>
          <textarea
            id="req-rawtext"
            rows={5}
            required
            minLength={10}
            maxLength={10000}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Describe what users need, business context, constraints, or raw notes from stakeholder discussions..."
            className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="req-source" className="block text-sm font-medium text-[#B7C3CA]">
              Elicitation Source
            </label>
            <select
              id="req-source"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            >
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="req-category" className="block text-sm font-medium text-[#B7C3CA]">
              Requirement Category <span className="text-xs font-normal text-[#66757F]">(optional)</span>
            </label>
            <select
              id="req-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            >
              {REQUIREMENT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value || 'unspecified'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="req-stakeholder" className="block text-sm font-medium text-[#B7C3CA]">
              Stakeholder Information <span className="text-xs font-normal text-[#66757F]">(optional)</span>
            </label>
            <input
              id="req-stakeholder"
              type="text"
              maxLength={200}
              value={stakeholderInfo}
              onChange={(e) => setStakeholderInfo(e.target.value)}
              placeholder="e.g., Head of Operations, Support Lead"
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>

          {isEditing && allowClassificationEdit ? (
            <div>
              <label htmlFor="req-type" className="block text-sm font-medium text-[#B7C3CA]">
                Requirement Type
              </label>
              <select
                id="req-type"
                value={requirementType}
                onChange={(e) => setRequirementType(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              >
                {REQUIREMENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <div>
          <label htmlFor="req-notes" className="block text-sm font-medium text-[#B7C3CA]">
            Additional Notes <span className="text-xs font-normal text-[#66757F]">(optional)</span>
          </label>
          <textarea
            id="req-notes"
            rows={2}
            maxLength={2000}
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="Dependencies, edge cases, or interview context..."
            className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="req-bv" className="block text-xs font-medium text-[#B7C3CA]">
              Business Value
            </label>
            <input
              id="req-bv"
              type="text"
              maxLength={1000}
              value={businessValue}
              onChange={(e) => setBusinessValue(e.target.value)}
              className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="req-rat" className="block text-xs font-medium text-[#B7C3CA]">
              Rationale / Source
            </label>
            <input
              id="req-rat"
              type="text"
              maxLength={1000}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="req-obj" className="block text-xs font-medium text-[#B7C3CA]">
              Related Objective
            </label>
            <input
              id="req-obj"
              type="text"
              maxLength={500}
              value={relatedObjective}
              onChange={(e) => setRelatedObjective(e.target.value)}
              className="tw-input mt-1 w-full px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {isEditing && allowClassificationEdit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-priority" className="block text-sm font-medium text-[#B7C3CA]">
                Priority (MoSCoW)
              </label>
              <select
                id="req-priority"
                value={suggestedPriority}
                onChange={(e) => setSuggestedPriority(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-status" className="block text-sm font-medium text-[#B7C3CA]">
                Lifecycle Status
              </label>
              <select
                id="req-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              >
                {REQUIREMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="tw-btn-secondary px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="tw-btn-primary px-4 py-2 text-sm disabled:opacity-60"
          >
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Submitting...'
              : isEditing
                ? 'Save Changes'
                : 'Submit Requirement'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
