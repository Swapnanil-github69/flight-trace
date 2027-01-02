import { memo, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Box,
  Clock,
  Crosshair,
  Gauge,
  Loader2,
  Navigation,
  Plane,
  Route,
  Video,
  X,
} from 'lucide-react';
import type {
  AircraftMetadata,
  AircraftState,
  CameraFollowMode,
  FlightRouteInfo,
} from '@flight-trace/shared';
import { resolveAircraftModel } from '@/aircraft/AircraftModelRegistry';
import {
  GlideTabs,
  LiquidHeartButton,
  SkeletonHandoff,
  SquashSwitch,
} from '@/components/ui/motion';
import {
  formatAltitudeDual,
  formatGroundSpeedDual,
  formatHeadingDegrees,
  formatPositionSource,
  formatRelativeTime,
  formatUtcTimestamp,
  formatVerticalRateDual,
} from '@/utils/aviationFormat';
import { formatLatitude, formatLongitude } from '@/utils/format';

const EARTH_RADIUS_M = 6_371_000;
const MIN_SPEED_FOR_ETA_MPS = 45;

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

function formatClockLocal(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDurationShort(durationMs: number): string {
  const totalMinutes = Math.max(0, Math.round(durationMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

interface AircraftInfoPanelProps {
  aircraft: AircraftState;
  metadata: AircraftMetadata | null;
  route: FlightRouteInfo | null;
  isLoadingMetadata: boolean;
  isLoadingRoute: boolean;
  isStale: boolean;
  modelsEnabled: boolean;
  showTrail: boolean;
  showRoute: boolean;
  followMode: CameraFollowMode;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onToggleModels: () => void;
  onToggleTrail: () => void;
  onToggleRoute: () => void;
  onChangeFollowMode: (mode: CameraFollowMode) => void;
  onCenter: (aircraft: AircraftState) => void;
  onClose: () => void;
}

const FOLLOW_OPTIONS: Array<{ id: CameraFollowMode; label: string }> = [
  { id: 'free', label: 'Free' },
  { id: 'top', label: 'Top' },
  { id: 'behind', label: 'Behind' },
  { id: 'side', label: 'Side' },
  { id: 'orbit', label: 'Orbit' },
];

export const AircraftInfoPanel = memo(function AircraftInfoPanel({
  aircraft,
  metadata,
  route,
  isLoadingMetadata,
  isLoadingRoute,
  isStale,
  modelsEnabled,
  showTrail,
  showRoute,
  followMode,
  isFavorite,
  onToggleFavorite,
  onToggleModels,
  onToggleTrail,
  onToggleRoute,
  onChangeFollowMode,
  onCenter,
  onClose,
}: AircraftInfoPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

  const verticalRate = aircraft.verticalRateMps;
  const isClimbing = verticalRate !== null && verticalRate > 0.5;
  const isDescending = verticalRate !== null && verticalRate < -0.5;
  const resolvedModel = resolveAircraftModel(metadata?.icaoTypeCode);

  const aircraftTitle =
    metadata && !metadata.unavailable
      ? [metadata.manufacturer, metadata.typeName ?? metadata.icaoTypeCode]
          .filter(Boolean)
          .join(' ') || null
      : null;

  const hasVerifiedRoute = Boolean(route && !route.unavailable && (route.origin || route.destination));

  return (
    <aside
      aria-label="Selected aircraft telemetry"
      className="ft-panel-enter ft-scroll pointer-events-auto absolute top-3 right-3 z-20 flex max-h-[calc(100%-6rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2.5 overflow-y-auto rounded-xl border border-blue-400/25 bg-[#060b16]/94 p-3.5 text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4 shrink-0 text-amber-300" />
            <h2 className="truncate font-mono text-base font-semibold tracking-wide text-white">
              {aircraft.callsign ?? 'No Callsign'}
            </h2>
            {route?.flightNumber && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 ring-1 ring-amber-400/30">
                {route.flightNumber}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-sky-300 uppercase ring-1 ring-sky-400/25">
              {aircraft.icao24}
            </span>
            {metadata?.icaoTypeCode && (
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-indigo-200 uppercase ring-1 ring-indigo-400/30">
                {metadata.icaoTypeCode}
              </span>
            )}
            <span
              className={`rounded px-1.5 py-0.5 font-medium ${
                aircraft.onGround
                  ? 'bg-slate-700/70 text-slate-200'
                  : 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25'
              }`}
            >
              {aircraft.onGround ? 'On Ground' : 'Airborne'}
            </span>
            {isStale && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300 ring-1 ring-amber-400/30">
                Stale
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <LiquidHeartButton active={isFavorite} onToggle={onToggleFavorite} size="md" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close aircraft panel"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Verified Route (Origin -> Destination) */}
      <div className="rounded-lg border border-amber-400/15 bg-amber-500/[0.04] p-2.5 text-[11px]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
            <Route className="h-3 w-3" />
            Verified Route
          </span>
          {isLoadingRoute && <Loader2 className="h-3 w-3 animate-spin text-amber-300" />}
          {route?.source && !isLoadingRoute && (
            <span className="font-mono text-[9px] text-slate-500">{route.source}</span>
          )}
        </div>

        <SkeletonHandoff
          loading={isLoadingRoute}
          skeleton={
            <div className="space-y-1.5">
              <div className="flex justify-between gap-4">
                <div className="ft-shimmer h-4 w-12 rounded bg-white/[0.06]" />
                <div className="ft-shimmer h-4 w-12 rounded bg-white/[0.06]" />
              </div>
              <div className="ft-shimmer h-2.5 w-2/3 rounded bg-white/[0.05]" />
            </div>
          }
        >
          {hasVerifiedRoute ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-sm font-semibold text-white">
                    {route?.origin?.iata ?? route?.origin?.icao ?? '—'}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {route?.origin?.municipality ?? route?.origin?.name ?? 'Unavailable'}
                  </div>
                </div>
                <div className="shrink-0 text-amber-300/80">→</div>
                <div className="min-w-0 text-right">
                  <div className="font-mono text-sm font-semibold text-amber-200">
                    {route?.destination?.iata ?? route?.destination?.icao ?? '—'}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {route?.destination?.municipality ?? route?.destination?.name ?? 'Unavailable'}
                  </div>
                </div>
              </div>
              {route?.airlineName && (
                <div className="text-[10px] text-slate-300">
                  Airline: <span className="text-white">{route.airlineName}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[10px] leading-relaxed text-slate-500">
              Destination unavailable for this callsign. Only the observed cyan trail is shown.
            </p>
          )}
        </SkeletonHandoff>
      </div>

      {/* Display Toggles (Squash Switch: 3D Model, Trail, Route) */}
      <div className="space-y-1.5">
        <SquashSwitch
          compact
          label="3D Aircraft Model"
          checked={modelsEnabled}
          onChange={onToggleModels}
          accent="sky"
        />
        <SquashSwitch
          compact
          label="Observed Trail (Cyan)"
          checked={showTrail}
          onChange={onToggleTrail}
          accent="cyan"
        />
        <SquashSwitch
          compact
          label="Verified Route (Amber)"
          checked={showRoute}
          onChange={onToggleRoute}
          accent="amber"
        />
      </div>

      {/* Camera Follow Perspectives (Liquid Glide Tabs) */}
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          <Video className="h-3 w-3 text-sky-400" />
          Camera Follow
        </div>
        <GlideTabs
          compact
          ariaLabel="Camera follow mode"
          options={FOLLOW_OPTIONS}
          value={followMode}
          onChange={onChangeFollowMode}
          className="w-full"
        />
      </div>

      {/* Enriched Aircraft Metadata */}
      <div className="rounded-lg border border-blue-400/15 bg-blue-500/[0.04] p-2.5 text-[11px]">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
            <Box className="h-3 w-3" />
            Aircraft Identity
          </span>
          {isLoadingMetadata && <Loader2 className="h-3 w-3 animate-spin text-sky-400" />}
          {metadata?.source && !isLoadingMetadata && (
            <span className="font-mono text-[9px] text-slate-500">{metadata.source}</span>
          )}
        </div>

        <SkeletonHandoff
          loading={isLoadingMetadata}
          skeleton={
            <div className="grid grid-cols-2 gap-2">
              <div className="ft-shimmer col-span-2 h-4 w-4/5 rounded bg-white/[0.06]" />
              <div className="ft-shimmer h-3 w-2/3 rounded bg-white/[0.05]" />
              <div className="ft-shimmer h-3 w-3/4 rounded bg-white/[0.05]" />
            </div>
          }
        >
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            <div className="col-span-2">
              <dt className="text-[10px] text-slate-500 uppercase">Type / Model</dt>
              <dd className="font-medium text-white">{aircraftTitle ?? 'Unavailable'}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-slate-500 uppercase">Registration</dt>
              <dd className="font-mono text-slate-200">{metadata?.registration ?? 'Unavailable'}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-slate-500 uppercase">Operator</dt>
              <dd className="truncate text-slate-200" title={metadata?.operator ?? undefined}>
                {metadata?.operator ?? 'Unavailable'}
              </dd>
            </div>
          </dl>
        </SkeletonHandoff>

        <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-1.5 text-[10px]">
          <span className="text-slate-500">3D Asset</span>
          <span
            className={
              resolvedModel.isFallback
                ? 'font-medium text-amber-300/90'
                : 'font-medium text-emerald-300'
            }
          >
            {resolvedModel.isFallback ? 'Generic fallback' : resolvedModel.displayName}
          </span>
        </div>
      </div>

      {/* Primary Flight Telemetry */}
      <div className="grid grid-cols-1 gap-2 text-xs">
        <div className="rounded-lg border border-white/5 bg-[#04070e]/80 p-2.5">
          <div className="flex items-center justify-between text-[10px] tracking-wider text-slate-500 uppercase">
            <span>Barometric Altitude</span>
            <span className="text-sky-400/80">QNH</span>
          </div>
          <div className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
            {formatAltitudeDual(aircraft.barometricAltitudeMeters)}
          </div>
          <div className="mt-1 text-[10px] text-slate-400 tabular-nums">
            Geometric: {formatAltitudeDual(aircraft.geometricAltitudeMeters)}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-white/5 bg-[#04070e]/80 p-2.5">
            <div className="flex items-center gap-1 text-[10px] tracking-wider text-slate-500 uppercase">
              <Gauge className="h-3 w-3 text-sky-400/70" />
              <span>Speed</span>
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-white tabular-nums">
              {formatGroundSpeedDual(aircraft.groundSpeedMps)}
            </div>
          </div>

          <div className="rounded-lg border border-white/5 bg-[#04070e]/80 p-2.5">
            <div className="flex items-center gap-1 text-[10px] tracking-wider text-slate-500 uppercase">
              <Navigation className="h-3 w-3 text-sky-400/70" />
              <span>Track</span>
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-white tabular-nums">
              {formatHeadingDegrees(aircraft.headingDegrees)}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-white/5 bg-[#04070e]/80 p-2.5">
          <div className="flex items-center justify-between text-[10px] tracking-wider text-slate-500 uppercase">
            <span>Vertical Rate</span>
            {isClimbing && <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />}
            {isDescending && <ArrowDownRight className="h-3.5 w-3.5 text-amber-400" />}
          </div>
          <div className="mt-1 font-mono text-xs font-medium text-white tabular-nums">
            {formatVerticalRateDual(verticalRate)}
          </div>
        </div>
      </div>

      {/* Coordinates & Source */}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-white/10 pt-2.5 text-[11px]">
        <div>
          <dt className="text-[10px] text-slate-500 uppercase">Latitude</dt>
          <dd className="font-mono text-slate-200 tabular-nums">
            {aircraft.latitude !== null ? formatLatitude(aircraft.latitude) : 'Unavailable'}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] text-slate-500 uppercase">Longitude</dt>
          <dd className="font-mono text-slate-200 tabular-nums">
            {aircraft.longitude !== null ? formatLongitude(aircraft.longitude) : 'Unavailable'}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] text-slate-500 uppercase">Origin Country</dt>
          <dd className="truncate text-slate-200">{aircraft.originCountry ?? 'Unavailable'}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-slate-500 uppercase">Squawk / Source</dt>
          <dd className="font-mono text-slate-200">
            {aircraft.squawk ?? '—'} · {formatPositionSource(aircraft.positionSource)}
          </dd>
        </div>
      </dl>

      {/* Timestamps */}
      <div className="space-y-1 border-t border-white/10 pt-2 text-[10px] text-slate-400">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Last Contact</span>
          <span className="font-mono text-slate-300">
            {formatRelativeTime(aircraft.lastContactMs, nowMs)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Position Update</span>
          <span className="font-mono text-slate-300">
            {aircraft.positionUpdatedMs !== null
              ? formatUtcTimestamp(aircraft.positionUpdatedMs)
              : 'Unavailable'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Position Provider</span>
          <span className="text-slate-300">{aircraft.provider}</span>
        </div>
      </div>

      {/* Zoom closely to inspect 3D GLB aircraft model */}
      <button
        type="button"
        onClick={() => onCenter(aircraft)}
        disabled={aircraft.latitude === null || aircraft.longitude === null}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/40 bg-blue-500/20 px-3 py-2 text-xs font-medium text-sky-100 transition hover:bg-blue-500/30 disabled:opacity-40"
      >
        <Crosshair className="h-3.5 w-3.5" />
        Zoom to 3D Aircraft
      </button>
    </aside>
  );
});
