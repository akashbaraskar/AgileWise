/**
 * Loading skeleton shimmer block.
 */
export default function Skeleton({ className = 'h-4 w-full rounded-lg' }) {
  return <div className={`tw-skeleton ${className}`} aria-hidden="true" />;
}
