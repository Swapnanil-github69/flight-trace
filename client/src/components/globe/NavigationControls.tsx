import { memo, useState } from 'react';
import { HelpCircle, Minus, Move3D, Plus, X } from 'lucide-react';
import { OriginMenu } from '@/components/ui/motion';

interface NavigationControlsProps {
  isTilting: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleTilt: () => void;
  pitchDegrees: number;
  disabled?: boolean;
}

export const NavigationControls = memo(function NavigationControls({
  isTilting,
  onZoomIn,
  onZoomOut,
  onToggleTilt,
  pitchDegrees,
  disabled = false,
}: NavigationControlsProps) {
  const [showHelp, setShowHelp] = useState(false);
  const isTilted = pitchDegrees > -65;

  return (
    <div className="relative flex flex-col items-end gap-2">
      <OriginMenu open={showHelp} onClose={() => setShowHelp(false)} origin="bottom-right">
        <div className="w-64 rounded-xl border border-sky-400/20 bg-[#060b16]/94 p-3 text-[11px] text-slate-300 shadow-2xl backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold tracking-wider text-sky-300 uppercase">
              Globe & Terrain Controls
            </span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              aria-label="Close controls help"
              className="rounded p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5 text-slate-300">
            <li className="flex justify-between gap-2">
              <span className="text-slate-400">Left drag</span>
              <span>Rotate / Pan</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-slate-400">Scroll / Pinch</span>
              <span>Zoom</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-slate-400">Shift / Ctrl + Drag</span>
              <span>Tilt terrain</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-slate-400">Right / Mid drag</span>
              <span>Tilt terrain</span>
            </li>
          </ul>
          <div className="mt-2.5 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-slate-400">
            Shortcuts:{' '}
            <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">T</kbd> tilt ·{' '}
            <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">+</kbd>{' '}
            <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">-</kbd> zoom
            · <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">N</kbd> north
            · <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono text-slate-200">R</kbd> reset
          </div>
        </div>
      </OriginMenu>

      <div
        className="flex flex-col gap-1.5 rounded-xl border border-blue-400/15 bg-[#060b16]/85 p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl"
        role="group"
        aria-label="Globe navigation controls"
      >
        <button
          type="button"
          onClick={onZoomIn}
          disabled={disabled}
          title="Zoom in (+)"
          aria-label="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-blue-500/15 hover:text-sky-200 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onZoomOut}
          disabled={disabled}
          title="Zoom out (-)"
          aria-label="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-blue-500/15 hover:text-sky-200 disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>

        <div className="mx-1 h-px bg-white/10" />

        <button
          type="button"
          onClick={onToggleTilt}
          disabled={disabled}
          title={`Toggle terrain tilt: Overhead ↔ 35° Relief (T) • Current ${Math.round(pitchDegrees)}°`}
          aria-label="Toggle terrain tilt"
          aria-pressed={isTilted}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition disabled:opacity-40 ${
            isTilted || isTilting
              ? 'bg-blue-500/25 text-sky-300 ring-1 ring-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
              : 'text-slate-300 hover:bg-blue-500/15 hover:text-sky-200'
          }`}
        >
          <Move3D className="h-4 w-4" />
        </button>

        <div className="mx-1 h-px bg-white/10" />

        <button
          type="button"
          onClick={() => setShowHelp((open) => !open)}
          title="Navigation controls & shortcuts"
          aria-label="Toggle navigation help"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
            showHelp
              ? 'bg-blue-500/25 text-sky-300 ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:bg-blue-500/15 hover:text-sky-200'
          }`}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
});
