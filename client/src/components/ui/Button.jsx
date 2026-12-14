/**
 * Reusable Ternwind-inspired button primitive.
 */
const VARIANT_CLASSES = {
  primary: 'tw-btn-primary',
  secondary: 'tw-btn-secondary',
  mint: 'tw-btn-mint',
  danger:
    'bg-[#E55B4D] text-white font-semibold hover:bg-[#EB6E61] shadow-[0_4px_14px_-4px_rgba(229,91,77,0.45)]',
  ghost: 'text-[#B7C3CA] hover:bg-white/[0.06] hover:text-[#F2F5F7]',
  outlineDanger:
    'border border-[#E55B4D]/35 bg-[#E55B4D]/10 text-[#F38074] hover:bg-[#E55B4D]/20',
};

const SIZE_CLASSES = {
  xs: 'px-2.5 py-1 text-xs rounded-lg',
  sm: 'px-3 py-1.5 text-xs rounded-xl',
  md: 'px-4 py-2 text-sm rounded-xl',
  lg: 'px-5 py-2.5 text-sm rounded-xl',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
