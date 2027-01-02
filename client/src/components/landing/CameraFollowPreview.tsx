import { useRef, useState } from 'react';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { GlideTabs } from '@/components/ui/motion';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { AIRPORT_HUBS } from './geoData';

type PerspectiveId = 'top' | 'behind' | 'side' | 'orbit';

interface PerspectiveSpec {
  id: PerspectiveId;
  label: string;
  viewLabel: string;
  summary: string;
  camX: number;
  camY: number;
}

const PERSPECTIVES: readonly PerspectiveSpec[] = [
  {
    id: 'top',
    label: 'From Above',
    viewLabel: 'Overhead view',
    summary: 'Look straight down on the aircraft as it moves across cities, oceans, and mountains.',
    camX: 0,
    camY: -78,
  },
  {
    id: 'behind',
    label: 'From Behind',
    viewLabel: 'Follow-behind view',
    summary: 'Ride behind the plane and look out toward the horizon ahead of it.',
    camX: -118,
    camY: -20,
  },
  {
    id: 'side',
    label: 'Side View',
    viewLabel: 'Side profile',
    summary: 'Glide alongside the aircraft to admire its shape and height above the Earth.',
    camX: 16,
    camY: 66,
  },
  {
    id: 'orbit',
    label: 'Free View',
    viewLabel: 'Drag to rotate',
    summary: 'Stay locked on a flight while dragging, tilting, and exploring any angle around it.',
    camX: 98,
    camY: -46,
  },
] as const;

const CENTER_X = 0;
const CENTER_Y = 8;
const ORBIT_RX = 118;
const ORBIT_RY = 58;

function describeAngle(deg: number): string {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  // Aircraft nose points right (0 deg = ahead, 90 deg = right/south in SVG, 180 = behind, 270 = left/north)
  if (norm < 25 || norm >= 335) return 'Ahead';
  if (norm < 70) return 'Front-right';
  if (norm < 115) return 'Right side';
  if (norm < 160) return 'Rear-right';
  if (norm < 205) return 'Behind';
  if (norm < 250) return 'Rear-left';
  if (norm < 295) return 'Left side';
  return 'Front-left';
}

interface CameraFollowPreviewProps {
  onLaunch: () => void;
}

