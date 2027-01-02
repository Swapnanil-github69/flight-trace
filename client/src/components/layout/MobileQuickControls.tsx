import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { AircraftState, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { AiOverviewCard } from '@/components/layout/AiOverviewCard';
import { LayerTerrainControls } from '@/components/layout/LayerTerrainControls';
import { MacWindowDots } from '@/components/ui/MacWindowDots';
import { formatAltitudeFeetShort } from '@/utils/aviationFormat';

export type MobileQuickPanel = 'ai' | 'layers' | 'search' | null;

const MAX_SEARCH_RESULTS = 20;

interface MobileQuickControlsProps {
  activePanel: MobileQuickPanel;
  onChangePanel: (panel: MobileQuickPanel) => void;
  aircraftList: AircraftState[];
  selectedIcao24: string | null;
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  ionTokenConfigured: boolean;
  layerWarning: string | null;
  terrainWarning: string | null;
  onSelectLayer: (layerId: ImageryLayerId) => void;
  onSelectTerrain: (mode: TerrainMode) => void;
  onSelectAircraft: (aircraft: AircraftState) => void;
}

/**
 * Mobile-only (`md:hidden`) floating search pill at the top of the map and
 * frosted-glass quick popovers for Gemini AI Overview and Imagery/3D Terrain.
 */
export const MobileQuickControls = memo(function MobileQuickControls({
  activePanel,
  onChangePanel,
  aircraftList,
  selectedIcao24,
  activeLayer,
  terrainMode,
  ionTokenConfigured,
  layerWarning,
  terrainWarning,
  onSelectLayer,
  onSelectTerrain,
  onSelectAircraft,
}: MobileQuickControlsProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activePanel === 'search') {
      const id = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
  }, [activePanel]);

  useEffect(() => {
    if (!activePanel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onChangePanel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, onChangePanel]);

  const matchingAircraft = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const results: AircraftState[] = [];
    for (const aircraft of aircraftList) {
      const callsignMatch =
        aircraft.callsign !== null && aircraft.callsign.toLowerCase().includes(trimmed);
      const icaoMatch = aircraft.icao24.toLowerCase().includes(trimmed);
      if (callsignMatch || icaoMatch) {
        results.push(aircraft);
        if (results.length >= MAX_SEARCH_RESULTS) break;
      }
    }
    return results;
  }, [aircraftList, query]);

  const isSearchOpen = activePanel === 'search';

  return (
    <div className="md:hidden">
      {/* Transparent tap-to-dismiss backdrop when a mobile floating panel is open */}
      {activePanel !== null && (
        <button
          type="button"
          aria-label="Close floating panel"
          onClick={() => onChangePanel(null)}
          className="pointer-events-auto absolute inset-0 z-[25] bg-transparent"
        />
      )}

      {/* Top Floating Search Flights Control */}
      <div
        className={`pointer-events-none absolute top-2.5 right-3 left-3 flex flex-col items-center ${
          isSearchOpen ? 'z-30' : 'z-[15]'
        }`}
      >
        {!isSearchOpen ? (
          <button
            type="button"
            onClick={() => onChangePanel('search')}
            aria-label="Search flights"
            className="ft-glass-window pointer-events-auto inline-flex h-10 items-center gap-2 rounded-2xl border border-white/15 bg-[#06080c]/72 px-4 text-[13px] font-medium text-slate-200 shadow-[0_12px_32px_rgba(0,0,0,0.48)] backdrop-blur-2xl transition active:scale-95"
            style={{ fontFamily: 'var(--font-panel)' }}
          >
            <Search className="h-4 w-4 shrink-0 text-sky-400" />
            <span>Search flights</span>
          </button>
        ) : (
          <div
            className="ft-glass-window ft-panel-enter pointer-events-auto w-full rounded-2xl border border-white/15 bg-[#06080c]/72 p-2.5 text-slate-200 shadow-[0_18px_48px_rgba(0,0,0,0.62)] backdrop-blur-2xl"
            style={{ fontFamily: 'var(--font-panel)' }}
          >
            <div className="flex items-center gap-2">
              <Search className="ml-1 h-4 w-4 shrink-0 text-sky-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search callsign or ICAO24…"
                aria-label="Search flights by callsign or ICAO24"
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-2 text-[13px] text-slate-100 placeholder:text-slate-400 focus:border-sky-400/60 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangePanel(null)}
                aria-label="Close search"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 transition hover:bg-white/12 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {query.trim().length > 0 && (
              <div className="ft-scroll mt-2 flex max-h-56 flex-col gap-1 overflow-y-auto border-t border-white/10 pt-2">
                {matchingAircraft.length > 0 ? (
                  matchingAircraft.map((aircraft) => {
                    const isSelected = aircraft.icao24 === selectedIcao24;
                    return (
                      <button
                        key={aircraft.icao24}
                        type="button"
                        onClick={() => {
                          onSelectAircraft(aircraft);
                          onChangePanel(null);
                        }}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isSelected
                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                            : 'border-transparent hover:border-sky-400/25 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-100">
                            {aircraft.callsign ?? '—'}
                          </div>
                          <div className="text-[10px] text-slate-400 uppercase">
                            {aircraft.icao24}
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-sky-300 tabular-nums">
                          {aircraft.onGround
                            ? 'GND'
                            : formatAltitudeFeetShort(
                                aircraft.barometricAltitudeMeters ??
                                  aircraft.geometricAltitudeMeters,
                              )}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-2 py-2 text-center text-xs text-slate-400">
                    No matching aircraft in current feed.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Mobile AI Overview Sheet */}
      {activePanel === 'ai' && (
        <div
          role="dialog"
          aria-label="AI Overview"
          style={{ fontFamily: 'var(--font-panel)' }}
          className="ft-glass-window ft-panel-enter ft-scroll pointer-events-auto absolute right-3 bottom-3 left-3 z-30 flex max-h-[72%] flex-col gap-3 overflow-y-auto rounded-2xl border border-white/15 bg-[#06080c]/72 p-3 text-slate-200 shadow-[0_20px_56px_rgba(0,0,0,0.68)] backdrop-blur-2xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] pb-2">
            <MacWindowDots onClose={() => onChangePanel(null)} closeLabel="Close AI Overview" />
            <span className="text-[10.5px] font-semibold tracking-[0.14em] text-slate-300 uppercase">
              AI Overview
            </span>
            <button
              type="button"
              onClick={() => onChangePanel(null)}
              aria-label="Close AI Overview"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <AiOverviewCard
            aircraftList={aircraftList}
            onSelectAircraft={onSelectAircraft}
            onAfterSelect={() => onChangePanel(null)}
          />
        </div>
      )}

      {/* Floating Mobile Imagery Layer & 3D Terrain Sheet */}
      {activePanel === 'layers' && (
        <div
          role="dialog"
          aria-label="Map layers and 3D terrain"
          style={{ fontFamily: 'var(--font-panel)' }}
          className="ft-glass-window ft-panel-enter ft-scroll pointer-events-auto absolute right-3 bottom-3 left-3 z-30 flex max-h-[72%] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-white/15 bg-[#06080c]/72 p-3.5 text-slate-200 shadow-[0_20px_56px_rgba(0,0,0,0.68)] backdrop-blur-2xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] pb-2">
            <MacWindowDots
              onClose={() => onChangePanel(null)}
              closeLabel="Close layers and terrain panel"
            />
            <span className="text-[10.5px] font-semibold tracking-[0.14em] text-slate-300 uppercase">
              Layers &amp; Terrain
            </span>
            <button
              type="button"
              onClick={() => onChangePanel(null)}
              aria-label="Close layers and terrain panel"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <LayerTerrainControls
            activeLayer={activeLayer}
            terrainMode={terrainMode}
            ionTokenConfigured={ionTokenConfigured}
            layerWarning={layerWarning}
            terrainWarning={terrainWarning}
            onSelectLayer={onSelectLayer}
            onSelectTerrain={onSelectTerrain}
          />
        </div>
      )}
    </div>
  );
});
