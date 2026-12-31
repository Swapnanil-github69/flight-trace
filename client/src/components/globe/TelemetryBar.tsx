import { memo } from 'react';
import type { CameraTelemetry, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { getImageryLayerDefinition } from '@/globe/imageryProviders';
import {
  formatAltitudeMeters,
  formatHeading,
  formatLatitude,
  formatLongitude,
  formatPitch,
} from '@/utils/format';

interface TelemetryBarProps {
  camera: CameraTelemetry | null;
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  pendingTiles: number;
}

export const TelemetryBar = memo(function TelemetryBar({
  camera,
  activeLayer,
  terrainMode,
  pendingTiles,
}: TelemetryBarProps) {
  const layer = getImageryLayerDefinition(activeLayer);

  return (
    <footer className="pointer-events-auto flex h-9 shrink-0 items-center justify-between gap-3 border-t border-blue-400/15 bg-[#050914]/92 px-3 text-[11px] text-slate-300 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-3 font-mono tabular-nums sm:gap-4">
        {camera ? (
          <>
            <span className="truncate">
              <span className="text-sky-400/70">LAT </span>
              {formatLatitude(camera.latitude)}
            </span>
            <span className="truncate">
              <span className="text-sky-400/70">LON </span>
              {formatLongitude(camera.longitude)}
            </span>
            <span className="hidden sm:inline">
              <span className="text-sky-400/70">ALT </span>
              {formatAltitudeMeters(camera.altitudeMeters)}
            </span>
            <span className="hidden md:inline">
              <span className="text-sky-400/70">HDG </span>
              {formatHeading(camera.headingDegrees)}
            </span>
            <span className="hidden md:inline">
              <span className="text-sky-400/70">PITCH </span>
              {formatPitch(camera.pitchDegrees)}
            </span>
          </>
        ) : (
          <span className="text-slate-500">Waiting for camera telemetry…</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 text-slate-400">
        {pendingTiles > 0 && (
          <span className="hidden items-center gap-1.5 text-sky-300 sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
            <span>Streaming ({pendingTiles})</span>
          </span>
        )}
        <span className="hidden sm:inline">
          Imagery: <span className="text-slate-200">{layer.label}</span>
        </span>
        <span className="hidden lg:inline">
          Terrain:{' '}
          <span className="text-slate-200">
            {terrainMode === 'world' ? 'World 3D' : 'Ellipsoid'}
          </span>
        </span>
        <span className="rounded bg-blue-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300/90 ring-1 ring-blue-400/20">
          WGS84
        </span>
      </div>
    </footer>
  );
});
