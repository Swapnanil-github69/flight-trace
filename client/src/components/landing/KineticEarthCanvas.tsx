import { useEffect, useRef } from 'react';
import { useTheme } from '@/hooks/useTheme';
import { AIRPORT_HUBS, HERO_CORRIDORS, type LonLat } from './geoData';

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
  const cosY = Math.cos(rotLonRad);
  const sinY = Math.sin(rotLonRad);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;
  const y1 = p.y;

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

const HUB_BY_IATA = new Map(AIRPORT_HUBS.map((h) => [h.iata, h]));

const PRECOMPUTED_CORRIDORS = HERO_CORRIDORS.flatMap((c) => {
  const from = HUB_BY_IATA.get(c.from);
  const to = HUB_BY_IATA.get(c.to);
  if (!from || !to) return [];
  const vFrom = lonLatToVec3(from.lon, from.lat);
  const vTo = lonLatToVec3(to.lon, to.lat);
  const dot = Math.max(-1, Math.min(1, vFrom.x * vTo.x + vFrom.y * vTo.y + vFrom.z * vTo.z));
  const distRad = Math.acos(dot);
  const arcPeak = 0.045 + distRad * 0.085;
  const steps = 48;
  const arcPoints: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const base = normalizeVec(slerp(vFrom, vTo, t));
    const lift = 1 + Math.sin(t * Math.PI) * arcPeak;
    arcPoints.push({ x: base.x * lift, y: base.y * lift, z: base.z * lift });
  }
  return [{ ...c, vFrom, vTo, arcPeak, arcPoints }];
});

// Additional real global aviation city dots for subtle glowing lights across continents.
const EXTRA_CITY_POINTS: readonly { lonLat: LonLat; warm: boolean; phase: number }[] = [
  { lonLat: [-122.33, 47.61], warm: true, phase: 0.2 }, // Seattle
  { lonLat: [-122.42, 37.77], warm: false, phase: 1.4 }, // San Francisco
  { lonLat: [-104.99, 39.74], warm: true, phase: 2.1 }, // Denver
  { lonLat: [-95.37, 29.76], warm: true, phase: 0.9 }, // Houston
  { lonLat: [-87.63, 41.88], warm: false, phase: 3.1 }, // Chicago
  { lonLat: [-80.19, 25.76], warm: true, phase: 1.7 }, // Miami
  { lonLat: [-79.38, 43.65], warm: false, phase: 2.6 }, // Toronto
  { lonLat: [-99.13, 19.43], warm: true, phase: 0.5 }, // Mexico City
  { lonLat: [-149.9, 61.22], warm: false, phase: 3.8 }, // Anchorage
  { lonLat: [-157.86, 21.31], warm: false, phase: 4.1 }, // Honolulu
  { lonLat: [-58.38, -34.6], warm: true, phase: 1.2 }, // Buenos Aires
  { lonLat: [-74.07, 4.71], warm: false, phase: 2.9 }, // Bogota
  { lonLat: [-3.7, 40.42], warm: true, phase: 0.7 }, // Madrid
  { lonLat: [12.5, 41.9], warm: true, phase: 1.8 }, // Rome
  { lonLat: [28.98, 41.01], warm: false, phase: 2.3 }, // Istanbul
  { lonLat: [31.24, 30.04], warm: true, phase: 0.4 }, // Cairo
  { lonLat: [37.62, 55.76], warm: false, phase: 3.4 }, // Moscow
  { lonLat: [18.42, -33.92], warm: false, phase: 1.1 }, // Cape Town
  { lonLat: [3.38, 6.52], warm: true, phase: 2.7 }, // Lagos
  { lonLat: [51.53, 25.29], warm: true, phase: 0.8 }, // Doha
  { lonLat: [72.88, 19.08], warm: true, phase: 1.5 }, // Mumbai
  { lonLat: [77.59, 12.97], warm: false, phase: 2.2 }, // Bengaluru
  { lonLat: [88.36, 22.57], warm: true, phase: 3.5 }, // Kolkata
  { lonLat: [100.5, 13.76], warm: false, phase: 0.6 }, // Bangkok
  { lonLat: [114.17, 22.32], warm: true, phase: 1.9 }, // Hong Kong
  { lonLat: [116.41, 39.9], warm: false, phase: 2.8 }, // Beijing
  { lonLat: [121.47, 31.23], warm: true, phase: 3.2 }, // Shanghai
  { lonLat: [126.98, 37.57], warm: false, phase: 1.3 }, // Seoul
  { lonLat: [121.0, 14.6], warm: true, phase: 2.4 }, // Manila
  { lonLat: [174.76, -36.85], warm: false, phase: 0.3 }, // Auckland
];

