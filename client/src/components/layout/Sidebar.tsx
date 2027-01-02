import { memo, useMemo, useState } from 'react';
import {
  Heart,
  X,
} from 'lucide-react';
import type {
  AircraftState,
  ImageryLayerId,
  TerrainMode,
} from '@flight-trace/shared';
import { AiOverviewCard } from '@/components/layout/AiOverviewCard';
import { LayerTerrainControls } from '@/components/layout/LayerTerrainControls';
import { MacWindowDots } from '@/components/ui/MacWindowDots';
import {
  ExpandableSearch,
  HoldConfirmButton,
} from '@/components/ui/motion';
import { formatAltitudeFeetShort } from '@/utils/aviationFormat';

interface SidebarProps {
  open: boolean;
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  ionTokenConfigured: boolean;
  layerWarning: string | null;
  terrainWarning: string | null;
  aircraftList: AircraftState[];
  selectedIcao24: string | null;
  favorites: string[];
  onRemoveFavorite: (icao24: string) => void;
  onClearWatchlist: () => void;
  onCloseMobile: () => void;
  onSelectLayer: (layerId: ImageryLayerId) => void;
  onSelectTerrain: (mode: TerrainMode) => void;
  onSelectAircraft: (aircraft: AircraftState) => void;
}

const MAX_SEARCH_RESULTS = 20;

