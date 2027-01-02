import { memo } from 'react';
import { AlertCircle } from 'lucide-react';
import type { ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { SquashSwitch } from '@/components/ui/motion';
import { IMAGERY_LAYERS } from '@/globe/imageryProviders';

interface LayerTerrainControlsProps {
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  ionTokenConfigured: boolean;
  layerWarning: string | null;
  terrainWarning: string | null;
  onSelectLayer: (layerId: ImageryLayerId) => void;
  onSelectTerrain: (mode: TerrainMode) => void;
}

export const LayerTerrainControls = memo(function LayerTerrainControls({
  activeLayer,
  terrainMode,
  ionTokenConfigured,
  layerWarning,
  terrainWarning,
  onSelectLayer,
  onSelectTerrain,
}: LayerTerrainControlsProps) {
  return (
    <>
      {/* Imagery Layers */}
      <section className="flex shrink-0 flex-col gap-2">
        <div className="px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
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
                    ? 'border-sky-400/60 bg-blue-500/20 text-sky-100 shadow-[0_0_12px_rgba(37,99,235,0.22)]'
                    : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-blue-400/25 hover:bg-blue-500/[0.07]'
                } ${layer.requiresIonToken && !ionTokenConfigured ? 'opacity-65' : ''}`}
              >
                <div className="text-xs font-medium">{layer.label}</div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400">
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

      {/* Terrain Elevation (Toggle Squash) */}
      <section className="flex shrink-0 flex-col gap-2">
        <div className="px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Terrain
        </div>

        <SquashSwitch
          label="World 3D Terrain"
          description={
            terrainMode === 'world' ? 'Elevation & mountains active' : 'Smooth WGS84 ellipsoid'
          }
          checked={terrainMode === 'world'}
          onChange={(next) => onSelectTerrain(next ? 'world' : 'ellipsoid')}
          accent="sky"
          disabled={!ionTokenConfigured && terrainMode !== 'world'}
        />

        {!ionTokenConfigured && !terrainWarning && (
          <p className="text-[10px] leading-relaxed text-slate-500">
            Set <code className="text-slate-300">VITE_CESIUM_ION_TOKEN</code> in the root{' '}
            <code className="text-slate-300">.env</code> file to enable Cesium World Imagery and
            Terrain.
          </p>
        )}

        {terrainWarning && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{terrainWarning}</span>
          </div>
        )}
      </section>
    </>
  );
});