const PRECOMPUTED_HUBS = AIRPORT_HUBS.map((h) => ({
  ...h,
  vec: lonLatToVec3(h.lon, h.lat),
}));

const PRECOMPUTED_EXTRA_DOTS = EXTRA_CITY_POINTS.map((p) => ({
  ...p,
  vec: lonLatToVec3(p.lonLat[0], p.lonLat[1]),
}));

// Elevated orbital ring tracks curving above the globe limb with subtle amber/gold markers.
const ORBIT_RINGS = [
  { tiltX: 0.42, tiltZ: -0.32, alt: 1.21, count: 16, speed: 0.028, phase: 0.1 },
  { tiltX: -0.58, tiltZ: 0.48, alt: 1.17, count: 12, speed: -0.022, phase: 0.55 },
] as const;

function orbitalPoint(theta: number, tiltX: number, tiltZ: number, alt: number): Vec3 {
  const x0 = Math.cos(theta) * alt;
  const y0 = 0;
  const z0 = Math.sin(theta) * alt;

  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y1 = y0 * cosX - z0 * sinX;
  const z1 = y0 * sinX + z0 * cosX;

  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  return {
    x: x0 * cosZ - y1 * sinZ,
    y: x0 * sinZ + y1 * cosZ,
    z: z1,
  };
}

const STARS = Array.from({ length: 165 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 97.1) * 43758.5453;
  return {
    x: s1 - Math.floor(s1),
    y: s2 - Math.floor(s2),
    r: 0.45 + (s3 - Math.floor(s3)) * 1.15,
    a: 0.18 + (s3 - Math.floor(s3)) * 0.52,
  };
});

