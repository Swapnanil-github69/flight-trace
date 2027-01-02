import { memo, useState } from 'react';
import { ArrowLeft, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SignInModal } from '@/components/ui/travel-connect-signin-1';
import { useTheme } from '@/hooks/useTheme';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onGoHome?: () => void;
}

export const TopBar = memo(function TopBar({
  sidebarOpen,
  onToggleSidebar,
  onGoHome,
}: TopBarProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [signInOpen, setSignInOpen] = useState(false);

  const floaterClass = isDark
    ? 'ft-glass-window border-white/15 bg-[#06080c]/72 text-slate-100 shadow-[0_14px_40px_rgba(0,0,0,0.56)]'
    : 'ft-glass-window border-[#d2d2d7]/85 bg-white/75 text-[#1d1d1f] shadow-[0_10px_30px_rgba(29,29,31,0.1)]';

  return (
    <>
      <header className="pointer-events-none flex shrink-0 items-center justify-between gap-2 px-3 pt-3 sm:px-4 sm:pt-3.5">
        {/* Left Floating Island: Sidebar Toggle (desktop) + Flight Trace Brand */}
        <div
          className={`pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-2xl border p-1.5 pl-2 backdrop-blur-xl transition-colors duration-200 sm:gap-2 sm:pr-3.5 md:pl-1.5 ${floaterClass}`}
        >
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl transition md:flex ${
              isDark
                ? 'bg-transparent text-slate-300 hover:bg-white/[0.08] hover:text-white'
                : 'bg-transparent text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]'
            }`}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-[18px] w-[18px]" />
            ) : (
              <PanelLeftOpen className="h-[18px] w-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onGoHome}
            disabled={!onGoHome}
            title={onGoHome ? 'Return to Flight Trace home' : undefined}
            className="flex shrink-0 items-center gap-2 pr-1 text-left transition hover:opacity-90 disabled:cursor-default disabled:hover:opacity-100 sm:gap-2.5 sm:pr-0"
          >
            <img
              src="/images/flight-trace-mark.jpg"
              alt="Flight Trace"
              className="h-8 w-8 rounded-xl object-cover"
            />
            <span
              className={`whitespace-nowrap text-[15px] font-bold tracking-tight sm:text-[16px] ${
                isDark ? 'text-white' : 'text-[#1d1d1f]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Flight Trace
            </span>
          </button>
        </div>

        {/* Right Floating Island: Theme Toggle + Sign in + Back to Home */}
        <div
          className={`pointer-events-auto flex shrink-0 items-center gap-1 rounded-2xl border p-1.5 backdrop-blur-xl transition-colors duration-200 sm:gap-2 ${floaterClass}`}
        >
          <ThemeToggle className="rounded-xl" />

          <button
            type="button"
            onClick={() => setSignInOpen(true)}
            className={`inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl bg-transparent px-2 text-xs font-medium transition sm:px-3 sm:text-sm ${
              isDark
                ? 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                : 'text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]'
            }`}
          >
            Sign in
          </button>

          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              style={{ color: isDark ? '#000000' : '#ffffff' }}
              className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                isDark
                  ? 'bg-white shadow-[0_0_20px_rgba(255,255,255,0.12)] hover:bg-slate-200'
                  : 'bg-[#0071e3] shadow-[0_4px_14px_rgba(0,113,227,0.22)] hover:bg-[#0066cc]'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Back to Home</span>
              <span className="sm:hidden">Home</span>
            </button>
          )}
        </div>
      </header>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </>
  );
});
