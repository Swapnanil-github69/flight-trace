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
      className={`ft-theme-toggle relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg transition duration-200 ${
        isDark
          ? 'bg-transparent text-amber-300 hover:bg-white/[0.08] hover:text-amber-200'
          : 'bg-transparent text-slate-700 hover:bg-slate-200/70 hover:text-sky-700'
      } ${className}`}
    >
      <Sun
        className={`h-[18px] w-[18px] transition-all duration-200 ${
          isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
        }`}
      />
      <Moon
        className={`absolute h-[18px] w-[18px] transition-all duration-200 ${
          isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        }`}
      />
    </button>
  );
});
