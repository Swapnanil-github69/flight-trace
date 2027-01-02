import { useState } from 'react';
import { VelocityTiltCard } from '@/components/ui/motion';
import { useScrollReveal } from '@/hooks/useScrollReveal';

interface AircraftShowcaseItem {
  id: string;
  name: string;
  tagline: string;
  wingspanM: number;
  lengthM: number;
  cruiseSpeedKmh: string;
  typicalAltitude: string;
  engineLabel: string;
  engines: 2 | 4;
  wingRatio: number;
  fuselageRatio: number;
  accent: string;
}

const AIRCRAFT_ITEMS: readonly AircraftShowcaseItem[] = [
  {
    id: 'a380',
    name: 'Airbus A380-800',
    tagline: 'Double-deck giant for long journeys',
    wingspanM: 79.8,
    lengthM: 72.7,
    cruiseSpeedKmh: '~905 km/h',
    typicalAltitude: 'Up to 43,000 ft',
    engineLabel: 'Four engines',
    engines: 4,
    wingRatio: 1,
    fuselageRatio: 1,
    accent: '#22d3ee',
  },
  {
    id: 'a350',
    name: 'Airbus A350-900',
    tagline: 'Modern long-range airliner',
    wingspanM: 64.8,
    lengthM: 66.8,
    cruiseSpeedKmh: '~905 km/h',
    typicalAltitude: 'Up to 43,100 ft',
    engineLabel: 'Twin engine',
    engines: 2,
    wingRatio: 0.81,
    fuselageRatio: 0.92,
    accent: '#38bdf8',
  },
  {
    id: 'b787',
    name: 'Boeing 787-9 Dreamliner',
    tagline: 'Built for intercontinental routes',
    wingspanM: 60.1,
    lengthM: 62.8,
    cruiseSpeedKmh: '~905 km/h',
    typicalAltitude: 'Up to 43,000 ft',
    engineLabel: 'Twin engine',
    engines: 2,
    wingRatio: 0.75,
    fuselageRatio: 0.86,
    accent: '#f59e0b',
  },
  {
    id: 'a320',
    name: 'Airbus A320',
    tagline: 'Popular short- and medium-haul jet',
    wingspanM: 35.8,
    lengthM: 37.6,
    cruiseSpeedKmh: '~830 km/h',
    typicalAltitude: 'Up to 39,800 ft',
    engineLabel: 'Twin engine',
    engines: 2,
    wingRatio: 0.48,
    fuselageRatio: 0.56,
    accent: '#38bdf8',
  },
  {
    id: 'b737',
    name: 'Boeing 737-800',
    tagline: 'Everyday favorite around the world',
    wingspanM: 35.8,
    lengthM: 39.5,
    cruiseSpeedKmh: '~840 km/h',
    typicalAltitude: 'Up to 41,000 ft',
    engineLabel: 'Twin engine',
    engines: 2,
    wingRatio: 0.48,
    fuselageRatio: 0.58,
    accent: '#a3e635',
  },
] as const;

