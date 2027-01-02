import { memo } from 'react';

interface SquashSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  accent?: 'cyan' | 'amber' | 'sky';
  disabled?: boolean;
  compact?: boolean;
}

const TRACK_ACTIVE: Record<NonNullable<SquashSwitchProps['accent']>, string> = {
  cyan: 'bg-cyan-500/35 border-cyan-400/60',
  amber: 'bg-amber-500/35 border-amber-400/60',
  sky: 'bg-blue-500/35 border-sky-400/60',
};

const KNOB_ACTIVE: Record<NonNullable<SquashSwitchProps['accent']>, string> = {
  cyan: 'bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.65)]',
  amber: 'bg-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.65)]',
  sky: 'bg-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.65)]',
};

/**
 * Tactile switch whose circular knob stretches slightly while gliding across
 * the track and settles elastically at the destination edge.
 */
export const SquashSwitch = memo(function SquashSwitch({
  checked,
  onChange,
  label,
  description,
  accent = 'cyan',
  disabled = false,
  compact = false,
}: SquashSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] text-left transition hover:border-cyan-400/30 hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-45 ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-medium text-slate-200">{label}</span>
        {description && (
          <span className="block truncate text-[9.5px] text-slate-500">{description}</span>
        )}
      </span>

      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 ${
          checked ? TRACK_ACTIVE[accent] : 'border-white/15 bg-slate-800/80'
        }`}
      >
        <span
          className={`ft-squash-knob block h-3.5 w-3.5 rounded-full ${
            checked ? `translate-x-4 ${KNOB_ACTIVE[accent]}` : 'translate-x-0 bg-slate-400'
          }`}
        />
      </span>
    </button>
  );
});
