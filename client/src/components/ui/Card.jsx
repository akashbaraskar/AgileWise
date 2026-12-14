/**
 * Reusable Ternwind-inspired card container.
 */
const SURFACE_CLASSES = {
  default: 'tw-card',
  elevated: 'rounded-2xl border border-white/12 bg-[#1C252B] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.65)]',
  inset: 'tw-card-inset',
  accent: 'rounded-2xl border border-[#EE703F]/30 bg-gradient-to-br from-[#231B18] via-[#171E23] to-[#152024] shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)]',
};

export default function Card({
  surface = 'default',
  interactive = false,
  className = '',
  children,
  ...props
}) {
  return (
    <div
      className={`${SURFACE_CLASSES[surface] || SURFACE_CLASSES.default} ${
        interactive ? 'tw-card-interactive' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
