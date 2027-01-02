import { useTheme } from '@/hooks/useTheme';

interface InfinityLoaderProps {
  className?: string;
  label?: string;
}

/**
 * Minimal animated infinity (∞) loop loader for the AI Overview / Gemini chat
 * buffering state — crisp white stroke tracing smoothly in dark mode, dark ink in light mode.
 */
export function InfinityLoader({ className = 'h-5 w-10', label = 'Thinking…' }: InfinityLoaderProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const strokeMain = isDark ? '#ffffff' : '#1d1d1f';
  const strokeTrack = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(29,29,31,0.14)';

  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-2">
      <svg viewBox="0 0 64 30" fill="none" className={className} aria-hidden="true">
        <path
          d="M18 15C18 10.5 14.5 7 10 7C5.5 7 2 10.5 2 15C2 19.5 5.5 23 10 23C19 23 27 7 36 7C40.5 7 44 10.5 44 15C44 19.5 40.5 23 36 23C27 23 19 7 10 7"
          transform="translate(9 0)"
          stroke={strokeTrack}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 15C18 10.5 14.5 7 10 7C5.5 7 2 10.5 2 15C2 19.5 5.5 23 10 23C19 23 27 7 36 7C40.5 7 44 10.5 44 15C44 19.5 40.5 23 36 23C27 23 19 7 10 7"
          transform="translate(9 0)"
          stroke={strokeMain}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          className="ft-infinity-runner"
        />
      </svg>
    </span>
  );
}
