import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({
  variant = 'surface',
  compact = false,
}: {
  variant?: 'surface' | 'navy';
  compact?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const baseClass =
    variant === 'navy'
      ? 'text-slate-100 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15'
      : 'text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-200/80 dark:hover:bg-slate-700';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
      } ${baseClass}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 shrink-0" />
      ) : (
        <Moon className="w-4 h-4 text-[#0F2547] shrink-0" />
      )}
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
