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
}

export function TelemetryBar({ camera, activeLayer, terrainMode }: TelemetryBarProps) {
  const layer = getImageryLayerDefinition(activeLayer);

  return (
    <footer className="pointer-events-auto flex h-9 items-center justify-between gap-4 border-t border-white/10 bg-[#070b12]/88 px-3 text-[11px] text-slate-300 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-4 font-mono tabular-nums">
        {camera ? (
          <>
            <span className="truncate">
              <span className="text-slate-500">LAT </span>
              {formatLatitude(camera.latitude)}
            </span>
            <span className="truncate">
              <span className="text-slate-500">LON </span>
              {formatLongitude(camera.longitude)}
            </span>
            <span className="hidden sm:inline">
              <span className="text-slate-500">ALT </span>
              {formatAltitudeMeters(camera.altitudeMeters)}
            </span>
            <span className="hidden md:inline">
              <span className="text-slate-500">HDG </span>
              {formatHeading(camera.headingDegrees)}
            </span>
            <span className="hidden md:inline">
              <span className="text-slate-500">PITCH </span>
              {formatPitch(camera.pitchDegrees)}
            </span>
          </>
        ) : (
          <span className="text-slate-500">Waiting for camera telemetry…</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 text-slate-400">
        <span className="hidden sm:inline">
          Imagery: <span className="text-slate-200">{layer.label}</span>
        </span>
        <span className="hidden lg:inline">
          Terrain:{' '}
          <span className="text-slate-200">
            {terrainMode === 'world' ? 'Cesium World' : 'Ellipsoid'}
          </span>
        </span>
        <span className="text-slate-500">WGS84</span>
      </div>
    </footer>
  );
}
