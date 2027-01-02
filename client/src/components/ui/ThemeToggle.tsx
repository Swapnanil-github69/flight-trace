import { memo } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle = memo(function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      data-testid="theme-toggle"
      className={`ft-theme-toggle relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition duration-200 ${
        isDark
          ? 'border-blue-400/25 bg-blue-500/[0.08] text-amber-300 hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-amber-200'
          : 'border-slate-300 bg-white/90 text-slate-700 shadow-sm hover:border-sky-500/60 hover:bg-sky-50 hover:text-sky-700'
      } ${className}`}
    >
      <Sun
        className={`h-4 w-4 transition-all duration-200 ${
          isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
        }`}
      />
      <Moon
        className={`absolute h-4 w-4 transition-all duration-200 ${
          isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        }`}
      />
    </button>
  );
});
