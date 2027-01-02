import { useState } from 'react';
import { GlideTabs } from '@/components/ui/motion';
import { useScrollReveal } from '@/hooks/useScrollReveal';

type FlightPhaseId = 'takeoff' | 'cruise' | 'landing';

interface PhaseProfile {
  id: FlightPhaseId;
  label: string;
  altitudeFt: number;
  speedKnots: number;
  directionDeg: number;
  directionText: string;
  verticalFpm: number;
  statusText: string;
  progress: number;
  note: string;
}

const PHASES: readonly PhaseProfile[] = [
  {
    id: 'takeoff',
    label: 'Taking Off',
    altitudeFt: 18400,
    speedKnots: 342,
    directionDeg: 286,
    directionText: 'Heading Northwest',
    verticalFpm: 2150,
    statusText: 'Climbing',
    progress: 0.28,
    note: 'Watch an aircraft climb higher as fresh position updates come in.',
  },
  {
    id: 'cruise',
    label: 'Cruising',
    altitudeFt: 38000,
    speedKnots: 488,
    directionDeg: 304,
    directionText: 'Heading Northwest',
    verticalFpm: 0,
    statusText: 'Steady flight',
    progress: 0.58,
    note: "Follow the dotted path behind the plane and see where it's headed when available.",
  },
  {
    id: 'landing',
    label: 'Landing',
    altitudeFt: 6200,
    speedKnots: 214,
    directionDeg: 271,
    directionText: 'Heading West',
    verticalFpm: -1450,
    statusText: 'Descending',
    progress: 0.84,
    note: 'See altitude and speed gradually come down as the journey nears arrival.',
  },
] as const;

