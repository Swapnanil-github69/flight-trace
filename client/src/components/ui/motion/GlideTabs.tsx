import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface GlideTabOption<T extends string> {
  id: T;
  label: string;
}

interface GlideTabsProps<T extends string> {
  options: readonly GlideTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  compact?: boolean;
  className?: string;
}

/**
 * Segmented tab strip with a liquid-gliding active pill where the leading edge
 * accelerates ahead of the trailing edge for crisp tactile feedback.
 */
export function GlideTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  compact = false,
  className = '',
}: GlideTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pill, setPill] = useState<{ left: number; right: number; ready: boolean }>({
    left: 0,
    right: 0,
    ready: false,
  });
  const [dir, setDir] = useState<'right' | 'left'>('right');
  const prevIndexRef = useRef<number>(-1);

  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );

  const measure = useCallbackRef(() => {
    const container = containerRef.current;
    const btn = buttonRefs.current[activeIndex];
    if (!container || !btn) return;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    const nextLeft = bRect.left - cRect.left;
    const nextRight = cRect.right - bRect.right;

    if (prevIndexRef.current !== -1 && prevIndexRef.current !== activeIndex) {
      setDir(activeIndex > prevIndexRef.current ? 'right' : 'left');
    }
    prevIndexRef.current = activeIndex;
    setPill({ left: nextLeft, right: nextRight, ready: true });
  });

  useLayoutEffect(() => {
    measure();
  }, [activeIndex, options.length, measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  // Leading edge snaps fast (180ms); trailing edge follows (360ms).
  const leftTiming =
    dir === 'right'
      ? 'left 340ms cubic-bezier(0.22, 1, 0.36, 1) 45ms'
      : 'left 190ms cubic-bezier(0.22, 1, 0.36, 1)';
  const rightTiming =
    dir === 'right'
      ? 'right 190ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'right 340ms cubic-bezier(0.22, 1, 0.36, 1) 45ms';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex rounded-xl border border-white/10 bg-[#060d1c] p-1 ${className}`}
    >
      {pill.ready && (
        <span
          aria-hidden="true"
          className="ft-glide-pill pointer-events-none absolute inset-y-1 rounded-lg bg-cyan-400/18 ring-1 ring-cyan-400/45"
          style={{
            left: `${pill.left}px`,
            right: `${pill.right}px`,
            transition: `${leftTiming}, ${rightTiming}`,
          }}
        />
      )}
      {options.map((opt, idx) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 flex-1 whitespace-nowrap rounded-lg font-mono font-medium transition-colors duration-200 ${
              compact ? 'px-1.5 py-1 text-[10px]' : 'px-3.5 py-2 text-[11px] tracking-wider uppercase'
            } ${active ? 'text-cyan-200' : 'text-slate-400 hover:text-white'}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function useCallbackRef<T extends (...args: never[]) => void>(fn: T): T {
  const ref = useRef(fn);
  ref.current = fn;
  return useRef(((...args: never[]) => ref.current(...args)) as T).current;
}
