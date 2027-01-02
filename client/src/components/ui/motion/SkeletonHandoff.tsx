import type { ReactNode } from 'react';

interface SkeletonHandoffProps {
  loading: boolean;
  skeleton?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Shimmer skeleton that crossfades smoothly into loaded content without layout jump.
 */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  className = '',
}: SkeletonHandoffProps) {
  if (loading) {
    return (
      <div className={`space-y-2 ${className}`} aria-busy="true" aria-live="polite">
        {skeleton ?? (
          <>
            <div className="ft-shimmer h-3.5 w-3/4 rounded bg-white/[0.06]" />
            <div className="ft-shimmer h-3 w-1/2 rounded bg-white/[0.05]" />
          </>
        )}
      </div>
    );
  }

  return <div className={`ft-handoff-in ${className}`}>{children}</div>;
}
