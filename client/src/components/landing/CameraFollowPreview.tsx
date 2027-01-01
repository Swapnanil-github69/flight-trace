import { useState } from 'react';
import { ArrowUpRight, Camera, Eye, Orbit, ShieldCheck } from 'lucide-react';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { AIRPORT_HUBS } from './geoData';

type PerspectiveId = 'top' | 'behind' | 'side' | 'orbit';

interface PerspectiveSpec {
  id: PerspectiveId;
  label: string;
  range: string;
  pitch: string;
  summary: string;
  /** Camera position in SVG viewBox (-160..160, -100..100) around aircraft at (0, 8). */
  camX: number;
  camY: number;
}

const PERSPECTIVES: readonly PerspectiveSpec[] = [
  {
    id: 'top',
    label: 'Top-Down',
    range: '1,600 m',
    pitch: '−88°',
    summary: 'Overhead tactical view aligned with the aircraft’s true heading vector.',
    camX: 0,
    camY: -78,
  },
  {
    id: 'behind',
    label: 'Behind',
    range: '420 m',
    pitch: '−16°',
    summary: 'Chase-camera perspective tracking along the horizon ahead of the nose.',
    camX: -118,
    camY: -20,
  },
  {
    id: 'side',
    label: 'Side Profile',
    range: '420 m',
    pitch: '−10°',
    summary: 'Lateral inspection highlighting fuselage profile, altitude, and climb angle.',
    camX: 16,
    camY: 66,
  },
  {
    id: 'orbit',
    label: 'Free Orbit',
    range: 'Custom',
    pitch: 'Unlocked',
    summary: 'Lock onto the moving airframe while freely rotating, tilting, and zooming.',
    camX: 98,
    camY: -46,
  },
] as const;

interface CameraFollowPreviewProps {
  onLaunch: () => void;
}

export function CameraFollowPreview({ onLaunch }: CameraFollowPreviewProps) {
  const [perspectiveId, setPerspectiveId] = useState<PerspectiveId>('behind');
  const { ref, visible } = useScrollReveal<HTMLElement>();
  const active = PERSPECTIVES.find((p) => p.id === perspectiveId) ?? PERSPECTIVES[1]!;

  return (
    <section
      id="follow"
      ref={ref}
      className={`relative border-t border-cyan-400/10 px-6 py-24 sm:px-10 lg:py-32 ${
        visible ? 'ft-reveal is-visible' : 'ft-reveal'
      }`}
    >
      <div className="pointer-events-none absolute left-1/4 bottom-0 h-72 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-lime-300 uppercase">
              <span className="h-px w-8 bg-lime-400/70" />
              03 / Explore &amp; Follow
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Lock on. Choose your vantage point.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
              Select any live aircraft on the globe to inspect telemetry, hydrate its observed trail,
              and switch smoothly between four tracking perspectives without resetting your view on
              incoming updates.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {PERSPECTIVES.map((item) => {
                const isActive = item.id === active.id;
                const Icon =
                  item.id === 'orbit' ? Orbit : item.id === 'top' ? Eye : Camera;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPerspectiveId(item.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                      isActive
                        ? 'border-cyan-400/55 bg-cyan-500/15 text-white shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                        : 'border-white/10 bg-[#060d1c]/80 text-slate-400 hover:border-white/25 hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-cyan-300' : 'text-slate-500'}`} />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-lime-400/20 bg-lime-500/[0.04] p-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />
              <div className="text-xs leading-relaxed text-slate-300">
                <span className="font-semibold text-white">Real telemetry only.</span> Missing
                fields stay explicitly marked unavailable. The built-in Movement Monitor reports live
                polling health, buffer depth, and Cesium clock status.
              </div>
            </div>
          </div>

          {/* Interactive Perspective Diagram */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-[#071124]/95 to-[#040813]/95 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 font-mono text-[11px]">
                <span className="text-cyan-300 uppercase">Follow Mode // {active.label}</span>
                <span className="text-slate-400">
                  RNG <span className="text-white">{active.range}</span> • PITCH{' '}
                  <span className="text-amber-300">{active.pitch}</span>
                </span>
              </div>

              <div className="my-4 h-60 sm:h-64">
                <svg viewBox="-170 -105 340 210" className="h-full w-full">
                  {/* Orbit ring */}
                  <ellipse
                    cx="0"
                    cy="8"
                    rx="118"
                    ry="58"
                    fill="none"
                    stroke="rgba(56,189,248,0.16)"
                    strokeDasharray="4 6"
                  />

                  {/* Camera frustum cone */}
                  <polygon
                    points={`${active.camX},${active.camY} -16,0 16,18`}
                    fill="rgba(34,211,238,0.11)"
                    stroke="rgba(34,211,238,0.38)"
                    strokeWidth="1"
                    style={{ transition: 'all 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />

                  {/* Line of sight */}
                  <line
                    x1={active.camX}
                    y1={active.camY}
                    x2="0"
                    y2="8"
                    stroke="#22d3ee"
                    strokeWidth="1.2"
                    strokeDasharray="3 4"
                    style={{ transition: 'all 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />

                  {/* Stylized isometric aircraft */}
                  <g transform="translate(0, 8)">
                    <path
                      d="M 48 0 L 14 -6 L -6 -34 L -16 -32 L -4 -6 L -30 -5 L -40 -16 L -46 -15 L -38 0 L -46 15 L -40 16 L -30 5 L -4 6 L -16 32 L -6 34 L 14 6 Z"
                      fill="#0b1f3d"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                    />
                    <circle cx="0" cy="0" r="3" fill="#facc15" />
                  </g>

                  {/* Camera node */}
                  <g
                    transform={`translate(${active.camX}, ${active.camY})`}
                    style={{ transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  >
                    <circle r="11" fill="#061224" stroke="#f59e0b" strokeWidth="1.6" />
                    <circle r="3.5" fill="#f59e0b" />
                  </g>
                </svg>
              </div>

              <p className="border-t border-white/10 pt-3 text-xs text-slate-400">
                {active.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Real-World Airport Hub Coordinate Strip */}
        <div className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-mono text-[11px] tracking-[0.2em] text-slate-400 uppercase">
              Global Hub Coordinates • WGS-84
            </span>
            <button
              type="button"
              onClick={onLaunch}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-300 transition hover:text-white"
            >
              Open on 3D globe <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {AIRPORT_HUBS.slice(0, 6).map((hub) => {
              const dotClass =
                hub.accent === 'amber'
                  ? 'bg-amber-400'
                  : hub.accent === 'lime'
                    ? 'bg-lime-400'
                    : 'bg-cyan-400';
              return (
                <button
                  key={hub.icao}
                  type="button"
                  onClick={onLaunch}
                  className="group rounded-xl border border-white/10 bg-[#060d1c]/80 p-3 text-left transition hover:border-cyan-400/40 hover:bg-[#0a152b]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-white">{hub.icao}</span>
                    <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  </div>
                  <div className="mt-1 text-xs text-slate-300 group-hover:text-cyan-200">
                    {hub.city}
                  </div>
                  <div className="mt-1 font-mono text-[9.5px] text-slate-500 tabular-nums">
                    {Math.abs(hub.lat).toFixed(2)}°{hub.lat >= 0 ? 'N' : 'S'}{' '}
                    {Math.abs(hub.lon).toFixed(2)}°{hub.lon >= 0 ? 'E' : 'W'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
