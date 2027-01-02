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
  const [pill, setPill] = useState<{
    left: number;
    right: number;
    top: number;
    bottom: number;
    ready: boolean;
  }>({
    left: 0,
    right: 0,
    top: 4,
    bottom: 4,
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
    const borderL = container.clientLeft;
    const borderT = container.clientTop;
    const borderR = cRect.width - container.clientWidth - borderL;
    const borderB = cRect.height - container.clientHeight - borderT;
    const nextLeft = bRect.left - cRect.left - borderL;
    const nextRight = cRect.right - bRect.right - borderR;
    const nextTop = bRect.top - cRect.top - borderT;
    const nextBottom = cRect.bottom - bRect.bottom - borderB;

    if (prevIndexRef.current !== -1 && prevIndexRef.current !== activeIndex) {
      setDir(activeIndex > prevIndexRef.current ? 'right' : 'left');
    }
    prevIndexRef.current = activeIndex;
    setPill({ left: nextLeft, right: nextRight, top: nextTop, bottom: nextBottom, ready: true });
  });

  useLayoutEffect(() => {
    measure();
  }, [activeIndex, options.length, measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onResize = () => measure();
    window.addEventListener('resize', onResize, { passive: true });
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', onResize);
    }
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [measure]);

  // Leading edge snaps fast (190ms); trailing edge follows (340ms).
  const leftTiming =
    dir === 'right'
      ? 'left 340ms cubic-bezier(0.22, 1, 0.36, 1) 45ms'
      : 'left 190ms cubic-bezier(0.22, 1, 0.36, 1)';
  const rightTiming =
    dir === 'right'
      ? 'right 190ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'right 340ms cubic-bezier(0.22, 1, 0.36, 1) 45ms';
  const yTiming =
    'top 260ms cubic-bezier(0.22, 1, 0.36, 1), bottom 260ms cubic-bezier(0.22, 1, 0.36, 1)';

  const useMobileGrid = !compact && options.length >= 4;

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative max-w-full overflow-hidden rounded-xl border border-white/10 bg-[#060d1c] p-1 ${
        useMobileGrid
          ? 'grid grid-cols-2 gap-0.5 sm:inline-flex sm:gap-0'
          : 'inline-flex'
      } ${className}`}
    >
      {pill.ready && (
        <span
          aria-hidden="true"
          className="ft-glide-pill pointer-events-none absolute rounded-lg bg-cyan-400/18 ring-1 ring-cyan-400/45"
          style={{
            left: `${pill.left}px`,
            right: `${pill.right}px`,
            top: `${pill.top}px`,
            bottom: `${pill.bottom}px`,
            transition: `${leftTiming}, ${rightTiming}, ${yTiming}`,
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
            className={`relative z-10 min-w-0 flex-1 whitespace-nowrap rounded-lg font-mono font-medium transition-colors duration-200 ${
              compact
                ? 'px-1.5 py-1 text-[10px]'
                : 'px-2.5 py-2 text-[10px] tracking-wide uppercase sm:px-3.5 sm:text-[11px] sm:tracking-wider'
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