export const Sidebar = memo(function Sidebar({
  open,
  activeLayer,
  terrainMode,
  ionTokenConfigured,
  layerWarning,
  terrainWarning,
  aircraftList,
  selectedIcao24,
  favorites,
  onRemoveFavorite,
  onClearWatchlist,
  onCloseMobile,
  onSelectLayer,
  onSelectTerrain,
  onSelectAircraft,
}: SidebarProps) {
  const [aircraftQuery, setAircraftQuery] = useState('');

  const matchingAircraft = useMemo(() => {
    const query = aircraftQuery.trim().toLowerCase();
    if (!query) return [];
    const results: AircraftState[] = [];
    for (const aircraft of aircraftList) {
      const callsignMatch =
        aircraft.callsign !== null && aircraft.callsign.toLowerCase().includes(query);
      const icaoMatch = aircraft.icao24.toLowerCase().includes(query);
      if (callsignMatch || icaoMatch) {
        results.push(aircraft);
        if (results.length >= MAX_SEARCH_RESULTS) break;
      }
    }
    return results;
  }, [aircraftList, aircraftQuery]);

  const savedAircraft = useMemo(() => {
    if (favorites.length === 0) return [];
    const byId = new Map<string, AircraftState>();
    for (const ac of aircraftList) {
      byId.set(ac.icao24.toLowerCase(), ac);
    }
    return favorites.map((icao24) => ({ icao24, live: byId.get(icao24) ?? null }));
  }, [aircraftList, favorites]);

  if (!open) return null;

  return (
    <>
      {/* Transparent tap-to-close mobile backdrop */}
      <button
        type="button"
        aria-label="Close sidebar"
        onClick={onCloseMobile}
        className="pointer-events-auto absolute inset-0 z-10 bg-transparent md:hidden"
      />

      <aside
        className="ft-glass-window ft-scroll pointer-events-auto absolute inset-y-0 left-0 z-20 flex h-full w-72 shrink-0 flex-col gap-3.5 overflow-y-auto border-r border-white/14 bg-[#06080c]/72 p-3.5 text-slate-200 shadow-2xl backdrop-blur-2xl md:relative md:z-auto md:my-3 md:ml-4 md:h-[calc(100%-1.5rem)] md:rounded-2xl md:border md:shadow-[0_18px_48px_rgba(0,0,0,0.58)]"
        style={{ fontFamily: 'var(--font-panel)' }}
      >
        {/* macOS-style window dots */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] pb-2.5">
          <MacWindowDots onClose={onCloseMobile} closeLabel="Close sidebar" />
          <span className="text-[11px] font-semibold tracking-[0.14em] text-slate-300 uppercase">
            Control Deck
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white md:hidden"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Distinctive Gemini AI Overview Card */}
        <AiOverviewCard
          aircraftList={aircraftList}
          onSelectAircraft={onSelectAircraft}
          onAfterSelect={onCloseMobile}
        />

        {/* Live Aircraft Search (Search Expand) */}
        <section className="flex shrink-0 flex-col gap-2">
          <div className="flex items-center gap-2 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <img
              src="/images/flight-trace-mark.jpg"
              alt=""
              className="h-5 w-5 rounded-md object-cover"
            />
            Search Aircraft
          </div>

          <ExpandableSearch
            value={aircraftQuery}
            onChange={setAircraftQuery}
            placeholder="Callsign or ICAO24…"
            ariaLabel="Search aircraft by callsign or ICAO24"
            triggerLabel="Search callsign or ICAO24…"
          />

          {aircraftQuery.trim().length > 0 && (
            <div className="flex max-h-48 flex-col gap-1 overflow-y-auto ft-scroll">
              {matchingAircraft.length > 0 ? (
                matchingAircraft.map((aircraft) => {
                  const isSelected = aircraft.icao24 === selectedIcao24;
                  return (
                    <button
                      key={aircraft.icao24}
                      type="button"
                      onClick={() => {
                        onSelectAircraft(aircraft);
                        onCloseMobile();
                      }}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                        isSelected
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                          : 'border-transparent hover:border-blue-400/25 hover:bg-blue-500/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono font-medium text-slate-100">
                          {aircraft.callsign ?? '—'}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 uppercase">
                          {aircraft.icao24}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-sky-300/90 tabular-nums">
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
                <p className="px-2 py-1.5 text-[11px] text-slate-500">
                  No matching aircraft in current feed.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Saved Watchlist (Liquid Heart + Hold to Confirm clear) */}
        {savedAircraft.length > 0 && (
          <section className="flex shrink-0 flex-col gap-2 rounded-xl border border-rose-400/15 bg-rose-500/[0.03] p-2.5">
            <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold tracking-wider text-rose-300 uppercase">
              <span className="flex items-center gap-1.5">
                <Heart className="h-3.5 w-3.5 fill-rose-400/80 text-rose-300" />
                Watchlist
              </span>
              <span className="font-mono text-[10px] text-slate-400">{savedAircraft.length}</span>
            </div>

            <div className="flex max-h-36 flex-col gap-1 overflow-y-auto ft-scroll">
              {savedAircraft.map(({ icao24, live }) => (
                <div
                  key={icao24}
                  className="flex items-center justify-between gap-1 rounded-lg border border-white/5 bg-[#04070e]/70 px-2 py-1 text-xs"
                >
                  <button
                    type="button"
                    disabled={!live}
                    onClick={() => {
                      if (!live) return;
                      onSelectAircraft(live);
                      onCloseMobile();
                    }}
                    className="min-w-0 flex-1 text-left transition hover:text-sky-300 disabled:cursor-default disabled:opacity-55"
                  >
                    <div className="truncate font-mono text-[11px] text-slate-100">
                      {live?.callsign ?? icao24.toUpperCase()}
                    </div>
                    <div className="font-mono text-[9.5px] text-slate-500 uppercase">
                      {icao24} · {live ? 'LIVE' : 'OUT OF FEED'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(icao24)}
                    aria-label={`Remove ${icao24} from watchlist`}
                    className="rounded p-1 text-slate-500 transition hover:bg-white/10 hover:text-rose-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <HoldConfirmButton
              label="Hold to Clear Watchlist"
              confirmingLabel="Keep holding…"
              completedLabel="Watchlist Cleared"
              onConfirm={onClearWatchlist}
            />
          </section>
        )}

        {/* Imagery Layers & 3D Terrain */}
        <LayerTerrainControls
          activeLayer={activeLayer}
          terrainMode={terrainMode}
          ionTokenConfigured={ionTokenConfigured}
          layerWarning={layerWarning}
          terrainWarning={terrainWarning}
          onSelectLayer={onSelectLayer}
          onSelectTerrain={onSelectTerrain}
        />
      </aside>
    </>
  );
});
