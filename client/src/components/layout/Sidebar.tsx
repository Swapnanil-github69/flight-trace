import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Layers,
  MapPin,
  Mountain,
  Plane,
  Radar,
  Search,
} from 'lucide-react';
import type { ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { CAMERA_PRESETS } from '@/globe/cameraPresets';
import { IMAGERY_LAYERS } from '@/globe/imageryProviders';
import type { BackendHealthState } from '@/hooks/useBackendHealth';
import type { CameraPreset } from '@/types/globe';

interface SidebarProps {
  open: boolean;
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  ionTokenConfigured: boolean;
  layerWarning: string | null;
  terrainWarning: string | null;
  health: BackendHealthState;
  onSelectLayer: (layerId: ImageryLayerId) => void;
  onSelectTerrain: (mode: TerrainMode) => void;
  onSelectPreset: (preset: CameraPreset) => void;
}

export function Sidebar({
  open,
  activeLayer,
  terrainMode,
  ionTokenConfigured,
  layerWarning,
  terrainWarning,
  health,
  onSelectLayer,
  onSelectTerrain,
  onSelectPreset,
}: SidebarProps) {
  const [regionQuery, setRegionQuery] = useState('');

  const filteredPresets = useMemo(() => {
    const query = regionQuery.trim().toLowerCase();
    if (!query) return CAMERA_PRESETS;
    return CAMERA_PRESETS.filter(
      (preset) =>
        preset.label.toLowerCase().includes(query) || preset.region.toLowerCase().includes(query),
    );
  }, [regionQuery]);

  if (!open) return null;

  return (
    <aside className="ft-scroll pointer-events-auto flex h-full w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-white/10 bg-[#080d15]/90 p-3.5 text-slate-200 backdrop-blur-md">
      {/* Data Feed Status */}
      <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <Radar className="h-3.5 w-3.5 text-sky-400" />
            Live Traffic Feed
          </div>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            PHASE 2
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-white/5 bg-[#06090f]/70 p-2">
            <div className="text-slate-500">Tracked</div>
            <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-200">
              0
            </div>
          </div>
          <div className="rounded-lg border border-white/5 bg-[#06090f]/70 p-2">
            <div className="text-slate-500">Last Update</div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">Not active</div>
          </div>
        </div>

        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
          No simulated aircraft are shown. Real OpenSky Network telemetry connects in Phase 3.
        </p>

        {health.status === 'online' && health.data && (
          <p className="mt-1.5 text-[10px] text-slate-500">
            OpenSky server credentials:{' '}
            <span
              className={
                health.data.aviationProvider.credentialsConfigured
                  ? 'text-emerald-400'
                  : 'text-slate-400'
              }
            >
              {health.data.aviationProvider.credentialsConfigured ? 'Detected' : 'Not set'}
            </span>
          </p>
        )}
      </section>

      {/* Geographic View Jump (working search filter in Phase 2) */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          <MapPin className="h-3.5 w-3.5 text-sky-400" />
          Navigate Globe
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={regionQuery}
            onChange={(event) => setRegionQuery(event.target.value)}
            placeholder="Filter regions…"
            aria-label="Filter globe camera presets"
            className="w-full rounded-lg border border-white/10 bg-[#06090f]/80 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          {filteredPresets.length > 0 ? (
            filteredPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className="group flex items-center justify-between rounded-lg border border-transparent px-2.5 py-1.5 text-left text-xs transition hover:border-white/10 hover:bg-white/[0.06]"
              >
                <span className="font-medium text-slate-200 group-hover:text-white">
                  {preset.label}
                </span>
                <span className="text-[10px] text-slate-500">{preset.region}</span>
              </button>
            ))
          ) : (
            <p className="px-2 py-2 text-[11px] text-slate-500">No matching regions.</p>
          )}
        </div>
      </section>

      {/* Imagery Layers */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          <Layers className="h-3.5 w-3.5 text-sky-400" />
          Imagery Layer
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {IMAGERY_LAYERS.map((layer) => {
            const isActive = layer.id === activeLayer;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onSelectLayer(layer.id)}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  isActive
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                    : 'border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="text-xs font-medium">{layer.label}</div>
                <div className="mt-0.5 truncate text-[10px] text-slate-500">
                  {layer.description}
                </div>
              </button>
            );
          })}
        </div>

        {layerWarning && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{layerWarning}</span>
          </div>
        )}
      </section>

      {/* Terrain Elevation */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          <Mountain className="h-3.5 w-3.5 text-sky-400" />
          Terrain
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTerrain('ellipsoid')}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              terrainMode === 'ellipsoid'
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
            }`}
          >
            Ellipsoid
          </button>
          <button
            type="button"
            onClick={() => onSelectTerrain('world')}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              terrainMode === 'world'
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
            } ${!ionTokenConfigured ? 'opacity-65' : ''}`}
          >
            World 3D
          </button>
        </div>

        {!ionTokenConfigured && !terrainWarning && (
          <p className="text-[10px] leading-relaxed text-slate-500">
            Set <code className="text-slate-400">VITE_CESIUM_ION_TOKEN</code> in{' '}
            <code className="text-slate-400">client/.env</code> to enable Cesium World Terrain.
          </p>
        )}

        {terrainWarning && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{terrainWarning}</span>
          </div>
        )}
      </section>

      {/* Selected Aircraft Empty State */}
      <section className="mt-auto rounded-xl border border-dashed border-white/10 bg-white/[0.015] p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Plane className="h-3.5 w-3.5 text-slate-500" />
          No Aircraft Selected
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
          Aircraft search (callsign / ICAO24), telemetry details, and camera follow modes will be
          enabled in Phases 3–4.
        </p>
      </section>
    </aside>
  );
}