export function CameraFollowPreview({ onLaunch }: CameraFollowPreviewProps) {
  const [perspectiveId, setPerspectiveId] = useState<PerspectiveId>('behind');
  const [freeAngleDeg, setFreeAngleDeg] = useState(-38);
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { ref, visible } = useScrollReveal<HTMLElement>();

  const active = PERSPECTIVES.find((p) => p.id === perspectiveId) ?? PERSPECTIVES[1]!;
  const isFree = active.id === 'orbit';

  const freeRad = (freeAngleDeg * Math.PI) / 180;
  const camX = isFree ? CENTER_X + Math.cos(freeRad) * ORBIT_RX : active.camX;
  const camY = isFree ? CENTER_Y + Math.sin(freeRad) * ORBIT_RY : active.camY;

  // Build frustum cone triangle perpendicular to the line of sight so it always hugs the aircraft.
  const dx = CENTER_X - camX;
  const dy = CENTER_Y - camY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const halfSpread = 20;
  const f1x = CENTER_X + nx * halfSpread;
  const f1y = CENTER_Y + ny * halfSpread;
  const f2x = CENTER_X - nx * halfSpread;
  const f2y = CENTER_Y - ny * halfSpread;

  const normalizedAngle = ((Math.round(freeAngleDeg) % 360) + 360) % 360;

  // Subtle physical tilt of the aircraft silhouette in Free View for 3D depth.
  const tiltY = isFree ? Math.cos(freeRad) * 14 : 0;
  const tiltX = isFree ? -Math.sin(freeRad) * 18 : 0;

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * 340 - 170;
    const relY = ((clientY - rect.top) / rect.height) * 210 - 105;
    // Scale by ellipse aspect ratio so dragging feels circular and uniform.
    const angle = (Math.atan2((relY - CENTER_Y) / ORBIT_RY, (relX - CENTER_X) / ORBIT_RX) * 180) / Math.PI;
    setFreeAngleDeg(angle);
  };

  const transitionStyle = isDragging
    ? undefined
    : { transition: 'all 420ms cubic-bezier(0.22, 1, 0.36, 1)' };

  return (
    <section
      id="about"
      ref={ref}
      className={`relative border-t border-cyan-400/10 px-6 py-24 sm:px-10 lg:py-32 ${
        visible ? 'ft-reveal is-visible' : 'ft-reveal'
      }`}
    >
      <div className="pointer-events-none absolute left-1/4 bottom-0 h-72 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-lime-300 uppercase">
              <span className="h-px w-8 bg-lime-400/70" />
              Explore the Details
            </div>
            <h2
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              More Than Just a Flight Number.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
              Tap any airplane to explore its available flight information—altitude, speed,
              direction, aircraft type, and destination when known—then follow the journey from your
              favorite angle.
            </p>

            <div className="mt-6">
              <GlideTabs
                ariaLabel="Camera viewing angles"
                options={PERSPECTIVES.map((item) => ({ id: item.id, label: item.label }))}
                value={active.id}
                onChange={setPerspectiveId}
                className="w-full"
              />
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-lime-400/20 bg-lime-500/[0.04] p-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />
              <div className="text-xs leading-relaxed text-slate-300">
                <span className="font-semibold text-white">Honest flight data.</span> Every plane
                on the map comes from real reports. Missing details are never made up—when a
                destination or aircraft type isn&apos;t available, Flight Trace clearly lets you
                know.
              </div>
            </div>
          </div>

          {/* Interactive Angle Preview */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-[#071124]/95 to-[#040813]/95 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
                <span className="font-semibold text-cyan-300">{active.label}</span>
                <span className="text-slate-400 tabular-nums">
                  {isFree
                    ? `${describeAngle(normalizedAngle)} · ${normalizedAngle}° (drag to rotate)`
                    : active.viewLabel}
                </span>
              </div>

              <div className="relative my-4 h-60 sm:h-64">
                <svg
                  ref={svgRef}
                  viewBox="-170 -105 340 210"
                  tabIndex={isFree ? 0 : -1}
                  role={isFree ? 'slider' : 'img'}
                  aria-label={
                    isFree
                      ? 'Interactive free view angle preview. Drag or use arrow keys to rotate around the aircraft.'
                      : `${active.label} camera angle preview`
                  }
                  aria-valuemin={isFree ? 0 : undefined}
                  aria-valuemax={isFree ? 359 : undefined}
                  aria-valuenow={isFree ? normalizedAngle : undefined}
                  onPointerDown={(e) => {
                    if (!isFree) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setIsDragging(true);
                    updateAngleFromPointer(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (!isFree || !isDragging) return;
                    updateAngleFromPointer(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    if (!isDragging) return;
                    e.currentTarget.releasePointerCapture(e.pointerId);
                    setIsDragging(false);
                  }}
                  onPointerCancel={() => setIsDragging(false)}
                  onKeyDown={(e) => {
                    if (!isFree) return;
                    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      setFreeAngleDeg((deg) => deg + 10);
                    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      setFreeAngleDeg((deg) => deg - 10);
                    }
                  }}
                  className={`h-full w-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 rounded-xl ${
                    isFree ? (isDragging ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none') : ''
                  }`}
                >
                  {/* Orbit track */}
                  <ellipse
                    cx={CENTER_X}
                    cy={CENTER_Y}
                    rx={ORBIT_RX}
                    ry={ORBIT_RY}
                    fill="none"
                    stroke={isFree ? 'rgba(56,189,248,0.34)' : 'rgba(56,189,248,0.16)'}
                    strokeWidth={isFree ? '1.3' : '1'}
                    strokeDasharray="4 6"
                  />

                  {/* Camera frustum cone */}
                  <polygon
                    points={`${camX.toFixed(1)},${camY.toFixed(1)} ${f1x.toFixed(1)},${f1y.toFixed(1)} ${f2x.toFixed(1)},${f2y.toFixed(1)}`}
                    fill="rgba(34,211,238,0.11)"
                    stroke="rgba(34,211,238,0.38)"
                    strokeWidth="1"
                    style={transitionStyle}
                  />

                  {/* Line of sight */}
                  <line
                    x1={camX}
                    y1={camY}
                    x2={CENTER_X}
                    y2={CENTER_Y}
                    stroke="#22d3ee"
                    strokeWidth="1.2"
                    strokeDasharray="3 4"
                    style={transitionStyle}
                  />

                  {/* Aircraft silhouette with subtle responsive tilt in Free View */}
                  <g
                    style={{
                      transformOrigin: `${CENTER_X}px ${CENTER_Y}px`,
                      transform: `translate(${CENTER_X}px, ${CENTER_Y}px) perspective(600px) rotateX(${tiltX.toFixed(1)}deg) rotateY(${tiltY.toFixed(1)}deg)`,
                      transition: isDragging
                        ? 'transform 60ms linear'
                        : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <path
                      d="M 48 0 L 14 -6 L -6 -34 L -16 -32 L -4 -6 L -30 -5 L -40 -16 L -46 -15 L -38 0 L -46 15 L -40 16 L -30 5 L -4 6 L -16 32 L -6 34 L 14 6 Z"
                      fill="#0b1f3d"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                    />
                    <circle cx="0" cy="0" r="3" fill="#facc15" />
                  </g>

                  {/* Draggable camera node */}
                  <g
                    style={{
                      transform: `translate(${camX.toFixed(1)}px, ${camY.toFixed(1)}px)`,
                      transition: isDragging ? undefined : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {isFree && (
                      <circle
                        r={isDragging ? 20 : 17}
                        fill="rgba(245, 158, 11, 0.14)"
                        stroke="rgba(245, 158, 11, 0.45)"
                        strokeWidth="1"
                        style={{ transition: 'r 160ms ease' }}
                      />
                    )}
                    <circle r="11" fill="#061224" stroke="#f59e0b" strokeWidth="1.8" />
                    <circle r="3.5" fill="#f59e0b" />
                  </g>
                </svg>

                {isFree && (
                  <div className="pointer-events-none absolute right-2 bottom-1 rounded-md border border-white/10 bg-black/40 px-2 py-0.5 text-[10px] text-slate-300 backdrop-blur-sm">
                    Drag anywhere to orbit
                  </div>
                )}
              </div>

              <p className="border-t border-white/10 pt-3 text-xs text-slate-400">
                {active.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Popular Cities Around the World */}
        <div className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-medium tracking-[0.14em] text-slate-400 uppercase">
              Explore Major Cities
            </span>
            <button
              type="button"
              onClick={onLaunch}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 transition hover:text-white"
            >
              Open the 3D globe <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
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
                    <span className="text-xs font-semibold text-white group-hover:text-cyan-200">
                      {hub.city}
                    </span>
                    <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{hub.region}</div>
                  <div className="mt-1 text-[10px] text-slate-500 tabular-nums">
                    {hub.iata} · {Math.abs(hub.lat).toFixed(1)}°{hub.lat >= 0 ? 'N' : 'S'}{' '}
                    {Math.abs(hub.lon).toFixed(1)}°{hub.lon >= 0 ? 'E' : 'W'}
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
