import { memo } from 'react';
import { PanelLeftClose, PanelLeftOpen, Plane, Radio, Server } from 'lucide-react';
import type { AircraftStatusPayload } from '@flight-trace/shared';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { SocketConnectionState } from '@/hooks/useAircraftStream';
import type { BackendHealthState } from '@/hooks/useBackendHealth';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  health: BackendHealthState;
  connectionState: SocketConnectionState;
  feedStatus: AircraftStatusPayload | null;
  aircraftCount: number;
  onGoHome?: () => void;
}

export const TopBar = memo(function TopBar({
  sidebarOpen,
  onToggleSidebar,
  health,
  connectionState,
  feedStatus,
  aircraftCount,
  onGoHome,
}: TopBarProps) {
  const feedBadge = (() => {
    if (connectionState === 'disconnected') {
      return {
        dot: 'bg-rose-400',
        label: 'Disconnected',
        text: 'text-rose-300',
      };
    }
    if (connectionState === 'connecting' || feedStatus?.status === 'connecting') {
      return {
        dot: 'bg-sky-400 animate-pulse',
        label: 'Connecting',
        text: 'text-sky-300',
      };
    }
    if (feedStatus?.status === 'live') {
      return {
        dot: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]',
        label: 'Connected',
        text: 'text-emerald-300',
      };
    }
    if (feedStatus?.status === 'stale') {
      return {
        dot: 'bg-amber-400',
        label: 'Stale Data',
        text: 'text-amber-300',
      };
    }
    if (feedStatus?.status === 'offline' || feedStatus?.status === 'not_configured') {
      return {
        dot: 'bg-amber-400',
        label: 'Data Unavailable',
        text: 'text-amber-300',
      };
    }
    return {
      dot: 'bg-sky-400 animate-pulse',
      label: 'Connecting',
      text: 'text-sky-300',
    };
  })();

  const apiStatusConfig = {
    online: {
      dot: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]',
      label: 'API Online',
      text: 'text-emerald-300',
    },
    checking: {
      dot: 'bg-sky-400 animate-pulse',
      label: 'Checking',
      text: 'text-sky-300',
    },
    offline: {
      dot: 'bg-amber-400',
      label: 'API Offline',
      text: 'text-amber-300',
    },
  }[health.status];

  return (
    <header className="pointer-events-auto flex h-12 shrink-0 items-center justify-between gap-2 border-b border-blue-400/15 bg-[#050914]/92 px-3 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/[0.06] text-slate-300 transition hover:border-sky-400/40 hover:bg-blue-500/15 hover:text-white"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onGoHome}
          disabled={!onGoHome}
          title={onGoHome ? 'Return to Flight Trace overview' : undefined}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90 disabled:cursor-default disabled:hover:opacity-100"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/30 to-sky-400/15 text-sky-300 ring-1 ring-sky-400/45 shadow-[0_0_16px_rgba(56,189,248,0.18)]">
            <Plane className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-white">
              Flight Trace
              <span className="hidden rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wider text-sky-300 ring-1 ring-sky-400/30 sm:inline">
                LIVE 3D
              </span>
            </div>
            <div className="hidden text-[10px] tracking-[0.16em] text-slate-500 uppercase sm:block">
              Aviation Intelligence
            </div>
          </div>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="hidden items-center gap-1.5 rounded-full border border-blue-400/20 bg-blue-500/[0.06] px-2.5 py-1 text-[11px] sm:flex"
          title="Currently tracked aircraft from live OpenSky feed"
        >
          <Plane className="h-3 w-3 text-sky-400" />
          <span className="font-mono font-semibold text-white tabular-nums">
            {aircraftCount.toLocaleString('en-US')}
          </span>
          <span className="hidden text-slate-400 lg:inline">tracked</span>
        </div>

        <div
          className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px]"
          title={feedStatus?.message ?? 'Socket.IO real-time telemetry feed'}
        >
          <Radio className="h-3.5 w-3.5 text-sky-400/70" />
          <span className={`h-1.5 w-1.5 rounded-full ${feedBadge.dot}`} />
          <span className={`font-medium ${feedBadge.text}`}>{feedBadge.label}</span>
        </div>

        <div
          className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] md:flex"
          title={
            health.status === 'online' && health.data
              ? `Server v${health.data.version} • Uptime ${health.data.uptimeSeconds}s`
              : (health.error ?? 'Checking backend health endpoint')
          }
        >
          <Server className="h-3 w-3 text-slate-400" />
          <span className={`h-1.5 w-1.5 rounded-full ${apiStatusConfig.dot}`} />
          <span className={`font-medium ${apiStatusConfig.text}`}>{apiStatusConfig.label}</span>
        </div>

        <ThemeToggle />
      </div>
    </header>
  );
});
