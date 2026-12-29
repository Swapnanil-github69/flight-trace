import { Compass, Globe2, Minus, Move3D, Plus } from 'lucide-react';

interface NavigationControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleTilt: () => void;
  onResetNorth: () => void;
  onResetView: () => void;
  pitchDegrees: number;
  headingDegrees: number;
  disabled?: boolean;
}

export function NavigationControls({
  onZoomIn,
  onZoomOut,
  onToggleTilt,
  onResetNorth,
  onResetView,
  pitchDegrees,
  headingDegrees,
  disabled = false,
}: NavigationControlsProps) {
  const isTilted = pitchDegrees > -70;

  return (
    <div
      className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0b1018]/80 p-1.5 shadow-xl backdrop-blur-md"
      role="group"
      aria-label="Globe navigation controls"
    >
      <button
        type="button"
        onClick={onZoomIn}
        disabled={disabled}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
      >
        <Plus className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onZoomOut}
        disabled={disabled}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
      >
        <Minus className="h-4 w-4" />
      </button>

      <div className="mx-1 h-px bg-white/10" />

      <button
        type="button"
        onClick={onToggleTilt}
        disabled={disabled}
        title={isTilted ? 'Switch to top-down view' : 'Switch to 3D tilted view'}
        aria-label="Toggle 3D tilt"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition disabled:opacity-40 ${
          isTilted
            ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40'
            : 'text-slate-300 hover:bg-white/10 hover:text-white'
        }`}
      >
        <Move3D className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onResetNorth}
        disabled={disabled}
        title="Align heading to North"
        aria-label="Reset North"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
      >
        <Compass
          className="h-4 w-4 transition-transform duration-200"
          style={{ transform: `rotate(${-headingDegrees}deg)` }}
        />
      </button>

      <button
        type="button"
        onClick={onResetView}
        disabled={disabled}
        title="Reset to Global Overview"
        aria-label="Reset global view"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
      >
        <Globe2 className="h-4 w-4" />
      </button>
    </div>
  );
}