function AircraftSilhouette({ item }: { item: AircraftShowcaseItem }) {
  const w = 132 * item.wingRatio;
  const f = 108 * item.fuselageRatio;
  const bodyW = item.engines === 4 ? 14 : 11;
  const tailW = 46 * item.wingRatio;
  const sweep = 26 * item.wingRatio;
  const wingRootY = -f * 0.14;
  const tailY = f * 0.78;
  const innerEngX = w * 0.3;
  const outerEngX = w * 0.58;

  return (
    <svg
      viewBox="-170 -145 340 290"
      className="h-full w-full drop-shadow-[0_0_24px_rgba(34,211,238,0.18)]"
      role="img"
      aria-label={`Top-down shape of the ${item.name}`}
    >
      <defs>
        <linearGradient id="ft-airframe" x1="0" y1="-1" x2="0" y2="1">
          <stop offset="0%" stopColor={item.accent} stopOpacity="0.34" />
          <stop offset="55%" stopColor="#1e3a8a" stopOpacity="0.28" />
          <stop offset="100%" stopColor={item.accent} stopOpacity="0.16" />
        </linearGradient>
      </defs>

      {/* Soft radar circles */}
      <circle cx="0" cy="0" r="126" fill="none" stroke="rgba(56,189,248,0.1)" strokeDasharray="3 6" />
      <circle cx="0" cy="0" r="90" fill="none" stroke="rgba(56,189,248,0.14)" />
      <circle cx="0" cy="0" r="46" fill="none" stroke="rgba(56,189,248,0.1)" />
      <line x1="-150" y1="0" x2="150" y2="0" stroke="rgba(56,189,248,0.12)" strokeWidth="0.75" />
      <line x1="0" y1="-132" x2="0" y2="132" stroke="rgba(56,189,248,0.12)" strokeWidth="0.75" />

      {/* Main wings */}
      <path
        d={`M ${-bodyW * 0.7} ${wingRootY - 12} L ${-w} ${wingRootY + sweep} L ${-w * 0.96} ${wingRootY + sweep + 10} L ${-bodyW * 0.65} ${wingRootY + 26} Z`}
        fill="url(#ft-airframe)"
        stroke={item.accent}
        strokeWidth="1.4"
        className="transition-all duration-500"
      />
      <path
        d={`M ${bodyW * 0.7} ${wingRootY - 12} L ${w} ${wingRootY + sweep} L ${w * 0.96} ${wingRootY + sweep + 10} L ${bodyW * 0.65} ${wingRootY + 26} Z`}
        fill="url(#ft-airframe)"
        stroke={item.accent}
        strokeWidth="1.4"
        className="transition-all duration-500"
      />

      {/* Tail wings */}
      <path
        d={`M ${-bodyW * 0.45} ${tailY - 8} L ${-tailW} ${tailY + 12} L ${-tailW * 0.92} ${tailY + 20} L ${-bodyW * 0.3} ${tailY + 10} Z`}
        fill="url(#ft-airframe)"
        stroke={item.accent}
        strokeWidth="1.2"
        className="transition-all duration-500"
      />
      <path
        d={`M ${bodyW * 0.45} ${tailY - 8} L ${tailW} ${tailY + 12} L ${tailW * 0.92} ${tailY + 20} L ${bodyW * 0.3} ${tailY + 10} Z`}
        fill="url(#ft-airframe)"
        stroke={item.accent}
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
            stroke={item.accent}
            strokeWidth="1.1"
            className="transition-all duration-500"
          />
          {item.engines === 4 && (
            <rect
              x={side * outerEngX - 3.8}
              y={wingRootY + sweep * 0.56 - 9}
              width="7.6"
              height="16"
              rx="3.5"
              fill="#071326"
              stroke={item.accent}
              strokeWidth="1.1"
              className="transition-all duration-500"
            />
          )}
        </g>
      ))}

      {/* Body */}
      <path
        d={`M 0 ${-f} C ${bodyW * 0.95} ${-f * 0.9}, ${bodyW} ${-f * 0.55}, ${bodyW} ${-f * 0.3} L ${bodyW} ${f * 0.42} C ${bodyW} ${f * 0.68}, ${bodyW * 0.55} ${f * 0.88}, 0 ${f * 0.98} C ${-bodyW * 0.55} ${f * 0.88}, ${-bodyW} ${f * 0.68}, ${-bodyW} ${f * 0.42} L ${-bodyW} ${-f * 0.3} C ${-bodyW} ${-f * 0.55}, ${-bodyW * 0.95} ${-f * 0.9}, 0 ${-f} Z`}
        fill="#08162c"
        stroke={item.accent}
        strokeWidth="1.6"
        className="transition-all duration-500"
      />

      {/* Cockpit window */}
      <path
        d={`M ${-bodyW * 0.5} ${-f * 0.78} Q 0 ${-f * 0.87} ${bodyW * 0.5} ${-f * 0.78}`}
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="transition-all duration-500"
      />

      {/* Wingspan scale line */}
      <line x1={-w} y1="118" x2={w} y2="118" stroke="rgba(226,232,240,0.38)" strokeWidth="0.8" />
      <line x1={-w} y1="113" x2={-w} y2="123" stroke="rgba(226,232,240,0.5)" strokeWidth="0.9" />
      <line x1={w} y1="113" x2={w} y2="123" stroke="rgba(226,232,240,0.5)" strokeWidth="0.9" />
      <text
        x="0"
        y="134"
        textAnchor="middle"
        fill="rgba(226,232,240,0.78)"
        fontSize="10"
        fontFamily="Inter, sans-serif"
      >
        Wingspan: {item.wingspanM.toFixed(1)} m
      </text>
    </svg>
  );
}

