import { useState } from 'react';
import { Compass, Gauge, Mountain, TrendingUp } from 'lucide-react';
import { useScrollReveal } from '@/hooks/useScrollReveal';

type FlightPhaseId = 'climb' | 'cruise' | 'approach';

interface PhaseProfile {
  id: FlightPhaseId;
  label: string;
  altitudeFt: number;
  groundSpeedKts: number;
  headingDeg: number;
  verticalFpm: number;
  pitchDeg: number;
  progress: number;
  note: string;
}

const PHASES: readonly PhaseProfile[] = [
  {
    id: 'climb',
    label: 'Climb',
    altitudeFt: 18400,
    groundSpeedKts: 342,
    headingDeg: 286,
    verticalFpm: 2150,
    pitchDeg: 6.4,
    progress: 0.28,
    note: 'Positive vertical rate derived from live ADS-B telemetry.',
  },
  {
    id: 'cruise',
    label: 'Cruise',
    altitudeFt: 38000,
    groundSpeedKts: 488,
    headingDeg: 304,
    verticalFpm: 0,
    pitchDeg: 0.0,
    progress: 0.58,
    note: 'Observed cyan trail separates smoothly from verified amber route.',
  },
  {
    id: 'approach',
    label: 'Approach',
    altitudeFt: 6200,
    groundSpeedKts: 214,
    headingDeg: 271,
    verticalFpm: -1450,
    pitchDeg: -3.2,
    progress: 0.84,
    note: 'Descending glide profile tracked with timestamped interpolation.',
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
      id="telemetry"
      ref={ref}
      className={`relative border-t border-cyan-400/10 bg-[#040916]/60 px-6 py-24 sm:px-10 lg:py-32 ${
        visible ? 'ft-reveal is-visible' : 'ft-reveal'
      }`}
    >
      <div className="pointer-events-none absolute right-0 top-1/4 h-80 w-80 rounded-full bg-amber-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-amber-300 uppercase">
              <span className="h-px w-8 bg-amber-400/70" />
              02 / Flight Paths &amp; Live Telemetry
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Observed history behind. Verified destination ahead.
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-white/10 bg-[#060d1c] p-1">
            {PHASES.map((item) => {
              const active = item.id === phase.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPhaseId(item.id)}
                  className={`rounded-lg px-4 py-2 font-mono text-xs font-medium tracking-wider uppercase transition ${
                    active
                      ? 'bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-400/45'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Corridor Visualizer */}
          <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#050b18]/90 p-5 sm:p-6 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] tracking-wider uppercase">
                <span className="flex items-center gap-2 text-cyan-300">
                  <span className="h-0.5 w-6 border-t-2 border-dotted border-cyan-400" />
                  Observed Trail (Actual)
                </span>
                <span className="flex items-center gap-2 text-amber-300">
                  <span className="h-0.5 w-6 border-t-2 border-dashed border-amber-400" />
                  Verified Route (Planned)
                </span>
              </div>
              <span className="rounded bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] tracking-widest text-slate-400 ring-1 ring-white/10 uppercase">
                Schematic Preview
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

                {/* Altitude reference lines */}
                {[55, 105, 155, 195].map((y, idx) => (
                  <g key={y}>
                    <line
                      x1="40"
                      y1={y}
                      x2="680"
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="2 6"
                    />
                    <text
                      x="32"
                      y={y + 3}
                      textAnchor="end"
                      fill="rgba(148,163,184,0.55)"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {['FL400', 'FL260', 'FL120', 'GND'][idx]}
                    </text>
                  </g>
                ))}

                {/* Soft area under curve */}
                <path
                  d={`M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2} L ${x2} 195 L ${x0} 195 Z`}
                  fill="url(#ft-corridor-fill)"
                />

                {/* Full planned amber dashed route */}
                <path
                  d={`M ${x0} ${y0} Q ${cx} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                  strokeDasharray="8 7"
                  className="ft-animate-dash"
                  opacity="0.78"
                />

                {/* Observed cyan dotted trail clipped up to aircraft position */}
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

                {/* Origin & Destination pins */}
                <g transform={`translate(${x0}, ${y0})`}>
                  <circle r="5" fill="#22d3ee" />
                  <circle r="11" fill="none" stroke="rgba(34,211,238,0.4)" />
                  <text
                    y="24"
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    OMDB
                  </text>
                  <text
                    y="36"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    25.25°N 55.37°E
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
                    fontFamily="JetBrains Mono, monospace"
                  >
                    EGLL
                  </text>
                  <text
                    y="36"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    51.47°N 0.45°W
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
                When route metadata is unavailable, Flight Trace displays only the observed path.
              </span>
            </p>
          </div>

          {/* Flight Deck Telemetry Readouts */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-4">
            {/* Heading Compass Card */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#070f20]/90 p-5">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-slate-400 uppercase">
                  <Compass className="h-3.5 w-3.5 text-cyan-400" />
                  Heading / Track
                </div>
                <div className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
                  {String(phase.headingDeg).padStart(3, '0')}°
                </div>
                <div className="mt-1 font-mono text-[10px] text-cyan-300">TRUE NORTH REF</div>
              </div>
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-cyan-400/25 bg-[#040a16]">
                <span className="absolute top-1.5 font-mono text-[9px] text-slate-400">N</span>
                <span className="absolute bottom-1.5 font-mono text-[9px] text-slate-500">S</span>
                <span className="absolute right-2 font-mono text-[9px] text-slate-500">E</span>
                <span className="absolute left-2 font-mono text-[9px] text-slate-500">W</span>
                <div
                  className="h-14 w-0.5 origin-center bg-gradient-to-t from-transparent via-cyan-400 to-amber-400 transition-transform duration-500"
                  style={{ transform: `rotate(${phase.headingDeg}deg)` }}
                />
                <div className="absolute h-2 w-2 rounded-full bg-white" />
              </div>
            </div>

            {/* Altitude / Speed / Vertical Speed Stack */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-slate-400 uppercase">
                  <Mountain className="h-3.5 w-3.5 text-cyan-400" />
                  Altitude
                </div>
                <div className="mt-2 font-mono text-xl font-semibold text-white tabular-nums">
                  {phase.altitudeFt.toLocaleString('en-US')}
                </div>
                <div className="font-mono text-[10px] text-slate-500">FT GEOM / BARO</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-slate-400 uppercase">
                  <Gauge className="h-3.5 w-3.5 text-amber-400" />
                  Ground Speed
                </div>
                <div className="mt-2 font-mono text-xl font-semibold text-amber-300 tabular-nums">
                  {phase.groundSpeedKts}
                </div>
                <div className="font-mono text-[10px] text-slate-500">KNOTS GS</div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#070f20]/90 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-slate-400 uppercase">
                  <TrendingUp className="h-3.5 w-3.5 text-lime-400" />
                  Vertical Rate
                </div>
                <span className="font-mono text-xs font-semibold text-lime-300 tabular-nums">
                  {phase.verticalFpm > 0 ? `+${phase.verticalFpm}` : phase.verticalFpm} ft/min
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-lime-400 to-amber-400 transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(8, ((phase.verticalFpm + 2500) / 5000) * 100))}%`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[9px] text-slate-500">
                <span>DESCENT</span>
                <span>LEVEL ({phase.pitchDeg.toFixed(1)}°)</span>
                <span>CLIMB</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
