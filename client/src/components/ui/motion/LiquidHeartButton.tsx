import { memo, useId, useState } from 'react';

interface LiquidHeartButtonProps {
  active: boolean;
  onToggle: () => void;
  label?: string;
  size?: 'sm' | 'md';
}

const HEART_PATH =
  'M12 20.5s-7.2-4.35-9.2-8.7C1.1 8.1 3.3 4.5 7 4.5c2 0 3.6 1.1 5 2.7 1.4-1.6 3-2.7 5-2.7 3.7 0 5.9 3.6 4.2 7.3-2 4.35-9.2 8.7-9.2 8.7z';

/**
 * Watchlist/favourite button whose heart fills like a liquid container with a
 * subtle wave slosh on activation and drains cleanly on removal.
 */
export const LiquidHeartButton = memo(function LiquidHeartButton({
  active,
  onToggle,
  label = 'Save aircraft to watchlist',
  size = 'md',
}: LiquidHeartButtonProps) {
  const clipId = useId();
  const [sloshing, setSloshing] = useState(false);

  const handleClick = () => {
    setSloshing(true);
    onToggle();
    window.setTimeout(() => setSloshing(false), 620);
  };

  const dim = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  const iconDim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={active ? 'Remove aircraft from watchlist' : label}
      title={active ? 'Remove from watchlist' : 'Save to watchlist'}
      className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ${
        active
          ? 'border-rose-400/50 bg-rose-500/15 shadow-[0_0_12px_rgba(244,63,94,0.28)]'
          : 'border-white/10 bg-white/[0.03] hover:border-rose-400/35 hover:bg-rose-500/10'
      } ${sloshing ? 'scale-110' : 'scale-100'}`}
    >
      <svg viewBox="0 0 24 24" className={`${iconDim} overflow-visible`} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d={HEART_PATH} />
          </clipPath>
        </defs>

        {/* Liquid fill clipped cleanly inside heart contour */}
        <g clipPath={`url(#${clipId})`}>
          <g
            style={{
              transform: active ? 'translateY(0px)' : 'translateY(22px)',
              transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <path
              d="M -12 4 Q -6 1, 0 4 T 12 4 T 24 4 T 36 4 L 36 28 L -12 28 Z"
              fill="#fb7185"
              className={active ? 'ft-liquid-wave' : ''}
            />
          </g>
        </g>

        {/* Crisp outline */}
        <path
          d={HEART_PATH}
          fill="none"
          stroke={active ? '#fda4af' : '#94a3b8'}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
});
