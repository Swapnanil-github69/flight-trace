import { useTheme } from '@/hooks/useTheme';

interface TakeoffLoaderProps {
  progress: number;
  label?: string;
}

/**
 * Full-screen takeoff progress overlay shown while transitioning into `/track`
 * and preloading the lazy CesiumJS dashboard chunk.
 */
export function TakeoffLoader({ progress, label = 'TAKING OFF!' }: TakeoffLoaderProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${label} ${clamped}%`}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center px-6 transition-colors duration-200 ${
        isDark ? 'bg-[#0e0e10] text-white' : 'bg-white text-[#1d1d1f]'
      }`}
    >
      {/* Progress capsule + leading airplane */}
      <div className="relative h-12 w-[min(28rem,84vw)]">
        {/* Track */}
        <div
          className={`h-full w-full overflow-hidden rounded-full ${
            isDark ? 'bg-white/[0.06] ring-1 ring-white/[0.08]' : 'bg-[#ececef] ring-1 ring-[#d2d2d7]'
          }`}
        >
          {/* Crimson gradient fill */}
          <div
            className="h-full rounded-full transition-[width] duration-150 ease-out"
            style={{
              width: `${Math.max(clamped, 6)}%`,
              background: 'linear-gradient(90deg, #5e0b10 0%, #bf1d26 52%, #ff4757 100%)',
              boxShadow: '0 0 32px rgba(255, 71, 87, 0.32)',
            }}
          />
        </div>

        {/* Top-down jet riding the leading edge of the progress bar */}
        <div
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 transition-[left] duration-150 ease-out"
          style={{
            left: `calc(${Math.max(clamped, 6)}% - 18px)`,
          }}
        >
          <svg
            width="86"
            height="86"
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
          >
            {/* Subtle soft glow circle behind nose edge */}
            <circle cx="24" cy="50" r="14" fill="rgba(255, 255, 255, 0.18)" />
            {/* Swept main wings */}
            <path d="M 46 47 L 26 16 L 40 16 L 62 47 Z" fill="#9ca3af" />
            <path d="M 46 53 L 26 84 L 40 84 L 62 53 Z" fill="#9ca3af" />
            {/* Horizontal tail stabilizers */}
            <path d="M 22 48 L 11 33 L 19 33 L 30 48 Z" fill="#cbd5e1" />
            <path d="M 22 52 L 11 67 L 19 67 L 30 52 Z" fill="#cbd5e1" />
            {/* Fuselage body */}
            <path
              d="M 14 50 C 18 42, 34 39, 54 39 C 72 39, 86 44, 92 50 C 86 56, 72 61, 54 61 C 34 61, 18 58, 14 50 Z"
              fill="#a3a8b1"
            />
            {/* Top specular sheen along fuselage */}
            <path
              d="M 22 48 C 30 43, 46 41, 64 42 C 74 43, 82 46, 86 49 C 74 47, 56 46, 36 47 Z"
              fill="rgba(255, 255, 255, 0.28)"
            />
            {/* Cockpit windshield */}
            <ellipse cx="76" cy="50" rx="7" ry="4.6" fill="#4f7c96" />
          </svg>
        </div>
      </div>

      {/* Numeric percentage */}
      <div
        className="mt-8 flex items-baseline gap-1.5 text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span style={{ color: isDark ? '#ffffff' : '#1d1d1f' }}>{clamped}</span>
        <span
          className="text-xl font-medium"
          style={{ color: isDark ? '#a1a1aa' : '#6e6e73' }}
        >
          %
        </span>
      </div>

      {/* Label */}
      <div
        className="mt-2 font-mono text-xs font-medium tracking-[0.26em] uppercase"
        style={{ color: isDark ? '#a1a1aa' : '#6e6e73' }}
      >
        {label}
      </div>
    </div>
  );
}
