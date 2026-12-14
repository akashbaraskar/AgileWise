export default function Spinner({ size = 'md', label = 'Loading...' }) {
  const sizeClass =
    size === 'sm' ? 'h-4 w-4 border-2' : size === 'lg' ? 'h-8 w-8 border-3' : 'h-6 w-6 border-2';

  return (
    <div className="inline-flex items-center gap-2.5 text-[#B7C3CA]" role="status" aria-live="polite">
      <span
        className={`${sizeClass} animate-spin rounded-full border-white/15 border-t-[#EE703F]`}
      />
      {label ? <span className="text-sm font-medium">{label}</span> : null}
    </div>
  );
}
