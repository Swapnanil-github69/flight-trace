import { memo, useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import type { AircraftState, AircraftStatusPayload } from '@flight-trace/shared';
import type { MovementMonitorStats } from '@/aircraft/AircraftRenderingService';
import type { PipelineDiagnostics, SocketConnectionState } from '@/hooks/useAircraftStream';
import { formatRelativeTime } from '@/utils/aviationFormat';

interface MovementDebugPanelProps {
  connectionState: SocketConnectionState;
  feedStatus: AircraftStatusPayload | null;
  diagnostics: PipelineDiagnostics;
  aircraftCount: number;
  selectedAircraft: AircraftState | null;
  getMonitorStats: () => MovementMonitorStats;
}

type MonitorBadge = 'LIVE' | 'WAITING FOR UPDATE' | 'STALE' | 'DISCONNECTED' | 'API ERROR';

function badgeClass(badge: MonitorBadge): string {
  switch (badge) {
    case 'LIVE':
      return 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/40';
    case 'WAITING FOR UPDATE':
      return 'bg-sky-500/20 text-sky-300 ring-sky-400/40';
    case 'STALE':
      return 'bg-amber-500/20 text-amber-300 ring-amber-400/40';
    case 'DISCONNECTED':
    case 'API ERROR':
      return 'bg-rose-500/20 text-rose-300 ring-rose-400/40';
  }
}

export const MovementDebugPanel = memo(function MovementDebugPanel({
  connectionState,
  feedStatus,
  diagnostics,
  aircraftCount,
  selectedAircraft,
  getMonitorStats,
}: MovementDebugPanelProps) {
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stats, setStats] = useState<MovementMonitorStats>({
    animatingCount: 0,
    avgBufferSize: 0,
    clockAdvancing: false,
    clockShouldAnimate: true,
    selectedStatus: null,
    selectedBufferSize: 0,
    selectedLastTwo: [],
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
      setStats(getMonitorStats());
    }, 1_000);
    setStats(getMonitorStats());
    return () => window.clearInterval(id);
  }, [getMonitorStats]);

  const badge: MonitorBadge = (() => {
    if (connectionState === 'disconnected') return 'DISCONNECTED';
    if (feedStatus?.status === 'offline') return 'API ERROR';
    if (feedStatus?.status === 'stale' || feedStatus?.isStale) return 'STALE';
    if (stats.animatingCount > 0 && feedStatus?.status === 'live') return 'LIVE';
    return 'WAITING FOR UPDATE';
  })();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-blue-400/20 bg-[#060b16]/88 px-2.5 py-1.5 font-mono text-[10px] font-medium text-slate-200 shadow-lg backdrop-blur-xl transition hover:border-sky-400/50 hover:bg-blue-500/15"
      >
        <Activity className="h-3 w-3 text-sky-400" />
        <span className={`rounded px-1 py-0.5 text-[9px] ring-1 ${badgeClass(badge)}`}>
          {badge}
        </span>
      </button>
    );
  }

  const unchanged = Math.max(
    0,
    diagnostics.lastReceivedCount - diagnostics.lastChangedCoordinatesCount,
  );
  const secondsSinceUpdate =
    diagnostics.lastFrontendUpdateMs !== null
      ? Math.max(0, Math.round((nowMs - diagnostics.lastFrontendUpdateMs) / 1000))
      : null;

  const prevSample = stats.selectedLastTwo.length >= 2 ? stats.selectedLastTwo[0] : null;
  const currSample =
    stats.selectedLastTwo.length >= 1
      ? stats.selectedLastTwo[stats.selectedLastTwo.length - 1]
      : null;

  const selectedBadge: MonitorBadge = (() => {
    if (!stats.selectedStatus) return 'WAITING FOR UPDATE';
    if (stats.selectedStatus === 'moving') return 'LIVE';
    if (stats.selectedStatus === 'stale') return 'STALE';
    return 'WAITING FOR UPDATE';
  })();

  return (
    <div className="pointer-events-auto w-80 rounded-xl border border-blue-400/25 bg-[#060b16]/94 p-3 font-mono text-[10px] text-slate-300 shadow-2xl backdrop-blur-xl">
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
        <div className="flex items-center gap-2">
          <Activity className="h-3 w-3 text-sky-400" />
          <span className="font-semibold tracking-wider text-sky-300 uppercase">
            Movement Monitor
          </span>
          <span className={`rounded px-1.5 py-0.5 text-[9px] ring-1 ${badgeClass(badge)}`}>
            {badge}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close movement monitor"
          className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-x-2 gap-y-1">
        <dt className="text-slate-500">Backend Polling</dt>
        <dd className={feedStatus?.status === 'live' ? 'text-emerald-300' : 'text-amber-300'}>
          {feedStatus?.status ?? 'unknown'} ({Math.round(diagnostics.pollIntervalMs / 1000)}s)
        </dd>

        <dt className="text-slate-500">Last API Fetch</dt>
        <dd className="text-slate-200">{formatRelativeTime(feedStatus?.lastUpdatedMs ?? null, nowMs)}</dd>

        <dt className="text-slate-500">Last Socket.IO</dt>
        <dd className="text-slate-200">
          {formatRelativeTime(diagnostics.lastFrontendUpdateMs, nowMs)} (#
          {diagnostics.updatesReceivedCount})
        </dd>

        <dt className="text-slate-500">Since Last Update</dt>
        <dd className="text-sky-300">{secondsSinceUpdate !== null ? `${secondsSinceUpdate}s` : '—'}</dd>

        <dt className="text-slate-500">Aircraft Count</dt>
        <dd className="text-white">{aircraftCount.toLocaleString('en-US')}</dd>

        <dt className="text-slate-500">Changed Positions</dt>
        <dd className="text-emerald-300">
          {diagnostics.lastChangedCoordinatesCount.toLocaleString('en-US')}
        </dd>

        <dt className="text-slate-500">Unchanged Positions</dt>
        <dd className="text-slate-400">{unchanged.toLocaleString('en-US')}</dd>

        <dt className="text-slate-500">Moving Right Now</dt>
        <dd className={stats.animatingCount > 0 ? 'text-cyan-300' : 'text-amber-300'}>
          {stats.animatingCount.toLocaleString('en-US')}
        </dd>

        <dt className="text-slate-500">Avg Buffer Size</dt>
        <dd className="text-slate-200">{stats.avgBufferSize.toFixed(1)} samples</dd>

        <dt className="text-slate-500">Cesium Clock</dt>
        <dd className={stats.clockAdvancing ? 'text-emerald-300' : 'text-amber-300'}>
          {stats.clockAdvancing ? 'ADVANCING' : stats.clockShouldAnimate ? 'IDLE' : 'PAUSED'}
        </dd>
      </dl>

      <div className="mt-2 border-t border-white/10 pt-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
            Selected Aircraft
          </span>
          {selectedAircraft && (
            <span className={`rounded px-1 py-0.5 text-[9px] ring-1 ${badgeClass(selectedBadge)}`}>
              {selectedBadge}
            </span>
          )}
        </div>
        {selectedAircraft ? (
          <div className="space-y-0.5 text-[10px]">
            <div>
              <span className="text-slate-500">ID:</span>{' '}
              <span className="text-amber-300 uppercase">{selectedAircraft.icao24}</span>{' '}
              <span className="text-slate-400">
                ({selectedAircraft.callsign ?? '—'}) · buf={stats.selectedBufferSize}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Prev:</span>{' '}
              {prevSample
                ? `${prevSample.lat.toFixed(4)}, ${prevSample.lon.toFixed(4)}`
                : 'Awaiting 2nd point'}
            </div>
            <div>
              <span className="text-slate-500">Curr:</span>{' '}
              {currSample
                ? `${currSample.lat.toFixed(4)}, ${currSample.lon.toFixed(4)}`
                : 'Unavailable'}
            </div>
            {prevSample && currSample && (
              <div className="text-emerald-300">
                Δlat {(currSample.lat - prevSample.lat).toFixed(5)}°, Δlon{' '}
                {(currSample.lon - prevSample.lon).toFixed(5)}°
              </div>
            )}
          </div>
        ) : (
          <div className="text-slate-500">Select an aircraft to inspect its buffer & status.</div>
        )}
      </div>
    </div>
  );
});
