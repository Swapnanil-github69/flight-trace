import { useEffect, useRef } from 'react';
import { useTheme } from '@/hooks/useTheme';
import { AIRPORT_HUBS, HERO_CORRIDORS, WORLD_LANDMASSES, type LonLat } from './geoData';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const DEG2RAD = Math.PI / 180;

function lonLatToVec3(lonDeg: number, latDeg: number): Vec3 {
  const lon = lonDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.sin(lon),
    y: Math.sin(lat),
    z: cosLat * Math.cos(lon),
  };
}

function rotatePoint(p: Vec3, rotLonRad: number, rotLatRad: number): Vec3 {
  // Rotate around Y axis (longitude)
  const cosY = Math.cos(rotLonRad);
  const sinY = Math.sin(rotLonRad);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;
  const y1 = p.y;

  // Rotate around X axis (tilt/latitude)
  const cosX = Math.cos(rotLatRad);
  const sinX = Math.sin(rotLatRad);
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2 };
}

function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  if (omega < 1e-4) {
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
  }
  const sinOmega = Math.sin(omega);
  const s0 = Math.sin((1 - t) * omega) / sinOmega;
  const s1 = Math.sin(t * omega) / sinOmega;
  return {
    x: a.x * s0 + b.x * s1,
    y: a.y * s0 + b.y * s1,
    z: a.z * s0 + b.z * s1,
  };
}

function normalizeVec(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

const PRECOMPUTED_LAND: Vec3[][] = WORLD_LANDMASSES.map((ring: readonly LonLat[]) =>
  ring.map(([lon, lat]) => lonLatToVec3(lon, lat)),
);

const HUB_BY_IATA = new Map(AIRPORT_HUBS.map((h) => [h.iata, h]));

const PRECOMPUTED_CORRIDORS = HERO_CORRIDORS.flatMap((c) => {
  const from = HUB_BY_IATA.get(c.from);
  const to = HUB_BY_IATA.get(c.to);
  if (!from || !to) return [];
  const vFrom = lonLatToVec3(from.lon, from.lat);
  const vTo = lonLatToVec3(to.lon, to.lat);
  const dot = Math.max(-1, Math.min(1, vFrom.x * vTo.x + vFrom.y * vTo.y + vFrom.z * vTo.z));
  const distRad = Math.acos(dot);
  // Subtle altitude arch proportional to great-circle distance.
  const arcPeak = 0.035 + distRad * 0.065;
  const steps = 44;
  const arcPoints: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const base = normalizeVec(slerp(vFrom, vTo, t));
    const lift = 1 + Math.sin(t * Math.PI) * arcPeak;
    arcPoints.push({ x: base.x * lift, y: base.y * lift, z: base.z * lift });
  }
  return [{ ...c, vFrom, vTo, arcPeak, arcPoints }];
});

const PRECOMPUTED_HUBS = AIRPORT_HUBS.map((h) => ({
  ...h,
  vec: lonLatToVec3(h.lon, h.lat),
}));

const STARS = Array.from({ length: 110 }, (_, i) => {
  // Deterministic pseudo-random starfield so renders stay stable without flicker.
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 97.1) * 43758.5453;
  return {
    x: s1 - Math.floor(s1),
    y: s2 - Math.floor(s2),
    r: 0.55 + (s3 - Math.floor(s3)) * 1.15,
    a: 0.16 + (s3 - Math.floor(s3)) * 0.48,
  };
});

interface KineticEarthCanvasProps {
  className?: string;
}

/**
 * Interactive high-DPI Canvas 2D orthographic 3D Earth for the landing hero.
 * Zero WebGL overhead — keeps initial landing load lightweight without pulling
 * CesiumJS until the visitor enters `/track`.
 */