const VERTEX_SHADER = `
  attribute vec2 aPos;
  void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D uEarthTex;
  uniform vec2 uResolution;
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform float uRotLon;
  uniform float uRotLat;
  uniform float uTime;
  uniform float uIsLight;
  uniform float uHasTex;

  const float PI = 3.14159265359;

  // Lightweight procedural value noise for subtle drifting atmospheric clouds
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.06 + vec2(13.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Convert WebGL bottom-up fragCoord to top-down canvas coordinates centered on globe
    vec2 fragTopDown = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
    vec2 d = (fragTopDown - uCenter) / uRadius;
    float nx = d.x;
    float ny = -d.y;
    float r2 = nx * nx + ny * ny;
    float r = sqrt(r2);

    // Directional sun coming from upper-left/slightly forward for dramatic limb glow
    vec3 sunDir = normalize(vec3(-0.58, 0.56, 0.59));

    if (r >= 1.0) {
      // Soft atmospheric outer glow halo around the planet limb (seamless with r < 1.0 edge)
      float haloDist = r - 1.0;
      float halo = exp(-haloDist * 8.5) * 0.72 + exp(-haloDist * 22.0) * 0.58;
      vec3 rimDir = normalize(vec3(nx, ny, 0.08));
      float sunSide = mix(0.28, 1.0, clamp(dot(rimDir, sunDir) * 0.72 + 0.58, 0.0, 1.0));

      vec3 outerCol = uIsLight > 0.5
        ? vec3(0.24, 0.64, 0.96)
        : mix(vec3(0.08, 0.36, 0.92), vec3(0.42, 0.78, 1.0), clamp(exp(-haloDist * 14.0), 0.0, 1.0));

      float alpha = clamp(halo * sunSide * (uIsLight > 0.5 ? 0.54 : 0.96), 0.0, 1.0);
      gl_FragColor = vec4(outerCol * alpha, alpha);
      return;
    }

    float nz = sqrt(max(0.0, 1.0 - r2));
    vec3 viewNormal = vec3(nx, ny, nz);

    // Inverse rotate screen normal -> world unit vector matching 2D overlay lonLatToVec3
    float cosX = cos(uRotLat);
    float sinX = sin(uRotLat);
    float y1 = ny * cosX + nz * sinX;
    float z1 = -ny * sinX + nz * cosX;
    float x1 = nx;

    float cosY = cos(uRotLon);
    float sinY = sin(uRotLon);
    vec3 p = vec3(
      x1 * cosY + z1 * sinY,
      y1,
      -x1 * sinY + z1 * cosY
    );

    float lat = asin(clamp(p.y, -1.0, 1.0));
    float lon = atan(p.x, p.z);
    vec2 uv = vec2(0.5 + lon / (2.0 * PI), 0.5 - lat / PI);

    vec3 texCol = vec3(0.06, 0.19, 0.42);
    if (uHasTex > 0.5) {
      texCol = texture2D(uEarthTex, uv).rgb;
    }

    // Identify ocean vs land/snow from NaturalEarthII colors
    float blueDominance = texCol.b - max(texCol.r, texCol.g * 0.92);
    float isOcean = smoothstep(0.02, 0.16, blueDominance);
    float isSnow = smoothstep(0.68, 0.88, min(texCol.r, min(texCol.g, texCol.b)));

    vec3 surfaceCol;
    if (uIsLight > 0.5) {
      vec3 brightOcean = mix(vec3(0.08, 0.30, 0.62), vec3(0.22, 0.56, 0.86), clamp(texCol.b * 1.15, 0.0, 1.0));
      vec3 brightLand = texCol * vec3(1.02, 1.01, 0.98);
      surfaceCol = mix(brightLand, brightOcean, isOcean * 0.88);
    } else {
      // Deep sapphire satellite oceans with subtle glowing bathymetry trenches
      float ridgeDetail = clamp((texCol.b - 0.34) * 2.1, 0.0, 1.0);
      vec3 deepOcean = mix(vec3(0.015, 0.06, 0.18), vec3(0.08, 0.28, 0.58), ridgeDetail);

      // Rich natural desert/tan/charcoal continents + crisp white Arctic snow (no neon green!)
      float lum = dot(texCol, vec3(0.299, 0.587, 0.114));
      vec3 desaturatedLand = mix(vec3(lum), texCol, 0.62);
      vec3 warmLand = desaturatedLand * vec3(1.12, 0.96, 0.78);
      vec3 landCol = mix(warmLand, vec3(0.84, 0.9, 0.98), isSnow * 0.85);

      surfaceCol = mix(landCol, deepOcean, isOcean);
    }

    // Subtle wispy drifting cloud cover (stronger near poles & mid-latitudes)
    float cloudNoise = fbm(vec2(lon * 2.1 + uTime * 0.008, lat * 3.1));
    float cloudMask = smoothstep(0.56, 0.82, cloudNoise);
    float cloudBand = 0.45 + 0.55 * smoothstep(0.15, 0.9, abs(p.y));
    float cloudAlpha = cloudMask * cloudBand * (uIsLight > 0.5 ? 0.36 : 0.32);
    surfaceCol = mix(surfaceCol, vec3(0.92, 0.96, 1.0), cloudAlpha);

    // Directional sunlight + soft terminator + gentle ambient fill
    float ndl = dot(viewNormal, sunDir);
    float lit = uIsLight > 0.5
      ? mix(0.62, 1.08, smoothstep(-0.35, 0.78, ndl))
      : mix(0.16, 1.18, smoothstep(-0.42, 0.72, ndl));

    vec3 litCol = surfaceCol * lit;

    // Subtle ocean specular sun glint
    vec3 halfVec = normalize(sunDir + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(viewNormal, halfVec), 0.0), 34.0) * isOcean * (1.0 - cloudAlpha);
    litCol += vec3(0.45, 0.72, 1.0) * spec * (uIsLight > 0.5 ? 0.25 : 0.36);

    // Inner Fresnel atmospheric Rayleigh scattering along the horizon rim
    float fresnel = pow(max(1.0 - nz, 0.0001), 2.55);
    float fresnelSun = mix(0.32, 1.0, clamp(ndl * 0.65 + 0.58, 0.0, 1.0));
    vec3 innerAtmos = uIsLight > 0.5 ? vec3(0.34, 0.72, 1.0) : vec3(0.36, 0.72, 1.0);
    litCol = mix(litCol, innerAtmos, clamp(fresnel * fresnelSun * (uIsLight > 0.5 ? 0.68 : 0.94), 0.0, 0.95));

    // Seamless blend into the outer atmospheric glow at the planet limb (no dark 1px ring)
    vec3 rimDir = normalize(vec3(nx, ny, 0.08));
    float outerSunSide = mix(0.28, 1.0, clamp(dot(rimDir, sunDir) * 0.72 + 0.58, 0.0, 1.0));
    vec3 outerRimCol = uIsLight > 0.5 ? vec3(0.24, 0.64, 0.96) : vec3(0.42, 0.78, 1.0);
    float outerRimAlpha = clamp(1.3 * outerSunSide * (uIsLight > 0.5 ? 0.54 : 0.96), 0.0, 1.0);
    float limbBlend = smoothstep(0.985, 1.0, r);
    vec3 finalCol = mix(litCol, outerRimCol * outerRimAlpha, limbBlend);
    float finalAlpha = mix(1.0, outerRimAlpha, limbBlend);
    gl_FragColor = vec4(finalCol, finalAlpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface KineticEarthCanvasProps {
  className?: string;
}

/**
 * Interactive photorealistic 3D Earth powered by a lightweight native WebGL
 * sphere shader over Cesium's bundled Natural Earth II texture, paired with a
 * pixel-synced 2D overlay rendering hovering city dots, dotted orbital arcs,
 * and animated aircraft silhouettes — zero CesiumJS bundle overhead on `/`.
 */
export function KineticEarthCanvas({ className = '' }: KineticEarthCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !glCanvas || !overlayCanvas) return;

    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) return;

    const gl = glCanvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });

    let program: WebGLProgram | null = null;
    let earthTex: WebGLTexture | null = null;
    let hasTex = false;
    let uniforms: {
      uEarthTex: WebGLUniformLocation | null;
      uResolution: WebGLUniformLocation | null;
      uCenter: WebGLUniformLocation | null;
      uRadius: WebGLUniformLocation | null;
      uRotLon: WebGLUniformLocation | null;
      uRotLat: WebGLUniformLocation | null;
      uTime: WebGLUniformLocation | null;
      uIsLight: WebGLUniformLocation | null;
      uHasTex: WebGLUniformLocation | null;
    } | null = null;
    let posBuffer: WebGLBuffer | null = null;
    let vertShader: WebGLShader | null = null;
    let fragShader: WebGLShader | null = null;

    if (gl) {
      vertShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      fragShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (vertShader && fragShader) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vertShader);
          gl.attachShader(program, fragShader);
          gl.linkProgram(program);
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program);
            posBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              gl.STATIC_DRAW,
            );
            const aPos = gl.getAttribLocation(program, 'aPos');
            gl.enableVertexAttribArray(aPos);
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

            uniforms = {
              uEarthTex: gl.getUniformLocation(program, 'uEarthTex'),
              uResolution: gl.getUniformLocation(program, 'uResolution'),
              uCenter: gl.getUniformLocation(program, 'uCenter'),
              uRadius: gl.getUniformLocation(program, 'uRadius'),
              uRotLon: gl.getUniformLocation(program, 'uRotLon'),
              uRotLat: gl.getUniformLocation(program, 'uRotLat'),
              uTime: gl.getUniformLocation(program, 'uTime'),
              uIsLight: gl.getUniformLocation(program, 'uIsLight'),
              uHasTex: gl.getUniformLocation(program, 'uHasTex'),
            };

            earthTex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, earthTex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texImage2D(
              gl.TEXTURE_2D,
              0,
              gl.RGB,
              1,
              1,
              0,
              gl.RGB,
              gl.UNSIGNED_BYTE,
              new Uint8Array([14, 48, 108]),
            );
          } else {
            gl.deleteProgram(program);
            program = null;
          }
        }
      }
    }

    let rafId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let triggerReducedRedraw: (() => void) | null = null;

    let disposed = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (disposed || !gl || !earthTex) return;
      gl.bindTexture(gl.TEXTURE_2D, earthTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      hasTex = true;
      if (triggerReducedRedraw) triggerReducedRedraw();
    };
    img.src = '/images/earth-natural.jpg';

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      const pxW = Math.round(width * dpr);
      const pxH = Math.round(height * dpr);
      overlayCanvas.width = pxW;
      overlayCanvas.height = pxH;
      glCanvas.width = pxW;
      glCanvas.height = pxH;
      if (gl) {
        gl.viewport(0, 0, pxW, pxH);
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Start showing Europe / Middle East / India / North Atlantic for rich coastline & hub density.
    let lonDeg = 22;
    let latDeg = 27;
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
      latDeg = Math.max(-42, Math.min(62, latDeg + dy * 0.24));
      targetVelLon = -dx * 0.04;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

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
      ctx.moveTo(size * 1.35, 0);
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

    const drawHoveringDot = (px: number, py: number, rgb: string, radiusPx: number, alpha: number) => {
      const glow = ctx.createRadialGradient(px, py, 0, px, py, radiusPx * 3.4);
      glow.addColorStop(0, `rgba(${rgb}, ${0.85 * alpha})`);
      glow.addColorStop(0.45, `rgba(${rgb}, ${0.28 * alpha})`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, radiusPx * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.96 * alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, radiusPx, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawOrbitRings = (
      cx: number,
      cy: number,
      radius: number,
      rotLonRad: number,
      rotLatRad: number,
      elapsedSec: number,
      frontHalf: boolean,
      isLight: boolean,
    ) => {
      for (const ring of ORBIT_RINGS) {
        ctx.save();
        ctx.beginPath();
        let drawing = false;
        const segments = 96;
        for (let i = 0; i <= segments; i++) {
          const theta = (i / segments) * Math.PI * 2;
          const world = orbitalPoint(theta, ring.tiltX, ring.tiltZ, ring.alt);
          const r = rotatePoint(world, rotLonRad, rotLatRad);
          const visible = frontHalf ? r.z >= 0 : r.z < 0 && Math.hypot(r.x, r.y) > 0.96;
          if (visible) {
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
        ctx.strokeStyle = isLight
          ? `rgba(217, 119, 6, ${frontHalf ? 0.34 : 0.16})`
          : `rgba(245, 185, 92, ${frontHalf ? 0.34 : 0.18})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tiny glowing orbital dash markers moving along the elevated track
        for (let m = 0; m < ring.count; m++) {
          const theta = (m / ring.count) * Math.PI * 2 + elapsedSec * ring.speed + ring.phase;
          const world = orbitalPoint(theta, ring.tiltX, ring.tiltZ, ring.alt);
          const r = rotatePoint(world, rotLonRad, rotLatRad);
          const visible = frontHalf ? r.z >= 0 : r.z < 0 && Math.hypot(r.x, r.y) > 0.98;
          if (!visible) continue;

          const worldAhead = orbitalPoint(theta + 0.04, ring.tiltX, ring.tiltZ, ring.alt);
          const rAhead = rotatePoint(worldAhead, rotLonRad, rotLatRad);
          const px = cx + r.x * radius;
          const py = cy - r.y * radius;
          const ang = Math.atan2(-(rAhead.y - r.y), rAhead.x - r.x);

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.fillStyle = isLight
            ? 'rgba(217, 119, 6, 0.85)'
            : 'rgba(251, 191, 96, 0.85)';
          ctx.fillRect(-4, -1.3, 8, 2.6);
          ctx.restore();
        }
        ctx.restore();
      }
    };

    const renderFrame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      if (!prefersReducedMotion) {
        elapsedSec += dt;
        if (!dragging) {
          lonDeg += dt * 3.8 + targetVelLon;
          targetVelLon *= 0.94;
        }
      }

      const isLight = themeRef.current === 'light';
      const isWide = width >= 960;
      const cx = isWide ? width * 0.67 : width * 0.5;
      const cy = isWide ? height * 0.535 : height * 0.45;
      const radius = Math.min(isWide ? width * 0.33 : width * 0.42, height * 0.405, 385);

      const rotLonRad = lonDeg * DEG2RAD;
      const rotLatRad = latDeg * DEG2RAD;

      // Render WebGL photorealistic 3D Earth sphere
      if (gl && program && uniforms) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform2f(uniforms.uResolution, width * dpr, height * dpr);
        gl.uniform2f(uniforms.uCenter, cx * dpr, cy * dpr);
        gl.uniform1f(uniforms.uRadius, radius * dpr);
        gl.uniform1f(uniforms.uRotLon, rotLonRad);
        gl.uniform1f(uniforms.uRotLat, rotLatRad);
        gl.uniform1f(uniforms.uTime, elapsedSec);
        gl.uniform1f(uniforms.uIsLight, isLight ? 1.0 : 0.0);
        gl.uniform1f(uniforms.uHasTex, hasTex ? 1.0 : 0.0);
        if (earthTex) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, earthTex);
          gl.uniform1i(uniforms.uEarthTex, 0);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // Render 2D overlay: stars (behind sphere), orbital rings, hovering city dots & airplanes
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Stars masked outside the Earth sphere (dark mode only)
      if (!isLight) {
        for (const s of STARS) {
          const sx = s.x * width;
          const sy = s.y * height;
          if (Math.hypot(sx - cx, sy - cy) < radius * 1.02) continue;
          const twinkle = prefersReducedMotion ? 1 : 0.72 + 0.28 * Math.sin(elapsedSec * 1.4 + s.x * 26);
          ctx.fillStyle = `rgba(235, 244, 255, ${s.a * twinkle})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Fallback shaded sphere only if WebGL is unavailable
      if (!gl || !program) {
        const fb = ctx.createRadialGradient(
          cx - radius * 0.35,
          cy - radius * 0.3,
          radius * 0.1,
          cx,
          cy,
          radius,
        );
        fb.addColorStop(0, isLight ? '#60a5fa' : '#1d4ed8');
        fb.addColorStop(1, isLight ? '#1e3a8a' : '#020617');
        ctx.fillStyle = fb;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Back half of dotted orbital rings (arching behind the horizon)
      drawOrbitRings(cx, cy, radius, rotLonRad, rotLatRad, elapsedSec, false, isLight);

      // Subtle glowing city lights hovering slightly above the surface (extra global dots)
      for (const pt of PRECOMPUTED_EXTRA_DOTS) {
        const lift = 1.012;
        const r = rotatePoint(
          { x: pt.vec.x * lift, y: pt.vec.y * lift, z: pt.vec.z * lift },
          rotLonRad,
          rotLatRad,
        );
        if (r.z <= 0.08) continue;
        const twinkle = prefersReducedMotion ? 1 : 0.78 + 0.22 * Math.sin(elapsedSec * 1.8 + pt.phase);
        const alpha = Math.min(1, r.z * 2.1) * twinkle;
        const px = cx + r.x * radius;
        const py = cy - r.y * radius;
        const rgb = pt.warm ? '255, 224, 150' : '186, 230, 255';
        drawHoveringDot(px, py, rgb, 1.55, alpha);
      }

      // Primary airport hub hovering dots + pulsing halos
      for (const hub of PRECOMPUTED_HUBS) {
        const lift = 1.018;
        const r = rotatePoint(
          { x: hub.vec.x * lift, y: hub.vec.y * lift, z: hub.vec.z * lift },
          rotLonRad,
          rotLatRad,
        );
        if (r.z <= 0.06) continue;
        const alpha = Math.min(1, r.z * 2.4);
        const px = cx + r.x * radius;
        const py = cy - r.y * radius;
        const rgb =
          hub.accent === 'amber'
            ? '251, 191, 96'
            : hub.accent === 'slate'
              ? '235, 244, 255'
              : '125, 211, 252';

        const rawPulse = (elapsedSec * 0.6 + hub.lon * 0.03) % 1;
        const pulse = rawPulse < 0 ? rawPulse + 1 : rawPulse;
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - pulse) * 0.45 * alpha})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, 2.5 + pulse * 10), 0, Math.PI * 2);
        ctx.stroke();

        drawHoveringDot(px, py, rgb, 2.1, alpha);

        if (r.z > 0.42) {
          ctx.font = '600 9.5px "Josefin Sans", sans-serif';
          ctx.fillStyle = isLight
            ? `rgba(255, 255, 255, ${0.9 * alpha})`
            : `rgba(235, 244, 255, ${0.8 * alpha})`;
          ctx.fillText(hub.iata, px + 6, py + 3);
        }
      }

      // Animated great-circle dotted arcs & hovering miniature airplanes
      for (const corridor of PRECOMPUTED_CORRIDORS) {
        const rgb =
          corridor.color === 'amber'
            ? '251, 191, 96'
            : corridor.color === 'blue'
              ? '186, 230, 255'
              : '96, 196, 255';

        // Faint dotted corridor arc above Earth
        ctx.save();
        ctx.beginPath();
        let drawing = false;
        for (const p of corridor.arcPoints) {
          const r = rotatePoint(p, rotLonRad, rotLatRad);
          if (r.z > -0.02) {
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
        ctx.strokeStyle = `rgba(${rgb}, 0.24)`;
        ctx.lineWidth = 0.9;
        ctx.setLineDash([2, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Active hovering aircraft contrail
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
          if (r.z > 0.0) {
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
        ctx.strokeStyle = `rgba(${rgb}, 0.88)`;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Aircraft silhouette hovering along tangent + tiny glowing beacon dot
        const currBase = normalizeVec(slerp(corridor.vFrom, corridor.vTo, t));
        const currLift = 1 + Math.sin(t * Math.PI) * corridor.arcPeak;
        const rCurr = rotatePoint(
          { x: currBase.x * currLift, y: currBase.y * currLift, z: currBase.z * currLift },
          rotLonRad,
          rotLatRad,
        );
        if (rCurr.z > 0.03) {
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

          // Tiny glowing dot directly under hovering aircraft
          drawHoveringDot(px, py, rgb, 1.4, Math.min(1, rCurr.z * 2.4));
          drawAircraftSilhouette(px, py, angle, '#ffffff', 4.4);
        }
      }

      // Front half of dotted orbital rings
      drawOrbitRings(cx, cy, radius, rotLonRad, rotLatRad, elapsedSec, true, isLight);

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    if (prefersReducedMotion) {
      triggerReducedRedraw = () => renderFrame(performance.now());
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (gl) {
        if (earthTex) gl.deleteTexture(earthTex);
        if (posBuffer) gl.deleteBuffer(posBuffer);
        if (vertShader) gl.deleteShader(vertShader);
        if (fragShader) gl.deleteShader(fragShader);
        if (program) gl.deleteProgram(program);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive photorealistic 3D Earth with hovering aircraft, glowing city lights, and dotted flight paths"
      className={`relative h-full w-full cursor-grab active:cursor-grabbing ${className}`}
    >
      <canvas ref={glCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={overlayCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
