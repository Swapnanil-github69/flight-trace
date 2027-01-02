import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number;
  disabled?: boolean;
}

/**
 * Subtle magnetic hover wrapper with layered inner-label parallax.
 * Uses a non-interactive container so semantic `<button>` / `<a>` children
 * stay valid and keyboard accessible. Restricted to fine-pointer desktop
 * devices and disabled under `prefers-reduced-motion`.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 8,
  disabled = false,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(finePointer.matches && !reduced.matches);
    sync();
    finePointer.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    return () => {
      finePointer.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
    };
  }, []);

  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled || disabled || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const clampedX = Math.max(-1, Math.min(1, relX));
      const clampedY = Math.max(-1, Math.min(1, relY));
      setOffset({ x: clampedX * strength, y: clampedY * strength * 0.72 });
    },
    [disabled, enabled, strength],
  );

  const handleLeave = useCallback(() => {
    setOffset({ x: 0, y: 0 });
  }, []);

  const active = offset.x !== 0 || offset.y !== 0;

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`,
        transition: active
          ? 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`inline-flex ${className}`}
    >
      <span
        className="inline-flex items-center justify-center"
        style={{
          transform: `translate3d(${(offset.x * 0.38).toFixed(2)}px, ${(offset.y * 0.38).toFixed(2)}px, 0)`,
          transition: active
            ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {children}
      </span>
    </div>
  );
}