export function TelemetryStory() {
  const [phaseId, setPhaseId] = useState<FlightPhaseId>('cruise');
  const { ref, visible } = useScrollReveal<HTMLElement>();
  const phase = PHASES.find((p) => p.id === phaseId) ?? PHASES[1]!;

  // Calculate marker position along the quadratic corridor curve
  const t = phase.progress;
  const x0 = 60;
  const y0 = 195;
  const cx = 360;
  const cy = 22;
  const x2 = 660;
  const y2 = 195;
  const inv = 1 - t;
  const px = inv * inv * x0 + 2 * inv * t * cx + t * t * x2;
  const py = inv * inv * y0 + 2 * inv * t * cy + t * t * y2;

  const dx = 2 * inv * (cx - x0) + 2 * t * (x2 - cx);
  const dy = 2 * inv * (cy - y0) + 2 * t * (y2 - cy);
  const tangentDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  return (
    <section
      id="journeys"
      ref={ref}
      className={`relative border-t border-cyan-400/10 bg-[#040916]/60 px-6 py-24 sm:px-10 lg:py-32 ${
        visible ? 'ft-reveal is-visible' : 'ft-reveal'
      }`}
    >
      <div className="pointer-events-none absolute right-0 top-1/4 h-80 w-80 rounded-full bg-amber-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-amber-300 uppercase">
              <span className="h-px w-8 bg-amber-400/70" />
              Follow Every Journey
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Watch Every Journey Unfold.
            </h2>
          </div>

          <GlideTabs
            ariaLabel="Flight stage preview"
            options={PHASES.map((p) => ({ id: p.id, label: p.label }))}
            value={phase.id}
            onChange={setPhaseId}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Journey Path Visual */}
          <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#050b18]/90 p-5 sm:p-6 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="flex items-center gap-2 text-cyan-300">
                  <span className="h-0.5 w-6 border-t-2 border-dotted border-cyan-400" />
                  Where it has been
                </span>
                <span className="flex items-center gap-2 text-amber-300">
                  <span className="h-0.5 w-6 border-t-2 border-dashed border-amber-400" />
                  Where it&apos;s heading (when known)
                </span>
              </div>
              <span className="rounded bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-400 ring-1 ring-white/10">
                Example Preview
              </span>
            </div>

            <div className="relative h-60 w-full sm:h-72">
              <svg viewBox="0 0 720 245" className="h-full w-full">
                <defs>
                  <linearGradient id="ft-corridor-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Altitude guide lines */}
                {[55, 105, 155, 195].map((y, idx) => (
                  <g key={y}>
                    <line
                      x1="50"
                      y1={y}
                      x2="680"
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="2 6"
                    />
                    <text
                      x="42"
                      y={y + 3}
                      textAnchor="end"
                      fill="rgba(148,163,184,0.6)"
                      fontSize="9"
                      fontFamily="Inter, sans-serif"
                    >
                      {['40k ft', '26k ft', '12k ft', 'Ground'][idx]}
                    </text>
                  </g>
                ))}

                {/* Soft area under curve */}
                <path
                  d={`M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2} L ${x2} 195 L ${x0} 195 Z`}
                  fill="url(#ft-corridor-fill)"
                />

                {/* Dashed destination route */}
                <path
                  d={`M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                  strokeDasharray="8 7"
                  className="ft-animate-dash"
                  opacity="0.78"
                />

                {/* Dotted travelled path clipped up to aircraft position */}
                <path
                  d={`M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray="2 9"
                  pathLength={100}
                  style={{
                    strokeDashoffset: 0,
                    clipPath: `inset(0 ${Math.max(0, (1 - phase.progress) * 100 - 4)}% 0 0)`,
                    transition: 'clip-path 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />

                {/* Departure & Arrival cities */}
                <g transform={`translate(${x0}, ${y0})`}>
                  <circle r="5" fill="#22d3ee" />
                  <circle r="11" fill="none" stroke="rgba(34,211,238,0.4)" />
                  <text
                    y="24"
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                    fontFamily="Inter, sans-serif"
                  >
                    Dubai
                  </text>
                  <text
                    y="36"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9"
                    fontFamily="Inter, sans-serif"
                  >
                    Departure
                  </text>
                </g>

                <g transform={`translate(${x2}, ${y2})`}>
                  <circle r="5" fill="#f59e0b" />
                  <circle r="11" fill="none" stroke="rgba(245,158,11,0.45)" />
                  <text
                    y="24"
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize="11"
                    fontFamily="Inter, sans-serif"
                  >
                    London
                  </text>
                  <text
                    y="36"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9"
                    fontFamily="Inter, sans-serif"
                  >
                    Destination
                  </text>
                </g>

                {/* Altitude drop line */}
                <line
                  x1={px}
                  y1={py}
                  x2={px}
                  y2={195}
                  stroke="rgba(56,189,248,0.35)"
                  strokeDasharray="3 4"
                  className="transition-all duration-500"
                />

                {/* Aircraft marker */}
                <g
                  transform={`translate(${px}, ${py}) rotate(${tangentDeg})`}
                  style={{ transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                >
                  <circle r="16" fill="rgba(34,211,238,0.16)" />
                  <path
                    d="M 14 0 L 4 2.5 L -2 11 L -5 11 L -1.5 2.5 L -9 1.8 L -11.5 6 L -13 6 L -10.8 0 L -13 -6 L -11.5 -6 L -9 -1.8 L -1.5 -2.5 L -5 -11 L -2 -11 L 4 -2.5 Z"
                    fill="#f8fafc"
                    stroke="#03060d"
                    strokeWidth="0.9"
                  />
                </g>
              </svg>
            </div>

            <p className="mt-2 border-t border-white/10 pt-3 text-xs text-slate-400">
              {phase.note}{' '}
              <span className="text-slate-500">
                If a flight&apos;s destination isn&apos;t available, you&apos;ll still see the path
                it has already flown.
              </span>
            </p>
          </div>

          {/* Everyday Flight Readings */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-4">
            {/* Direction Card */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#070f20]/90 p-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                  <img
                    src="/images/icon-direction.jpg"
                    alt=""
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/15"
                  />
                  Direction
                </div>
                <div className="mt-2 text-3xl font-semibold text-white tabular-nums">
                  {String(phase.directionDeg).padStart(3, '0')}°
                </div>
                <div className="mt-1 text-xs text-cyan-300">{phase.directionText}</div>
              </div>
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-cyan-400/25 bg-[#040a16]">
                <span className="absolute top-1.5 text-[9px] font-medium text-slate-400">N</span>
                <span className="absolute bottom-1.5 text-[9px] text-slate-500">S</span>
                <span className="absolute right-2 text-[9px] text-slate-500">E</span>
                <span className="absolute left-2 text-[9px] text-slate-500">W</span>
                <div
                  className="h-14 w-0.5 origin-center bg-gradient-to-t from-transparent via-cyan-400 to-amber-400 transition-transform duration-500"
                  style={{ transform: `rotate(${phase.directionDeg}deg)` }}
                />
                <div className="absolute h-2 w-2 rounded-full bg-white" />
              </div>
            </div>

            {/* Height & Speed */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                  <img
                    src="/images/icon-altitude.jpg"
                    alt=""
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/15"
                  />
                  Altitude
                </div>
                <div className="mt-2 text-xl font-semibold text-white tabular-nums">
                  {phase.altitudeFt.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-slate-500">feet high</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                  <img
                    src="/images/icon-speed.jpg"
                    alt=""
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/15"
                  />
                  Speed
                </div>
                <div className="mt-2 text-xl font-semibold text-amber-300 tabular-nums">
                  {phase.speedKnots}
                </div>
                <div className="text-[11px] text-slate-500">knots</div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                  <img
                    src="/images/icon-climb.jpg"
                    alt=""
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/15"
                  />
                  Climb or Descent
                </div>
                <span className="text-xs font-semibold text-cyan-300 tabular-nums">
                  {phase.statusText}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(8, ((phase.verticalFpm + 2500) / 5000) * 100))}%`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] text-slate-500">
                <span>Descending</span>
                <span>Level</span>
                <span>Climbing</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
