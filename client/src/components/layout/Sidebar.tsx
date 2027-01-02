import { memo, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Heart,
  Layers,
  MapPin,
  Mountain,
  Plane,
  Radar,
  X,
} from 'lucide-react';
import type {
  AircraftState,
  AircraftStatusPayload,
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
import type { PipelineDiagnostics, SocketConnectionState } from '@/hooks/useAircraftStream';
import type { CameraPreset } from '@/types/globe';
import { formatAltitudeFeetShort, formatRelativeTime } from '@/utils/aviationFormat';

interface SidebarProps {
  open: boolean;
  activeLayer: ImageryLayerId;
  terrainMode: TerrainMode;
  ionTokenConfigured: boolean;
  layerWarning: string | null;
  terrainWarning: string | null;
  connectionState: SocketConnectionState;
  feedStatus: AircraftStatusPayload | null;
  diagnostics: PipelineDiagnostics;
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

export const Sidebar = memo(function Sidebar({
  open,
  activeLayer,
  terrainMode,
  ionTokenConfigured,
  layerWarning,
  terrainWarning,
  connectionState,
  feedStatus,
  diagnostics,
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
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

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
    if (!query) return CAMERA_PRESETS;
    return CAMERA_PRESETS.filter(
      (preset) =>
        preset.label.toLowerCase().includes(query) || preset.region.toLowerCase().includes(query),
    );
  }, [regionQuery]);

  const savedAircraft = useMemo(() => {
    if (favorites.length === 0) return [];
    const byId = new Map<string, AircraftState>();
    for (const ac of aircraftList) {
      byId.set(ac.icao24.toLowerCase(), ac);
    }
    return favorites.map((icao24) => ({ icao24, live: byId.get(icao24) ?? null }));
  }, [aircraftList, favorites]);

  if (!open) return null;

  const isStale = Boolean(feedStatus?.isStale);
  const statusPill = (() => {
    if (connectionState === 'disconnected') return { label: 'OFFLINE', cls: 'text-rose-300 bg-rose-500/15 ring-rose-400/30' };
    if (feedStatus?.status === 'live') return { label: 'LIVE', cls: 'text-emerald-300 bg-emerald-500/15 ring-emerald-400/30' };
    if (feedStatus?.status === 'stale') return { label: 'STALE', cls: 'text-amber-300 bg-amber-500/15 ring-amber-400/30' };
    if (feedStatus?.status === 'offline' || feedStatus?.status === 'not_configured') {
      return { label: 'UNAVAILABLE', cls: 'text-amber-300 bg-amber-500/15 ring-amber-400/30' };
    }
    return { label: 'SYNCING', cls: 'text-sky-300 bg-blue-500/15 ring-sky-400/25' };
  })();

  return (
    <>
      {/* Mobile backdrop for overlay drawer */}
      <button
        type="button"
        aria-label="Close sidebar"
        onClick={onCloseMobile}
        className="pointer-events-auto absolute inset-0 z-10 bg-black/55 backdrop-blur-[2px] md:hidden"
      />

      <aside className="ft-scroll pointer-events-auto absolute inset-y-0 left-0 z-20 flex h-full w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-blue-400/15 bg-[#060b16]/92 p-3.5 text-slate-200 shadow-2xl backdrop-blur-xl md:relative md:z-auto md:shadow-none">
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

        {/* Live Data Feed Status */}
        <section className="rounded-xl border border-blue-400/15 bg-gradient-to-b from-blue-500/[0.06] to-transparent p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Radar className="h-3.5 w-3.5 text-sky-400" />
              Live Traffic Feed
            </div>
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ring-1 ${statusPill.cls}`}>
              {statusPill.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg border border-white/5 bg-[#04070e]/75 p-2">
              <div className="text-slate-500">Tracked</div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-white">
                {aircraftList.length.toLocaleString('en-US')}
              </div>
            </div>
            <div className="rounded-lg border border-white/5 bg-[#04070e]/75 p-2">
              <div className="text-slate-500">Last Update</div>
              <div className="mt-1 font-mono text-[11px] text-slate-300">
                {formatRelativeTime(feedStatus?.lastUpdatedMs ?? null, nowMs)}
              </div>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
            {feedStatus?.message ?? 'Connecting to Flight Trace live telemetry stream…'}
          </p>

          {feedStatus && (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
              <span>
                Mode:{' '}
                <span className="text-slate-300 uppercase">
                  {feedStatus.authMode === 'oauth2'
                    ? 'OAuth2'
                    : feedStatus.authMode === 'anonymous'
                      ? 'Anonymous'
                      : 'None'}
                </span>
              </span>
              {feedStatus.rateLimitRemaining !== null && (
                <span className="font-mono">
                  Credits: <span className="text-slate-300">{feedStatus.rateLimitRemaining}</span>
                </span>
              )}
            </div>
          )}

          {isStale && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[10px] text-amber-200">
              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
              <span>Showing last cached snapshot. Live refresh will resume automatically.</span>
            </div>
          )}

          {/* Compact Pipeline Diagnostics */}
          <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 border-t border-white/5 pt-2 font-mono text-[10px] text-slate-400">
            <div>
              <dt className="text-slate-500">Poll</dt>
              <dd className="text-slate-200">{Math.round(diagnostics.pollIntervalMs / 1000)}s</dd>
            </div>
            <div>
              <dt className="text-slate-500">Moved</dt>
              <dd className="text-sky-300">
                {diagnostics.lastChangedCoordinatesCount.toLocaleString('en-US')}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Received</dt>
              <dd className="text-slate-200">
                {diagnostics.lastReceivedCount.toLocaleString('en-US')}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Stale (&gt;2m)</dt>
              <dd className={diagnostics.staleAircraftCount > 0 ? 'text-amber-300' : 'text-slate-200'}>
                {diagnostics.staleAircraftCount.toLocaleString('en-US')}
              </dd>
            </div>
            <div className="col-span-2 flex justify-between text-[9px] text-slate-500">
              <span>UI Update</span>
              <span className="text-slate-300">
                {formatRelativeTime(diagnostics.lastFrontendUpdateMs, nowMs)}
              </span>
            </div>
          </dl>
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
