import { memo, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Crosshair,
  Gauge,
  Navigation,
  Plane,
  Radio,
  X,
} from 'lucide-react';
import type { AircraftState } from '@flight-trace/shared';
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

interface AircraftInfoPanelProps {
  aircraft: AircraftState;
  isStale: boolean;
  onCenter: (aircraft: AircraftState) => void;
  onClose: () => void;
}

export const AircraftInfoPanel = memo(function AircraftInfoPanel({
  aircraft,
  isStale,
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

  return (
    <aside
      aria-label="Selected aircraft telemetry"
      className="ft-scroll pointer-events-auto absolute top-3 right-3 z-20 flex max-h-[calc(100%-6rem)] w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-3 overflow-y-auto rounded-xl border border-blue-400/25 bg-[#060b16]/94 p-3.5 text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Plane className="h-4 w-4 shrink-0 text-amber-300" />
            <h2 className="truncate font-mono text-base font-semibold tracking-wide text-white">
              {aircraft.callsign ?? 'No Callsign'}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-sky-300 uppercase ring-1 ring-sky-400/25">
              ICAO24 {aircraft.icao24}
            </span>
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

        <button
          type="button"
          onClick={onClose}
          aria-label="Close aircraft panel"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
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

      {/* Unavailable Enrichment Fields (Never Fabricated) */}
      <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-[10px] text-slate-400">
        <div className="mb-1 flex items-center gap-1.5 font-medium text-slate-300">
          <Radio className="h-3 w-3 text-sky-400/70" />
          Metadata Not Supplied by OpenSky
        </div>
        <p className="leading-relaxed text-slate-500">
          Registration, airline, aircraft type, and route are unavailable in the OpenSky live state
          vector feed and are never fabricated.
        </p>
      </div>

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
          <span className="text-slate-500">Provider</span>
          <span className="text-slate-300">{aircraft.provider}</span>
        </div>
      </div>

      {/* One-shot Center Action (Phase 4 adds continuous camera follow) */}
      <button
        type="button"
        onClick={() => onCenter(aircraft)}
        disabled={aircraft.latitude === null || aircraft.longitude === null}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/40 bg-blue-500/20 px-3 py-2 text-xs font-medium text-sky-100 transition hover:bg-blue-500/30 disabled:opacity-40"
      >
        <Crosshair className="h-3.5 w-3.5" />
        Center on Aircraft
      </button>
    </aside>
  );
});
