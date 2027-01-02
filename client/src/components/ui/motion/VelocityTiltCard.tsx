import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface VelocityTiltCardProps {
  children: ReactNode;
  className?: string;
  maxDeg?: number;
}

/**
 * Physical cursor- and velocity-responsive 3D tilt wrapper for feature cards.
 * Automatically disabled on touch devices and under `prefers-reduced-motion`.
 */
export function VelocityTiltCard({
  children,
  className = '',
  maxDeg = 6,
}: VelocityTiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastPosRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [transform, setTransform] = useState({ rx: 0, ry: 0, active: false });
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(fine.matches && !reduced.matches);
    sync();
    fine.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    return () => {
      fine.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
    };
  }, []);

  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;

      const now = performance.now();
      let vx = 0;
      let vy = 0;
      if (lastPosRef.current) {
        const dt = Math.max(8, now - lastPosRef.current.t);
        vx = Math.max(-0.4, Math.min(0.4, ((e.clientX - lastPosRef.current.x) / dt) * 0.25));
        vy = Math.max(-0.4, Math.min(0.4, ((e.clientY - lastPosRef.current.y) / dt) * 0.25));
      }
      lastPosRef.current = { x: e.clientX, y: e.clientY, t: now };

      const ry = Math.max(-maxDeg, Math.min(maxDeg, (nx + vx) * maxDeg));
      const rx = Math.max(-maxDeg, Math.min(maxDeg, (-ny - vy) * maxDeg));
      setTransform({ rx, ry, active: true });
    },
    [enabled, maxDeg],
  );

  const handleLeave = useCallback(() => {
    lastPosRef.current = null;
    setTransform({ rx: 0, ry: 0, active: false });
  }, []);

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: enabled
          ? `perspective(900px) rotateX(${transform.rx.toFixed(2)}deg) rotateY(${transform.ry.toFixed(2)}deg)`
          : undefined,
        transition: transform.active
          ? 'transform 120ms ease-out'
          : 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
        willChange: transform.active ? 'transform' : undefined,
      }}
      className={className}
    >
      {children}
    </div>
  );
}
