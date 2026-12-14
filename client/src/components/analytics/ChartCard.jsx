import { BarChart3 } from 'lucide-react';

export default function ChartCard({
  title,
  subtitle,
  badge,
  isEmpty = false,
  emptyMessage = 'No data available yet for this chart.',
  children,
}) {
  return (
    <section className="tw-card p-5">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <h3 className="text-[16px] font-semibold leading-snug text-[#F2F5F7]">{title}</h3>
          {subtitle ? <p className="mt-1 text-xs text-[#8796A0]">{subtitle}</p> : null}
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>

      {isEmpty ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#11171B]/80 px-4 text-center">
          <BarChart3 className="h-7 w-7 text-[#66757F]" />
          <p className="mt-2 max-w-md text-xs text-[#8796A0]">{emptyMessage}</p>
        </div>
      ) : (
        <div className="h-64 w-full" role="region" aria-label={title}>
          {children}
        </div>
      )}
    </section>
  );
}
