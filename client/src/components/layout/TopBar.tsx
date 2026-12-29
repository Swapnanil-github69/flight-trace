import { PanelLeftClose, PanelLeftOpen, Plane, Radio, Server } from 'lucide-react';
import type { BackendHealthState } from '@/hooks/useBackendHealth';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  health: BackendHealthState;
}

export function TopBar({ sidebarOpen, onToggleSidebar, health }: TopBarProps) {
  const apiStatusConfig = {
    online: {
      dot: 'bg-emerald-400',
      label: 'API Online',
      text: 'text-emerald-300',
    },
    checking: {
      dot: 'bg-sky-400 animate-pulse',
      label: 'Checking API',
      text: 'text-sky-300',
    },
    offline: {
      dot: 'bg-amber-400',
      label: 'API Offline',
      text: 'text-amber-300',
    },
  }[health.status];

  return (
    <header className="pointer-events-auto flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#070b12]/90 px-3 backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" />
          )}
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30">
            <Plane className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-slate-100">Flight Trace</div>
            <div className="hidden text-[10px] tracking-wider text-slate-500 uppercase sm:block">
              3D Aviation Platform
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] md:flex"
          title={
            health.data?.aviationProvider.note ??
            'Live OpenSky Network integration is scheduled for Phase 3.'
          }
        >
          <Radio className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-slate-400">OpenSky Feed:</span>
          <span className="font-medium text-slate-200">Phase 3 Pending</span>
        </div>

        <div
          className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px]"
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
      </div>
    </header>
  );
}
