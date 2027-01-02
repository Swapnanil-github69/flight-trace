import { memo, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gauge,
  Loader2,
  Navigation,
  X,
} from 'lucide-react';
import { MacWindowDots } from '@/components/ui/MacWindowDots';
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
  formatAltitudeFeetShort,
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
  minimized?: boolean;
  onToggleMinimize?: () => void;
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
  minimized = false,
  onToggleMinimize,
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

  // Derive honest speed-based takeoff & arrival estimates strictly from verified
  // airport coordinates and real observed ground speed (never fabricated).
  const speedMps =
    !aircraft.onGround &&
    aircraft.groundSpeedMps !== null &&
    aircraft.groundSpeedMps >= MIN_SPEED_FOR_ETA_MPS
      ? aircraft.groundSpeedMps
      : null;

  const distFromOriginM =
    hasVerifiedRoute &&
    aircraft.latitude !== null &&
    aircraft.longitude !== null &&
    route?.origin?.latitude != null &&
    route.origin.longitude != null
      ? haversineMeters(
          route.origin.latitude,
          route.origin.longitude,
          aircraft.latitude,
          aircraft.longitude,
        )
      : null;

  const distToDestM =
    hasVerifiedRoute &&
    aircraft.latitude !== null &&
    aircraft.longitude !== null &&
    route?.destination?.latitude != null &&
    route.destination.longitude != null
      ? haversineMeters(
          aircraft.latitude,
          aircraft.longitude,
          route.destination.latitude,
          route.destination.longitude,
        )
      : null;

  const estElapsedMs =
    distFromOriginM !== null && speedMps !== null ? (distFromOriginM / speedMps) * 1000 : null;
  const estRemainingMs =
    distToDestM !== null && speedMps !== null ? (distToDestM / speedMps) * 1000 : null;
  const estTakeoffEpochMs = estElapsedMs !== null ? nowMs - estElapsedMs : null;
  const estArrivalEpochMs = estRemainingMs !== null ? nowMs + estRemainingMs : null;
  const routeProgressPct =
    distFromOriginM !== null && distToDestM !== null && distFromOriginM + distToDestM > 0
      ? Math.min(99, Math.max(1, (distFromOriginM / (distFromOriginM + distToDestM)) * 100))
      : null;

  if (minimized) {
    const liveAlt = aircraft.onGround
      ? 'GND'
      : formatAltitudeFeetShort(
          aircraft.geometricAltitudeMeters ?? aircraft.barometricAltitudeMeters,
        );
    const liveSpeed =
      aircraft.groundSpeedMps !== null ? `${Math.round(aircraft.groundSpeedMps * 1.94384)} kt` : '—';
    const followLabel =
      followMode !== 'free' ? FOLLOW_OPTIONS.find((opt) => opt.id === followMode)?.label : null;

    return (
      <div
        role="region"
        aria-label="Minimized tracked aircraft"
        style={{ fontFamily: 'var(--font-panel)' }}
        className="ft-glass-window ft-panel-enter pointer-events-auto absolute right-[4.5rem] bottom-7 left-3 z-20 flex items-center gap-2 rounded-2xl border border-white/15 bg-[#06080c]/72 p-2 text-slate-200 shadow-[0_14px_40px_rgba(0,0,0,0.62)] backdrop-blur-2xl md:right-auto md:max-w-[23rem]"
      >
        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label="Expand aircraft details"
          title="Expand aircraft details"
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-0.5 text-left transition hover:bg-white/[0.06]"
        >
          <img
            src="/images/flight-trace-mark.jpg"
            alt=""
            className="h-8 w-8 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-bold tracking-tight text-white">
                {aircraft.callsign ?? aircraft.icao24.toUpperCase()}
              </span>
              {followLabel && (
                <span className="shrink-0 rounded-full bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-sky-300 uppercase ring-1 ring-sky-400/30">
                  {followLabel}
                </span>
              )}
              {isStale && (
                <span className="shrink-0 rounded bg-amber-500/15 px-1 py-0.5 text-[9px] font-semibold text-amber-300">
                  Stale
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-slate-400 tabular-nums">
              <span className="text-sky-300">{liveAlt}</span>
              <span>·</span>
              <span>{liveSpeed}</span>
              <span className="hidden uppercase sm:inline">· {aircraft.icao24}</span>
            </div>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300">
            <ChevronUp className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Stop tracking aircraft"
          title="Stop tracking aircraft"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Selected aircraft telemetry"
      style={{ fontFamily: 'var(--font-panel)' }}
      className="ft-glass-window ft-panel-enter ft-scroll pointer-events-auto absolute top-14 right-3 z-20 flex max-h-[calc(100%-4.5rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2.5 overflow-y-auto rounded-2xl border border-white/14 bg-[#06080c]/72 p-3.5 text-slate-200 shadow-[0_18px_48px_rgba(0,0,0,0.62)] backdrop-blur-2xl md:top-3 md:max-h-[calc(100%-1.5rem)]"
    >
      {/* macOS-style window dots */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.06] pb-2">
        <MacWindowDots
          onClose={onClose}
          closeLabel="Close aircraft panel"
          onMinimize={onToggleMinimize}
          minimizeLabel="Minimize & keep tracking"
        />
        <span className="text-[9.5px] font-medium tracking-wider text-slate-500 uppercase">
          Flight Details
        </span>
      </div>

      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <img
              src="/images/flight-trace-mark.jpg"
              alt=""
              className="h-5 w-5 shrink-0 rounded-md object-cover"
            />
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
          {onToggleMinimize && (
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Minimize aircraft panel"
              title="Minimize & keep tracking"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          )}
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
      <div className="shrink-0 rounded-lg border border-amber-400/15 bg-amber-500/[0.04] p-2.5 text-[11px]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
            <img
              src="/images/feature-flight-paths.jpg"
              alt=""
              className="h-4 w-4 rounded object-cover"
            />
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

      {/* Takeoff & Estimated Arrival Panel */}
      <div className="shrink-0 rounded-lg border border-white/10 bg-[#04070e]/70 p-2.5 text-[11px]">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
            <img
              src="/images/icon-speed.jpg"
              alt=""
              className="h-4 w-4 rounded object-cover"
            />
            Flight Timing
          </span>
          {(estTakeoffEpochMs !== null || estArrivalEpochMs !== null) && (
            <span className="font-mono text-[9px] text-slate-500 uppercase">Speed Est.</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-white/5 bg-white/[0.02] p-2">
            <div className="text-[9.5px] text-slate-500 uppercase">Est. Takeoff</div>
            {estTakeoffEpochMs !== null && estElapsedMs !== null ? (
              <>
                <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                  ~{formatClockLocal(estTakeoffEpochMs)}
                </div>
                <div className="text-[9.5px] text-slate-400 tabular-nums">
                  {formatDurationShort(estElapsedMs)} ago
                </div>
              </>
            ) : (
              <div className="mt-1 text-[10.5px] text-slate-500">Unavailable</div>
            )}
          </div>

          <div className="rounded-md border border-white/5 bg-white/[0.02] p-2">
            <div className="text-[9.5px] text-slate-500 uppercase">Est. Arrival</div>
            {estArrivalEpochMs !== null && estRemainingMs !== null ? (
              <>
                <div className="mt-0.5 font-mono text-sm font-semibold text-amber-200 tabular-nums">
                  ~{formatClockLocal(estArrivalEpochMs)}
                </div>
                <div className="text-[9.5px] text-slate-400 tabular-nums">
                  in {formatDurationShort(estRemainingMs)}
                </div>
              </>
            ) : (
              <div className="mt-1 text-[10.5px] text-slate-500">Unavailable</div>
            )}
          </div>
        </div>

        {routeProgressPct !== null && (
          <div className="mt-2.5">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-500"
                style={{ width: `${routeProgressPct.toFixed(1)}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[9px] text-slate-500 tabular-nums">
              <span>{route?.origin?.iata ?? route?.origin?.icao ?? 'DEP'}</span>
              <span>{Math.round(routeProgressPct)}% complete</span>
              <span>{route?.destination?.iata ?? route?.destination?.icao ?? 'ARR'}</span>
            </div>
          </div>
        )}

        <p className="mt-2 text-[9.5px] leading-relaxed text-slate-500">
          {estTakeoffEpochMs !== null || estArrivalEpochMs !== null
            ? 'Estimated from great-circle distance & current ground speed (exact schedule not provided by feed).'
            : 'Exact takeoff and arrival times are not provided by the live feed; estimates appear when route & speed are known.'}
        </p>
      </div>

      {/* Display Toggles (Squash Switch: 3D Model, Trail, Route) */}
      <div className="shrink-0 space-y-1.5">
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
      <div className="shrink-0 rounded-lg border border-white/10 bg-white/[0.02] p-2">
        <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          <img
            src="/images/icon-globe.jpg"
            alt=""
            className="h-4 w-4 rounded object-cover"
          />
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
      <div className="shrink-0 rounded-lg border border-blue-400/15 bg-blue-500/[0.04] p-2.5 text-[11px]">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
            <img
              src="/images/feature-aircraft-3d.jpg"
              alt=""
              className="h-4 w-4 rounded object-cover"
            />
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
      <div className="grid shrink-0 grid-cols-1 gap-2 text-xs">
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
      <dl className="grid shrink-0 grid-cols-2 gap-x-3 gap-y-2 border-t border-white/10 pt-2.5 text-[11px]">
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
      <div className="shrink-0 space-y-1 border-t border-white/10 pt-2 text-[10px] text-slate-400">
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
        className="flex w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-sky-400/40 bg-blue-500/20 px-3 py-2 text-xs font-medium text-sky-100 transition hover:bg-blue-500/30 disabled:opacity-40"
      >
        <Crosshair className="h-3.5 w-3.5" />
        Zoom to 3D Aircraft
      </button>
    </aside>
  );
});
