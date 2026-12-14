/**
 * Smooth progress bar and Ternwind-style segmented health meter.
 */
export default function ProgressBar({
  value = 0,
  tone = 'mint',
  size = 'md',
  className = '',
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const fillClass =
    tone === 'ember'
      ? 'bg-[#EE703F]'
      : tone === 'amber'
        ? 'bg-[#E8B84B]'
        : tone === 'crimson'
          ? 'bg-[#E55B4D]'
          : tone === 'sky'
            ? 'bg-[#67B8E3]'
            : 'bg-[#5ECBB0]';

  const heightClass = size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-3' : 'h-2';

  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-white/[0.08] ${heightClass} ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function SegmentedMeter({ value = 0, segments = 12, className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const activeCount = Math.round((clamped / 100) * segments);

  return (
    <div className={`flex items-center gap-1 ${className}`} aria-hidden="true">
      {Array.from({ length: segments }).map((_, idx) => {
        const filled = idx < activeCount;
        let tone = 'bg-white/[0.09]';
        if (filled) {
          if (clamped >= 70) tone = 'bg-[#5ECBB0]';
          else if (clamped >= 40) tone = 'bg-[#E8B84B]';
          else tone = 'bg-[#E55B4D]';
        }
        return <span key={idx} className={`h-2 flex-1 rounded-[2px] transition-colors ${tone}`} />;
      })}
    </div>
  );
}
