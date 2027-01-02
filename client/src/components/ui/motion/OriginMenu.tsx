import { useEffect, useState, type ReactNode } from 'react';

interface OriginMenuProps {
  open: boolean;
  onClose?: () => void;
  origin?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  className?: string;
  children: ReactNode;
}

const ORIGIN_CLASS: Record<NonNullable<OriginMenuProps['origin']>, string> = {
  'top-right': 'origin-top-right',
  'top-left': 'origin-top-left',
  'bottom-right': 'origin-bottom-right',
  'bottom-left': 'origin-bottom-left',
};

/**
 * Origin-aware floating popover/menu that expands from the exact trigger corner
 * using scale + opacity + subtle vertical lift, and reverses cleanly on close.
 */
export function OriginMenu({
  open,
  onClose,
  origin = 'top-right',
  className = '',
  children,
}: OriginMenuProps) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }
    setVisible(false);
    const id = window.setTimeout(() => setMounted(false), 180);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!mounted) return null;

  return (
    <div
      className={`${ORIGIN_CLASS[origin]} transition-all duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? 'scale-100 translate-y-0 opacity-100'
          : 'pointer-events-none scale-92 translate-y-1 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}