const EXPERIENCE_PILLARS = [
  {
    image: '/images/feature-global-skies.jpg',
    alt: 'Curved twilight horizon of Earth with glowing flight path arcs',
    title: 'See Aircraft Around the World',
    description:
      'Explore flights moving across continents as new position updates arrive. Coverage varies by region, and quieter areas are shown honestly.',
  },
  {
    image: '/images/feature-aircraft-3d.jpg',
    alt: 'Overhead dusk photograph of a sleek unbranded widebody jet above soft clouds',
    title: "Recognize the Aircraft You're Watching",
    description:
      'When aircraft details are available, Flight Trace matches flights to recognizable 3D airplanes—and uses a simple airplane shape when unknown.',
  },
  {
    image: '/images/feature-flight-paths.jpg',
    alt: 'Aerial dusk view of glowing curved contrails and golden runway lights',
    title: 'Watch Flights Move Across the Globe',
    description:
      'Zoom out to see thousands of flights at once, or move closer to watch a single airplane glide smoothly along its path.',
  },
] as const;

export function FleetShowcase() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { ref, visible } = useScrollReveal<HTMLElement>();
  const active = AIRCRAFT_ITEMS[selectedIndex] ?? AIRCRAFT_ITEMS[0]!;

  return (
    <section
      id="explore"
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
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-cyan-300 uppercase">
              <span className="h-px w-8 bg-cyan-400/70" />
              Discover the Aircraft
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Get Closer to the Aircraft.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400 sm:text-base">
            From the giant double-deck Airbus A380 to everyday city-hoppers, compare recognizable
            planes side by side and inspect them up close on the 3D globe.
          </p>
        </div>

        {/* Interactive Aircraft Explorer */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            {AIRCRAFT_ITEMS.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`group flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-cyan-400/50 bg-gradient-to-r from-cyan-500/15 to-blue-600/10 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                      : 'border-white/10 bg-[#070d1b]/70 hover:border-cyan-400/30 hover:bg-[#0a1326]'
                  }`}
                >
                  <div>
                    <div
                      className="text-sm font-semibold text-white sm:text-base"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">{item.tagline}</div>
                  </div>
                  <div className="text-right text-[11px] text-slate-400 tabular-nums">
                    <div className="font-medium text-slate-200">{item.wingspanM.toFixed(1)} m</div>
                    <div className="text-[10px] text-slate-500">{item.engineLabel}</div>
                  </div>
                </button>
              );
            })}
            <p className="mt-1 text-xs text-slate-500">
              When an aircraft type isn&apos;t available, a clean generic airplane model is shown
              instead.
            </p>
          </div>

          {/* Interactive Shape Preview */}
          <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-[#071124]/95 to-[#040914]/95 p-6 backdrop-blur-xl lg:col-span-7">
            <div className="pointer-events-none absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.75)]" />
                <span className="text-xs font-semibold text-white">{active.name}</span>
              </div>
              <span className="text-[11px] text-slate-400">Size preview (scaled to A380)</span>
            </div>

            <div className="relative my-4 h-64 sm:h-72">
              <AircraftSilhouette item={active} />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-4">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="text-[10px] text-slate-500">Wingspan</div>
                <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
                  {active.wingspanM.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="text-[10px] text-slate-500">Length</div>
                <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
                  {active.lengthM.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="text-[10px] text-slate-500">Cruising Speed</div>
                <div className="mt-0.5 text-sm font-semibold text-cyan-300 tabular-nums">
                  {active.cruiseSpeedKmh}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="text-[10px] text-slate-500">Typical Height</div>
                <div className="mt-0.5 text-sm font-semibold text-amber-300 tabular-nums">
                  {active.typicalAltitude}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Three Everyday Benefits with Bespoke Aviation Photography */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {EXPERIENCE_PILLARS.map((item) => (
            <VelocityTiltCard
              key={item.title}
              maxDeg={5}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#060d1c]/75 transition-colors hover:border-cyan-400/35 hover:bg-[#091329]/85"
            >
              <div className="relative h-44 w-full overflow-hidden border-b border-white/10">
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#060d1c]/80 to-transparent" />
              </div>
              <div className="p-6">
                <h3
                  className="text-lg font-semibold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
              </div>
            </VelocityTiltCard>
          ))}
        </div>
      </div>
    </section>
  );
}
