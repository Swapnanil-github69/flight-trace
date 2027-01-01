import { useState } from 'react';
import { Database, Layers, Radio } from 'lucide-react';
import { useScrollReveal } from '@/hooks/useScrollReveal';

interface FleetSpec {
  icao: string;
  name: string;
  manufacturer: string;
  category: string;
  wingspanM: number;
  lengthM: number;
  cruiseMach: string;
  ceilingFt: string;
  modelFile: string;
  engines: 2 | 4;
  /** Visual scale relative to A380's 79.8m wingspan for accurate side-by-side proportion. */
  wingRatio: number;
  fuselageRatio: number;
  accent: string;
}

const FLEET_SPECS: readonly FleetSpec[] = [
  {
    icao: 'A388',
    name: 'Airbus A380-800',
    manufacturer: 'Airbus',
    category: 'Super Heavy Widebody',
    wingspanM: 79.8,
    lengthM: 72.7,
    cruiseMach: 'M 0.85',
    ceilingFt: '43,000 ft',
    modelFile: 'airbus-a380.glb',
    engines: 4,
    wingRatio: 1,
    fuselageRatio: 1,
    accent: '#22d3ee',
  },
  {
    icao: 'A359',
    name: 'Airbus A350-900',
    manufacturer: 'Airbus',
    category: 'Long-Range Widebody',
    wingspanM: 64.8,
    lengthM: 66.8,
    cruiseMach: 'M 0.85',
    ceilingFt: '43,100 ft',
    modelFile: 'airbus-a350.glb',
    engines: 2,
    wingRatio: 0.81,
    fuselageRatio: 0.92,
    accent: '#38bdf8',
  },
  {
    icao: 'B789',
    name: 'Boeing 787-9 Dreamliner',
    manufacturer: 'Boeing',
    category: 'Long-Range Widebody',
    wingspanM: 60.1,
    lengthM: 62.8,
    cruiseMach: 'M 0.85',
    ceilingFt: '43,000 ft',
    modelFile: 'boeing-787.glb',
    engines: 2,
    wingRatio: 0.75,
    fuselageRatio: 0.86,
    accent: '#f59e0b',
  },
  {
    icao: 'A320',
    name: 'Airbus A320 / A20N',
    manufacturer: 'Airbus',
    category: 'Single-Aisle Narrowbody',
    wingspanM: 35.8,
    lengthM: 37.6,
    cruiseMach: 'M 0.78',
    ceilingFt: '39,800 ft',
    modelFile: 'airbus-a320.glb',
    engines: 2,
    wingRatio: 0.48,
    fuselageRatio: 0.56,
    accent: '#38bdf8',
  },
  {
    icao: 'B738',
    name: 'Boeing 737-800 / MAX 8',
    manufacturer: 'Boeing',
    category: 'Single-Aisle Narrowbody',
    wingspanM: 35.8,
    lengthM: 39.5,
    cruiseMach: 'M 0.79',
    ceilingFt: '41,000 ft',
    modelFile: 'boeing-737.glb',
    engines: 2,
    wingRatio: 0.48,
    fuselageRatio: 0.58,
    accent: '#a3e635',
  },
] as const;

