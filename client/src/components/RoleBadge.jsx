import { ROLE_BADGE_CLASSES, ROLE_LABELS } from '../utils/constants';

export default function RoleBadge({ role }) {
  const cls = ROLE_BADGE_CLASSES[role] || 'bg-white/5 text-[#B7C3CA] border-white/15';
  const label = ROLE_LABELS[role] || role || 'Member';

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}
