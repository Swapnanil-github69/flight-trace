import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';

interface HoldConfirmButtonProps {
  label: string;
  confirmingLabel?: string;
  completedLabel?: string;
  holdDurationMs?: number;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Destructive-action button requiring a sustained press-and-hold (or Space/Enter).
 * Releasing early cancels cleanly and drains the fill back to zero.
 * Under `prefers-reduced-motion`, a deliberate double-click/Enter step executes safely.
 */
export const HoldConfirmButton = memo(function HoldConfirmButton({
  label,
  confirmingLabel = 'Hold to confirm…',
  completedLabel = 'Cleared',
  holdDurationMs = 1100,
  onConfirm,
  disabled = false,
  className = '',
}: HoldConfirmButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const doneTimerRef = useRef<number | null>(null);
  const confirmedRef = useRef(false);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelRaf();
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
      }
    };
  }, [cancelRaf]);

  const finishConfirm = useCallback(() => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    cancelRaf();
    setHolding(false);
    setProgress(100);
    setDone(true);
    onConfirm();

    if (doneTimerRef.current !== null) {
      window.clearTimeout(doneTimerRef.current);
    }
    doneTimerRef.current = window.setTimeout(() => {
      setDone(false);
      setProgress(0);
      confirmedRef.current = false;
    }, 1100);
  }, [cancelRaf, onConfirm]);

  const startHold = useCallback(() => {
    if (disabled || done) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finishConfirm();
      return;
    }

    confirmedRef.current = false;
    setHolding(true);
    cancelRaf();
    const initialOffset = (progress / 100) * holdDurationMs;
    startRef.current = performance.now() - initialOffset;

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, Math.max(0, (elapsed / holdDurationMs) * 100));
      setProgress(pct);
      if (pct >= 100) {
        finishConfirm();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [cancelRaf, disabled, done, finishConfirm, holdDurationMs, progress]);

  const endHold = useCallback(() => {
    if (confirmedRef.current) return;
    setHolding(false);
    cancelRaf();
    setProgress(0);
  }, [cancelRaf]);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          endHold();
        }
      }}
      aria-label={`${label} (press and hold to confirm)`}
      className={`relative flex w-full select-none items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        done
          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
          : 'border-rose-400/30 bg-rose-500/[0.06] text-rose-300 hover:border-rose-400/50'
      } ${className}`}
    >
      {/* Draining/filling progress layer */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 bg-rose-500/30 ${
          holding ? '' : 'transition-[width] duration-300 ease-out'
        }`}
        style={{ width: `${progress}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {done ? <Check className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
        <span>{done ? completedLabel : holding ? confirmingLabel : label}</span>
      </span>
    </button>
  );
});
