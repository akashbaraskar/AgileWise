/**
 * Consistent page header with optional kicker/breadcrumb, title, subtitle, and actions.
 */
export default function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${className}`}
    >
      <div className="min-w-0">
        {kicker ? <div className="mb-1.5 flex flex-wrap items-center gap-2">{kicker}</div> : null}
        <h1 className="text-2xl font-bold tracking-tight text-[#F2F5F7] sm:text-[26px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 max-w-3xl text-sm text-[#8796A0]">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