function AircraftBlueprint({ spec }: { spec: FleetSpec }) {
  const w = 132 * spec.wingRatio;
  const f = 108 * spec.fuselageRatio;
  const bodyW = spec.engines === 4 ? 14 : 11;
  const tailW = 46 * spec.wingRatio;
  const sweep = 26 * spec.wingRatio;
  const wingRootY = -f * 0.14;
  const tailY = f * 0.78;
  const innerEngX = w * 0.3;
  const outerEngX = w * 0.58;

  return (
    <svg
      viewBox="-170 -145 340 290"
      className="h-full w-full drop-shadow-[0_0_24px_rgba(34,211,238,0.18)]"
      role="img"
      aria-label={`${spec.name} overhead blueprint silhouette`}
    >
      <defs>
        <linearGradient id="ft-airframe" x1="0" y1="-1" x2="0" y2="1">
          <stop offset="0%" stopColor={spec.accent} stopOpacity="0.34" />
          <stop offset="55%" stopColor="#1e3a8a" stopOpacity="0.28" />
          <stop offset="100%" stopColor={spec.accent} stopOpacity="0.16" />
        </linearGradient>
      </defs>

      {/* Crosshair & radar calibration circles */}
      <circle cx="0" cy="0" r="126" fill="none" stroke="rgba(56,189,248,0.1)" strokeDasharray="3 6" />
      <circle cx="0" cy="0" r="90" fill="none" stroke="rgba(56,189,248,0.14)" />
      <circle cx="0" cy="0" r="46" fill="none" stroke="rgba(56,189,248,0.1)" />
      <line x1="-150" y1="0" x2="150" y2="0" stroke="rgba(56,189,248,0.12)" strokeWidth="0.75" />
      <line x1="0" y1="-132" x2="0" y2="132" stroke="rgba(56,189,248,0.12)" strokeWidth="0.75" />

      {/* Main wings */}
      <path
        d={`M ${-bodyW * 0.7} ${wingRootY - 12} L ${-w} ${wingRootY + sweep} L ${-w * 0.96} ${wingRootY + sweep + 10} L ${-bodyW * 0.65} ${wingRootY + 26} Z`}
        fill="url(#ft-airframe)"
        stroke={spec.accent}
        strokeWidth="1.4"
        className="transition-all duration-500"
      />
      <path
        d={`M ${bodyW * 0.7} ${wingRootY - 12} L ${w} ${wingRootY + sweep} L ${w * 0.96} ${wingRootY + sweep + 10} L ${bodyW * 0.65} ${wingRootY + 26} Z`}
        fill="url(#ft-airframe)"
        stroke={spec.accent}
        strokeWidth="1.4"
        className="transition-all duration-500"
      />

      {/* Horizontal stabilizers */}
      <path
        d={`M ${-bodyW * 0.45} ${tailY - 8} L ${-tailW} ${tailY + 12} L ${-tailW * 0.92} ${tailY + 20} L ${-bodyW * 0.3} ${tailY + 10} Z`}
        fill="url(#ft-airframe)"
        stroke={spec.accent}
        strokeWidth="1.2"
        className="transition-all duration-500"
      />
      <path
        d={`M ${bodyW * 0.45} ${tailY - 8} L ${tailW} ${tailY + 12} L ${tailW * 0.92} ${tailY + 20} L ${bodyW * 0.3} ${tailY + 10} Z`}
        fill="url(#ft-airframe)"
        stroke={spec.accent}
        strokeWidth="1.2"
        className="transition-all duration-500"
      />

      {/* Engines */}
      {[-1, 1].map((side) => (
        <g key={side}>
          <rect
            x={side * innerEngX - 4.5}
            y={wingRootY + sweep * 0.22 - 12}
            width="9"
            height="19"
            rx="4"
            fill="#071326"
            stroke={spec.accent}
            strokeWidth="1.1"
            className="transition-all duration-500"
          />
          {spec.engines === 4 && (
            <rect
              x={side * outerEngX - 3.8}
              y={wingRootY + sweep * 0.56 - 9}
              width="7.6"
              height="16"
              rx="3.5"
              fill="#071326"
              stroke={spec.accent}
              strokeWidth="1.1"
              className="transition-all duration-500"
            />
          )}
        </g>
      ))}

      {/* Fuselage */}
      <path
        d={`M 0 ${-f} C ${bodyW * 0.95} ${-f * 0.9}, ${bodyW} ${-f * 0.55}, ${bodyW} ${-f * 0.3} L ${bodyW} ${f * 0.42} C ${bodyW} ${f * 0.68}, ${bodyW * 0.55} ${f * 0.88}, 0 ${f * 0.98} C ${-bodyW * 0.55} ${f * 0.88}, ${-bodyW} ${f * 0.68}, ${-bodyW} ${f * 0.42} L ${-bodyW} ${-f * 0.3} C ${-bodyW} ${-f * 0.55}, ${-bodyW * 0.95} ${-f * 0.9}, 0 ${-f} Z`}
        fill="#08162c"
        stroke={spec.accent}
        strokeWidth="1.6"
        className="transition-all duration-500"
      />

      {/* Cockpit visor */}
      <path
        d={`M ${-bodyW * 0.5} ${-f * 0.78} Q 0 ${-f * 0.87} ${bodyW * 0.5} ${-f * 0.78}`}
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="transition-all duration-500"
      />

      {/* Wingspan dimension caliper */}
      <line x1={-w} y1="118" x2={w} y2="118" stroke="rgba(226,232,240,0.38)" strokeWidth="0.8" />
      <line x1={-w} y1="113" x2={-w} y2="123" stroke="rgba(226,232,240,0.5)" strokeWidth="0.9" />
      <line x1={w} y1="113" x2={w} y2="123" stroke="rgba(226,232,240,0.5)" strokeWidth="0.9" />
      <text
        x="0"
        y="134"
        textAnchor="middle"
        fill="rgba(226,232,240,0.75)"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
      >
        WINGSPAN {spec.wingspanM.toFixed(1)} m
      </text>

      {/* Nose heading marker */}
      <text
        x="0"
        y="-128"
        textAnchor="middle"
        fill={spec.accent}
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
      >
        HDG 000°
      </text>
    </svg>
  );
}

