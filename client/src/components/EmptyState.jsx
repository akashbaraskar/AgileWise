export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#171E23]/70 px-6 py-12 text-center">
      {Icon ? (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/14 text-[#F7966F]">
          <Icon className="h-6 w-6" />
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-[#F2F5F7]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-[#8796A0]">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