export function KineticEarthCanvas({ className = '' }: KineticEarthCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    // Start centered near Europe / Middle East / India corridor for rich hub density.
    let lonDeg = 32;
    let latDeg = 21;
    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let targetVelLon = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      targetVelLon = 0;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      lonDeg -= dx * 0.28;
      latDeg = Math.max(-42, Math.min(58, latDeg + dy * 0.24));
      targetVelLon = -dx * 0.04;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;

    const drawAircraftSilhouette = (
      x: number,
      y: number,
      angleRad: number,
      color: string,
      size: number,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angleRad);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(size * 1.3, 0);
      ctx.lineTo(size * 0.35, size * 0.22);
      ctx.lineTo(-size * 0.25, size * 1.05);
      ctx.lineTo(-size * 0.55, size * 1.05);
      ctx.lineTo(-size * 0.2, size * 0.22);
      ctx.lineTo(-size * 0.85, size * 0.16);
      ctx.lineTo(-size * 1.1, size * 0.52);
      ctx.lineTo(-size * 1.25, size * 0.52);
      ctx.lineTo(-size * 1.05, 0);
      ctx.lineTo(-size * 1.25, -size * 0.52);
      ctx.lineTo(-size * 1.1, -size * 0.52);
      ctx.lineTo(-size * 0.85, -size * 0.16);
      ctx.lineTo(-size * 0.2, -size * 0.22);
      ctx.lineTo(-size * 0.55, -size * 1.05);
      ctx.lineTo(-size * 0.25, -size * 1.05);
      ctx.lineTo(size * 0.35, -size * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      if (!prefersReducedMotion) {
        elapsedSec += dt;
        if (!dragging) {
          lonDeg += dt * 4.2 + targetVelLon;
          targetVelLon *= 0.94;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isLight = themeRef.current === 'light';

      // Subtle starfield (dark mode only)
      if (!isLight) {
        for (const s of STARS) {
          const twinkle = prefersReducedMotion ? 1 : 0.78 + 0.22 * Math.sin(elapsedSec * 1.5 + s.x * 20);
          ctx.fillStyle = `rgba(226, 232, 240, ${s.a * twinkle})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const isWide = width >= 960;
      const cx = isWide ? width * 0.67 : width * 0.5;
      const cy = isWide ? height * 0.51 : height * 0.44;
      const radius = Math.min(isWide ? width * 0.34 : width * 0.44, height * 0.43, 410);

      const rotLonRad = lonDeg * DEG2RAD;
      const rotLatRad = latDeg * DEG2RAD;

      // Outer atmospheric halo
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.86, cx, cy, radius * 1.48);
      if (isLight) {
        halo.addColorStop(0, 'rgba(14, 165, 233, 0.22)');
        halo.addColorStop(0.4, 'rgba(56, 189, 248, 0.12)');
        halo.addColorStop(0.75, 'rgba(186, 230, 253, 0.04)');
        halo.addColorStop(1, 'rgba(244, 247, 251, 0)');
      } else {
        halo.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
        halo.addColorStop(0.38, 'rgba(255, 255, 255, 0.05)');
        halo.addColorStop(0.72, 'rgba(17, 19, 24, 0.04)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Subtle outer orbital calibration rings
      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.22)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.13, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.14)' : 'rgba(255, 255, 255, 0.07)';
      ctx.setLineDash([2, 14]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating radar sweep arc around the orbital rim
      const sweepAngle = elapsedSec * 0.38;
      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.65)' : 'rgba(34, 211, 238, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.13, sweepAngle, sweepAngle + 0.55);
      ctx.stroke();

      ctx.strokeStyle = isLight ? 'rgba(217, 119, 6, 0.55)' : 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.24, -sweepAngle * 0.7, -sweepAngle * 0.7 + 0.32);
      ctx.stroke();
      ctx.restore();

      // Globe sphere base (pitch black obsidian in dark mode; crisp slate-azure in light mode)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      const oceanGrad = ctx.createRadialGradient(
        cx - radius * 0.36,
        cy - radius * 0.32,
        radius * 0.08,
        cx,
        cy,
        radius * 1.05,
      );
      if (isLight) {
        oceanGrad.addColorStop(0, '#e0f2fe');
        oceanGrad.addColorStop(0.5, '#bae6fd');
        oceanGrad.addColorStop(0.86, '#93c5fd');
        oceanGrad.addColorStop(1, '#7dd3fc');
      } else {
        oceanGrad.addColorStop(0, '#181c24');
        oceanGrad.addColorStop(0.38, '#0b0d12');
        oceanGrad.addColorStop(0.78, '#040507');
        oceanGrad.addColorStop(1, '#000000');
      }
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // Graticule latitude lines
      ctx.strokeStyle = isLight ? 'rgba(3, 105, 161, 0.14)' : 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 0.75;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const r = rotatePoint(lonLatToVec3(lon, lat), rotLonRad, rotLatRad);
          if (r.z > 0) {
            const px = cx + r.x * radius;
            const py = cy - r.y * radius;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Graticule longitude lines
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -84; lat <= 84; lat += 6) {
          const r = rotatePoint(lonLatToVec3(lon, lat), rotLonRad, rotLatRad);
          if (r.z > 0) {
            const px = cx + r.x * radius;
            const py = cy - r.y * radius;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Continent outlines with restrained charcoal fill & crisp silver coastline
      ctx.fillStyle = isLight ? 'rgba(248, 250, 252, 0.88)' : 'rgba(28, 32, 41, 0.9)';
      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.5)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 0.9;
      for (const poly of PRECOMPUTED_LAND) {
        ctx.beginPath();
        let anyVisible = false;
        let drawing = false;
        for (const p of poly) {
          const r = rotatePoint(p, rotLonRad, rotLatRad);
          const px = cx + r.x * radius;
          const py = cy - r.y * radius;
          if (r.z > -0.18) {
            anyVisible = true;
            if (!drawing) {
              ctx.moveTo(px, py);
              drawing = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else if (drawing) {
            // Project edge points onto horizon limb cleanly
            const len = Math.hypot(r.x, r.y) || 1;
            ctx.lineTo(cx + (r.x / len) * radius, cy - (r.y / len) * radius);
          }
        }
        if (anyVisible) {
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Atmospheric inner rim scatter
      const limb = ctx.createRadialGradient(cx, cy, radius * 0.74, cx, cy, radius);
      if (isLight) {
        limb.addColorStop(0, 'rgba(34, 211, 238, 0)');
        limb.addColorStop(0.86, 'rgba(34, 211, 238, 0.08)');
        limb.addColorStop(1, 'rgba(56, 189, 248, 0.42)');
      } else {
        limb.addColorStop(0, 'rgba(34, 211, 238, 0)');
        limb.addColorStop(0.86, 'rgba(255, 255, 255, 0.06)');
        limb.addColorStop(1, 'rgba(34, 211, 238, 0.34)');
      }
      ctx.fillStyle = limb;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      ctx.restore();

      // Subtle crisp sphere edge
      ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.42)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Airport hub indicators
      for (const hub of PRECOMPUTED_HUBS) {
        const r = rotatePoint(hub.vec, rotLonRad, rotLatRad);
        if (r.z <= 0.06) continue;
        const alpha = Math.min(1, r.z * 2.2);
        const px = cx + r.x * radius;
        const py = cy - r.y * radius;
        const rgb =
          hub.accent === 'amber'
            ? isLight
              ? '217, 119, 6'
              : '245, 158, 11'
            : hub.accent === 'slate'
              ? isLight
                ? '29, 78, 216'
                : '255, 255, 255'
              : isLight
                ? '8, 145, 178'
                : '34, 211, 238';

        // Pulsing beacon ring
        const pulse = (elapsedSec * 0.65 + hub.lon * 0.03) % 1;
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - pulse) * 0.55 * alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 3 + pulse * 13, 0, Math.PI * 2);
        ctx.stroke();

        // Core dot
        ctx.fillStyle = `rgba(${rgb}, ${0.95 * alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp hub label when facing viewer
        if (r.z > 0.36) {
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillStyle = isLight
            ? `rgba(15, 23, 42, ${0.88 * alpha})`
            : `rgba(226, 232, 240, ${0.78 * alpha})`;
          ctx.fillText(hub.iata, px + 6, py + 3);
        }
      }

      // Animated great-circle flight arcs + oriented aircraft silhouettes
      for (const corridor of PRECOMPUTED_CORRIDORS) {
        const rgb =
          corridor.color === 'amber'
            ? isLight
              ? '217, 119, 6'
              : '245, 158, 11'
            : corridor.color === 'blue'
              ? isLight
                ? '29, 78, 216'
                : '212, 215, 221'
              : isLight
                ? '8, 145, 178'
                : '34, 211, 238';

        // Faint full corridor path
        ctx.beginPath();
        let drawing = false;
        for (const p of corridor.arcPoints) {
          const r = rotatePoint(p, rotLonRad, rotLatRad);
          if (r.z > -0.04) {
            const px = cx + r.x * radius;
            const py = cy - r.y * radius;
            if (!drawing) {
              ctx.moveTo(px, py);
              drawing = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            drawing = false;
          }
        }
        ctx.strokeStyle = `rgba(${rgb}, 0.2)`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Active aircraft position + glowing contrail
        const t = (corridor.phase + elapsedSec * corridor.speed) % 1;
        const tailStart = Math.max(0, t - 0.22);
        ctx.beginPath();
        let trailStarted = false;
        const trailSteps = 14;
        for (let i = 0; i <= trailSteps; i++) {
          const tt = tailStart + ((t - tailStart) * i) / trailSteps;
          const base = normalizeVec(slerp(corridor.vFrom, corridor.vTo, tt));
          const lift = 1 + Math.sin(tt * Math.PI) * corridor.arcPeak;
          const r = rotatePoint(
            { x: base.x * lift, y: base.y * lift, z: base.z * lift },
            rotLonRad,
            rotLatRad,
          );
          if (r.z > -0.02) {
            const px = cx + r.x * radius;
            const py = cy - r.y * radius;
            if (!trailStarted) {
              ctx.moveTo(px, py);
              trailStarted = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            trailStarted = false;
          }
        }
        ctx.strokeStyle = `rgba(${rgb}, 0.85)`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Aircraft silhouette oriented along screen-space tangent
        const currBase = normalizeVec(slerp(corridor.vFrom, corridor.vTo, t));
        const currLift = 1 + Math.sin(t * Math.PI) * corridor.arcPeak;
        const rCurr = rotatePoint(
          { x: currBase.x * currLift, y: currBase.y * currLift, z: currBase.z * currLift },
          rotLonRad,
          rotLatRad,
        );
        if (rCurr.z > 0.02) {
          const tAhead = Math.min(1, t + 0.015);
          const nextBase = normalizeVec(slerp(corridor.vFrom, corridor.vTo, tAhead));
          const nextLift = 1 + Math.sin(tAhead * Math.PI) * corridor.arcPeak;
          const rNext = rotatePoint(
            { x: nextBase.x * nextLift, y: nextBase.y * nextLift, z: nextBase.z * nextLift },
            rotLonRad,
            rotLatRad,
          );
          const px = cx + rCurr.x * radius;
          const py = cy - rCurr.y * radius;
          const nx = cx + rNext.x * radius;
          const ny = cy - rNext.y * radius;
          const angle = Math.atan2(ny - py, nx - px);

          // Subtle glow under aircraft
          const glow = ctx.createRadialGradient(px, py, 0, px, py, 10);
          glow.addColorStop(0, `rgba(${rgb}, 0.55)`);
          glow.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();

          drawAircraftSilhouette(px, py, angle, isLight ? '#0f172a' : '#f8fafc', 4.6);
        }
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive rotating 3D Earth with global airport hubs and animated flight trajectories"
      className={`h-full w-full cursor-grab active:cursor-grabbing ${className}`}
    />
  );
}
