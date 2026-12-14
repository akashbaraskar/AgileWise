/**
 * Ternwind-inspired status pill & badge primitive.
 */
const BADGE_VARIANTS = {
  neutral: 'border-white/15 bg-white/[0.05] text-[#B7C3CA]',
  ember: 'border-[#EE703F]/35 bg-[#EE703F]/14 text-[#F7966F]',
  mint: 'border-[#5ECBB0]/35 bg-[#5ECBB0]/14 text-[#77D9C1]',
  amber: 'border-[#E8B84B]/35 bg-[#E8B84B]/14 text-[#F2CA6B]',
  crimson: 'border-[#E55B4D]/35 bg-[#E55B4D]/14 text-[#F38074]',
  sky: 'border-[#67B8E3]/35 bg-[#67B8E3]/14 text-[#8BCBF0]',
};

const DOT_VARIANTS = {
  neutral: 'bg-[#8796A0]',
  ember: 'bg-[#EE703F]',
  mint: 'bg-[#5ECBB0]',
  amber: 'bg-[#E8B84B]',
  crimson: 'bg-[#E55B4D]',
  sky: 'bg-[#67B8E3]',
};

export default function Badge({
  variant = 'neutral',
  dot = false,
  className = '',
  children,
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {dot ? (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            DOT_VARIANTS[variant] || DOT_VARIANTS.neutral
          }`}
        />
      ) : null}
      {children}
    </span>
  );
}