const CAPABILITIES = [
  {
    icon: Radio,
    title: 'Real-Time OpenSky Feed',
    description:
      'Centralized OAuth2 polling ingests global ADS-B state vectors, caches latest positions, and streams live updates to every client over Socket.IO.',
    tag: 'OAUTH2 + SOCKET.IO',
  },
  {
    icon: Database,
    title: 'ICAO Type Enrichment',
    description:
      'Each ICAO24 transponder resolves registration, manufacturer, and ICAO type designator through HexDB.io with ADSBdb fallback—never guessed.',
    tag: 'HEXDB + ADSBDB',
  },
  {
    icon: Layers,
    title: 'Hybrid 3D LOD Fleet',
    description:
      'GPU-instanced markers keep thousands of global tracks smooth at orbital altitude, upgrading automatically to GLB 3D aircraft models close up.',
    tag: 'GLB + CESIUMJS',
  },
] as const;

export function FleetShowcase() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { ref, visible } = useScrollReveal<HTMLElement>();
  const active = FLEET_SPECS[selectedIndex] ?? FLEET_SPECS[0]!;

  return (
    <section
      id="fleet"
      ref={ref}
      className={`relative border-t border-cyan-400/10 px-6 py-24 sm:px-10 lg:py-32 ${
        visible ? 'ft-reveal is-visible' : 'ft-reveal'
      }`}
    >
      <div className="pointer-events-none absolute inset-0 ft-grid-bg opacity-35" />
      <div className="pointer-events-none absolute top-1/3 -left-24 h-72 w-72 rounded-full bg-blue-600/15 blur-[110px]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="mb-14 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-cyan-300 uppercase">
              <span className="h-px w-8 bg-cyan-400/70" />
              01 / Aircraft Identification &amp; 3D Fleet
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Every airframe, matched to its true silhouette.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400 sm:text-base">
            From super-heavy Airbus A380s to short-haul 737s, Flight Trace resolves verified ICAO
            metadata and upgrades aircraft to properly oriented, CC BY 4.0 GLB models.
          </p>
        </div>

        {/* Interactive Hangar Inspector */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Selector List */}
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            {FLEET_SPECS.map((spec, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={spec.icao}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`group flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-cyan-400/50 bg-gradient-to-r from-cyan-500/15 to-blue-600/10 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                      : 'border-white/10 bg-[#070d1b]/70 hover:border-cyan-400/30 hover:bg-[#0a1326]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider ring-1"
                        style={{
                          color: spec.accent,
                          borderColor: spec.accent,
                          backgroundColor: isSelected ? 'rgba(15,23,42,0.85)' : 'rgba(15,23,42,0.5)',
                        }}
                      >
                        {spec.icao}
                      </span>
                      <span
                        className="text-sm font-semibold text-white sm:text-base"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {spec.name}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{spec.category}</div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
                    <div>{spec.wingspanM.toFixed(1)} m</div>
                    <div className="text-[10px] text-slate-500">{spec.engines}× ENG</div>
                  </div>
                </button>
              );
            })}
            <p className="mt-1 font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              Unknown ICAO types cleanly display generic-aircraft.glb fallback
            </p>
          </div>

          {/* Blueprint Viewer */}
          <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-[#071124]/95 to-[#040914]/95 p-6 backdrop-blur-xl lg:col-span-7">
            <div className="pointer-events-none absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.75)]" />
                <span className="font-mono text-[11px] tracking-widest text-slate-300 uppercase">
                  Airframe Reference • {active.icao}
                </span>
              </div>
              <span className="font-mono text-[10px] tracking-wider text-cyan-300/90">
                /models/aircraft/{active.modelFile}
              </span>
            </div>

            <div className="relative my-4 h-64 sm:h-72">
              <AircraftBlueprint spec={active} />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-4">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="font-mono text-[10px] text-slate-500 uppercase">Wingspan</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                  {active.wingspanM.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="font-mono text-[10px] text-slate-500 uppercase">Length</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                  {active.lengthM.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="font-mono text-[10px] text-slate-500 uppercase">Typ. Cruise</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                  {active.cruiseMach}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="font-mono text-[10px] text-slate-500 uppercase">Service Ceiling</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                  {active.ceilingFt}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Three Architecture Pillars */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="group rounded-2xl border border-white/10 bg-[#060d1c]/75 p-6 transition hover:border-cyan-400/35 hover:bg-[#091329]/85"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/12 text-cyan-300 ring-1 ring-cyan-400/30 transition group-hover:bg-cyan-500/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-[10px] tracking-widest text-slate-500 uppercase">
                    {cap.tag}
                  </span>
                </div>
                <h3
                  className="text-lg font-semibold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {cap.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{cap.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
