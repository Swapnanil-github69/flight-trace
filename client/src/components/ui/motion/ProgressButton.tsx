import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, Check } from 'lucide-react';

export type ProgressButtonPhase = 'idle' | 'loading' | 'success' | 'error';

interface ProgressButtonProps {
  children: ReactNode;
  onAction: () => Promise<void> | void;
  className?: string;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  disabled?: boolean;
}

/**
 * Button that morphs smoothly into a progress bar during genuine async work
 * (e.g., lazy-loading the CesiumJS tracker bundle), then shows brief success or error state.
 */
export function ProgressButton({
  children,
  onAction,
  className = '',
  loadingLabel = 'Preparing…',
  successLabel = 'Ready',
  errorLabel = 'Retry',
  disabled = false,
}: ProgressButtonProps) {
  const [phase, setPhase] = useState<ProgressButtonPhase>('idle');
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const resetRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (resetRef.current !== null) window.clearTimeout(resetRef.current);
    };
  }, []);

  const handleClick = async () => {
    if (disabled || phase === 'loading') return;
    setPhase('loading');
    setProgress(18);

    timerRef.current = window.setInterval(() => {
      setProgress((prev) => (prev < 86 ? prev + Math.max(2, (86 - prev) * 0.22) : prev));
    }, 90);

    try {
      await onAction();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setProgress(100);
      setPhase('success');
      resetRef.current = window.setTimeout(() => {
        setPhase('idle');
        setProgress(0);
      }, 900);
    } catch {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setPhase('error');
      setProgress(0);
      resetRef.current = window.setTimeout(() => {
        setPhase('idle');
      }, 1600);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={disabled || phase === 'loading'}
      aria-busy={phase === 'loading'}
      className={`relative inline-flex items-center justify-center overflow-hidden transition-all duration-250 ${
        phase === 'error'
          ? '!bg-rose-500/90 !text-white !shadow-[0_0_24px_rgba(244,63,94,0.35)]'
          : ''
      } ${className}`}
    >
      {phase === 'loading' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      )}

      <span className="relative z-10 inline-flex items-center gap-2">
        {phase === 'loading' && (
          <>
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
            <span>{loadingLabel}</span>
          </>
        )}
        {phase === 'success' && (
          <>
            <Check className="h-4 w-4" />
            <span>{successLabel}</span>
          </>
        )}
        {phase === 'error' && (
          <>
            <AlertCircle className="h-4 w-4" />
            <span>{errorLabel}</span>
          </>
        )}
        {phase === 'idle' && children}
      </span>
    </button>
  );
}
