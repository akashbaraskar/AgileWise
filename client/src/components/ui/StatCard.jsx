/**
 * Ternwind telemetry KPI StatCard with tabular-nums alignment.
 */
export default function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconColor = 'text-[#77D9C1]',
  badge,
  footer,
  className = '',
}) {
  return (
    <div className={`tw-card tw-card-interactive p-5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#8796A0]">
          {label}
        </span>
        {Icon ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
            <Icon className={`h-4 w-4 ${iconColor}`} />
          </span>
        ) : null}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="tw-tabular text-2xl font-bold tracking-tight text-[#F2F5F7]">{value}</p>
        {badge}
      </div>
      {sub ? <p className="mt-1.5 text-xs text-[#8796A0]">{sub}</p> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
