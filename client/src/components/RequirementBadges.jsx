import {
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  REQUIREMENT_STATUS_CLASSES,
  REQUIREMENT_STATUS_LABELS,
  REQUIREMENT_TYPE_CLASSES,
  REQUIREMENT_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '../utils/constants';

export function RequirementStatusBadge({ status }) {
  const cls = REQUIREMENT_STATUS_CLASSES[status] || REQUIREMENT_STATUS_CLASSES.submitted;
  const label = REQUIREMENT_STATUS_LABELS[status] || status;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function RequirementTypeBadge({ requirementType }) {
  const cls =
    REQUIREMENT_TYPE_CLASSES[requirementType] || REQUIREMENT_TYPE_CLASSES.unclassified;
  const label = REQUIREMENT_TYPE_LABELS[requirementType] || requirementType;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls = PRIORITY_CLASSES[priority] || PRIORITY_CLASSES.unset;
  const label = PRIORITY_LABELS[priority] || priority;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function SourceTypeBadge({ sourceType }) {
  const label = SOURCE_TYPE_LABELS[sourceType] || sourceType;
  return (
    <span className="inline-flex items-center rounded-md border border-white/12 bg-white/[0.04] px-2 py-0.5 text-xs font-medium text-[#B7C3CA]">
      {label}
    </span>
  );
}
