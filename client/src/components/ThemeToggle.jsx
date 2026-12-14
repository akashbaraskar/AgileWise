import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export default function ThemeToggle({ className = '', showLabel = true }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to Light (White) Theme' : 'Switch to Dark (Black) Theme'}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--tw-border-default)] bg-[var(--tw-bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--tw-text-primary)] transition hover:border-[var(--tw-border-strong)] hover:bg-[var(--tw-bg-hover)] ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5" />
          {showLabel ? <span>Light</span> : null}
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5" />
          {showLabel ? <span>Dark</span> : null}
        </>
      )}
    </button>
  );
}
