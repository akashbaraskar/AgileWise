import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const STYLES = {
  error: {
    container: 'border-[#E55B4D]/35 bg-[#E55B4D]/12 text-[#F5A8A0]',
    icon: AlertCircle,
    iconColor: 'text-[#E55B4D]',
  },
  warning: {
    container: 'border-[#E8B84B]/35 bg-[#E8B84B]/12 text-[#F5D687]',
    icon: AlertTriangle,
    iconColor: 'text-[#E8B84B]',
  },
  success: {
    container: 'border-[#5ECBB0]/35 bg-[#5ECBB0]/12 text-[#9AE8D5]',
    icon: CheckCircle2,
    iconColor: 'text-[#5ECBB0]',
  },
  info: {
    container: 'border-[#67B8E3]/35 bg-[#67B8E3]/12 text-[#A7D9F4]',
    icon: Info,
    iconColor: 'text-[#67B8E3]',
  },
};

export default function AlertBanner({ variant = 'info', title, message, details = [], onDismiss }) {
  if (!message && (!details || details.length === 0)) return null;
  const cfg = STYLES[variant] || STYLES.info;
  const Icon = cfg.icon;

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${cfg.container}`} role="alert">
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
        <div className="flex-1">
          {title ? <p className="font-semibold text-[#F2F5F7]">{title}</p> : null}
          {message ? <p className={title ? 'mt-0.5' : ''}>{message}</p> : null}
          {Array.isArray(details) && details.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs">
              {details.map((item, idx) => (
                <li key={idx}>
                  {item.field ? <span className="font-medium">{item.field}: </span> : null}
                  {item.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md p-0.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
