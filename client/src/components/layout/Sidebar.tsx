import { memo, useMemo, useState } from 'react';
import {
  Heart,
  Layers,
  MapPin,
  Mountain,
  Plane,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AircraftState,
  ImageryLayerId,
  TerrainMode,
} from '@flight-trace/shared';
import {
  ExpandableSearch,
  HoldConfirmButton,
  SquashSwitch,
} from '@/components/ui/motion';
import { CAMERA_PRESETS } from '@/globe/cameraPresets';
import { IMAGERY_LAYERS } from '@/globe/imageryProviders';
import type { CameraPreset } from '@/types/globe';
import { formatAltitudeFeetShort, formatSpeedKnots } from '@/utils/aviationFormat';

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
  onSelectPreset: (preset: CameraPreset) => void;
  onSelectAircraft: (aircraft: AircraftState) => void;
}

const MAX_SEARCH_RESULTS = 20;
const VISIBLE_PRESETS = CAMERA_PRESETS.filter((preset) => preset.id !== 'global');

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
  onSelectPreset,
  onSelectAircraft,
}: SidebarProps) {
  const [aircraftQuery, setAircraftQuery] = useState('');
  const [regionQuery, setRegionQuery] = useState('');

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

  const filteredPresets = useMemo(() => {
    const query = regionQuery.trim().toLowerCase();
    if (!query) return VISIBLE_PRESETS;
    return VISIBLE_PRESETS.filter(
      (preset) =>
        preset.label.toLowerCase().includes(query) || preset.region.toLowerCase().includes(query),
    );
  }, [regionQuery]);

  // Live deterministic briefing derived strictly from actual received aircraft telemetry.
  const aiOverview = useMemo(() => {
    if (aircraftList.length === 0) return null;
    let airborne = 0;
    let onGround = 0;
    let highest: AircraftState | null = null;
    let highestAlt = -1;
    let fastest: AircraftState | null = null;
    let fastestSpeed = -1;
    const countryCounts = new Map<string, number>();

    for (const ac of aircraftList) {
      if (ac.onGround) {
        onGround++;
      } else {
        airborne++;
      }
      if (ac.originCountry) {
        countryCounts.set(ac.originCountry, (countryCounts.get(ac.originCountry) ?? 0) + 1);
      }
      const alt = ac.geometricAltitudeMeters ?? ac.barometricAltitudeMeters ?? -1;
      if (!ac.onGround && alt > highestAlt && alt < 65_000) {
        highestAlt = alt;
        highest = ac;
      }
      const spd = ac.groundSpeedMps ?? -1;
      if (!ac.onGround && spd > fastestSpeed && spd < 450) {
        fastestSpeed = spd;
        fastest = ac;
      }
    }

    let topCountry: string | null = null;
    let topCountryCount = 0;
    for (const [country, count] of countryCounts) {
      if (count > topCountryCount) {
        topCountry = country;
        topCountryCount = count;
      }
    }

    return {
      airborne,
      onGround,
      countryCount: countryCounts.size,
      topCountry,
      topCountryCount,
      highest,
      highestAlt,
      fastest,
      fastestSpeed,
    };
  }, [aircraftList]);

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
      {/* Mobile backdrop for overlay drawer */}
      <button
        type="button"
        aria-label="Close sidebar"
        onClick={onCloseMobile}
        className="pointer-events-auto absolute inset-0 z-10 bg-black/55 backdrop-blur-[2px] md:hidden"
      />

      <aside className="ft-scroll pointer-events-auto absolute inset-y-0 left-0 z-20 flex h-full w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-blue-400/15 bg-[#060b16]/92 p-3.5 text-slate-200 shadow-2xl backdrop-blur-xl md:relative md:z-auto md:my-3 md:ml-4 md:h-[calc(100%-1.5rem)] md:rounded-2xl md:border md:shadow-[0_12px_36px_rgba(0,0,0,0.42)]">
        {/* Mobile drawer header */}
        <div className="flex items-center justify-between md:hidden">
          <span className="text-[11px] font-semibold tracking-widest text-sky-300 uppercase">
            Flight Trace Controls
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* AI Overview (derived strictly from live telemetry) */}
        <section className="rounded-xl border border-blue-400/15 bg-gradient-to-b from-blue-500/[0.06] to-transparent p-3">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            AI Overview
          </div>

          {aiOverview ? (
            <div className="space-y-2.5">
              <p className="text-[11px] leading-relaxed text-slate-300">
                Currently tracking{' '}
                <span className="font-semibold text-white tabular-nums">
                  {aiOverview.airborne.toLocaleString('en-US')}
                </span>{' '}
                airborne and{' '}
                <span className="font-semibold text-white tabular-nums">
                  {aiOverview.onGround.toLocaleString('en-US')}
                </span>{' '}
                on-ground aircraft across{' '}
                <span className="font-semibold text-white tabular-nums">
                  {aiOverview.countryCount}
                </span>{' '}
                regions
                {aiOverview.topCountry ? (
                  <>
                    . Most active:{' '}
                    <span className="font-medium text-sky-300">{aiOverview.topCountry}</span> (
                    <span className="tabular-nums">
                      {aiOverview.topCountryCount.toLocaleString('en-US')}
                    </span>
                    ).
                  </>
                ) : (
                  '.'
                )}
              </p>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                {aiOverview.highest && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAircraft(aiOverview.highest!);
                      onCloseMobile();
                    }}
                    className="rounded-lg border border-white/10 bg-[#04070e]/75 p-2 text-left transition hover:border-sky-400/40 hover:bg-blue-500/10"
                  >
                    <div className="text-[9.5px] text-slate-500 uppercase">Highest</div>
                    <div className="mt-0.5 truncate font-mono font-semibold text-white">
                      {aiOverview.highest.callsign ?? aiOverview.highest.icao24.toUpperCase()}
                    </div>
                    <div className="mt-0.5 font-mono text-sky-300 tabular-nums">
                      {formatAltitudeFeetShort(aiOverview.highestAlt)}
                    </div>
                  </button>
                )}

                {aiOverview.fastest && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAircraft(aiOverview.fastest!);
                      onCloseMobile();
                    }}
                    className="rounded-lg border border-white/10 bg-[#04070e]/75 p-2 text-left transition hover:border-amber-400/40 hover:bg-amber-500/10"
                  >
                    <div className="text-[9.5px] text-slate-500 uppercase">Fastest</div>
                    <div className="mt-0.5 truncate font-mono font-semibold text-white">
                      {aiOverview.fastest.callsign ?? aiOverview.fastest.icao24.toUpperCase()}
                    </div>
                    <div className="mt-0.5 font-mono text-amber-300 tabular-nums">
                      {formatSpeedKnots(aiOverview.fastestSpeed)}
                    </div>
                  </button>
                )}
              </div>

              <p className="text-[9.5px] text-slate-500">
                Summary generated live from observed OpenSky positions.
              </p>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-slate-400">
              Waiting for live aircraft telemetry to generate an airspace overview…
            </p>
          )}
        </section>

        {/* Live Aircraft Search (Search Expand) */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <Plane className="h-3.5 w-3.5 text-sky-400" />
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
          <section className="flex flex-col gap-2 rounded-xl border border-rose-400/15 bg-rose-500/[0.03] p-2.5">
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

        {/* Geographic View Jump */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <MapPin className="h-3.5 w-3.5 text-sky-400" />
            Navigate Globe
          </div>

          <ExpandableSearch
            value={regionQuery}
            onChange={setRegionQuery}
            placeholder="Filter regions…"
            ariaLabel="Filter globe camera presets"
            triggerLabel="Filter regions…"
          />

          <div className="flex flex-col gap-1">
            {filteredPresets.length > 0 ? (
              filteredPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectPreset(preset);
                    onCloseMobile();
                  }}
                  className="group flex items-center justify-between rounded-lg border border-transparent px-2.5 py-1.5 text-left text-xs transition hover:border-blue-400/25 hover:bg-blue-500/10"
                >
                  <span className="font-medium text-slate-200 group-hover:text-sky-200">
                    {preset.label}
                  </span>
                  <span className="text-[10px] text-slate-500 group-hover:text-slate-400">
                    {preset.region}
                  </span>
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
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <Mountain className="h-3.5 w-3.5 text-sky-400" />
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
      </aside>
    </>
  );
});
