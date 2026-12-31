import {
  BillboardCollection,
  Cartesian2,
  Cartesian3,
  Color,
  Ellipsoid,
  HorizontalOrigin,
  Math as CesiumMath,
  NearFarScalar,
  SceneMode,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  VerticalOrigin,
  type Billboard,
  type Event,
  type Viewer,
} from 'cesium';
import type { AircraftState } from '@flight-trace/shared';

interface AnimatedAircraft {
  billboard: Billboard;
  fromLat: number;
  fromLon: number;
  fromAlt: number;
  fromHeading: number;
  toLat: number;
  toLon: number;
  toAlt: number;
  toHeading: number;
  curLat: number;
  curLon: number;
  curAlt: number;
  curHeading: number;
  hasHeading: boolean;
  onGround: boolean;
  startTimeMs: number;
  durationMs: number;
  animating: boolean;
}

const INTERPOLATION_DURATION_MS = 10_000;
const SNAP_DISTANCE_DEG = 2.0;
const HOVER_PICK_THROTTLE_MS = 80;

const COLOR_AIRBORNE = Color.fromCssColorString('#38bdf8');
const COLOR_GROUND = Color.fromCssColorString('#94a3b8');
const COLOR_SELECTED = Color.fromCssColorString('#facc15');
const COLOR_RING = Color.fromCssColorString('#38bdf8');

const SCALE_BY_DISTANCE = new NearFarScalar(50_000, 1.15, 16_000_000, 0.42);
const RING_SCALE_BY_DISTANCE = new NearFarScalar(50_000, 1.25, 16_000_000, 0.6);

/**
 * Generates a crisp white aircraft silhouette on an offscreen canvas so Cesium
 * can tint thousands of instances dynamically with zero external image fetches.
 */
function createAircraftIcon(): string {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(4, 7, 14, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';

  // Nose points straight up (0° = geographic North).
  ctx.beginPath();
  ctx.moveTo(0, -19); // Nose
  ctx.lineTo(3.4, -7);
  ctx.lineTo(18, 3); // Right wingtip
  ctx.lineTo(18, 7.5);
  ctx.lineTo(3.5, 2.5);
  ctx.lineTo(2.8, 12.5);
  ctx.lineTo(9.5, 17.5); // Right tailplane
  ctx.lineTo(9.5, 20.5);
  ctx.lineTo(0, 17.2);
  ctx.lineTo(-9.5, 20.5); // Left tailplane
  ctx.lineTo(-9.5, 17.5);
  ctx.lineTo(-2.8, 12.5);
  ctx.lineTo(-3.5, 2.5);
  ctx.lineTo(-18, 7.5);
  ctx.lineTo(-18, 3); // Left wingtip
  ctx.lineTo(-3.4, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function createUnknownHeadingIcon(): string {
  const size = 28;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(4, 7, 14, 0.85)';
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function createSelectionRingIcon(): string {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 26, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 21, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  let delta = (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  if (delta < -180) delta += 360;
  return delta;
}

function shortestLonDelta(fromLon: number, toLon: number): number {
  let delta = toLon - fromLon;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta;
}

function normalizeLon(lon: number): number {
  if (lon > 180) return lon - 360;
  if (lon < -180) return lon + 360;
  return lon;
}

function resolveDisplayAltitude(aircraft: AircraftState): number {
  if (aircraft.onGround) return 20;
  const alt = aircraft.geometricAltitudeMeters ?? aircraft.barometricAltitudeMeters;
  if (alt === null || !Number.isFinite(alt)) return 0;
  return Math.max(20, alt);
}

/**
 * High-performance CesiumJS aircraft marker layer using a single GPU-instanced
 * `BillboardCollection`. Keyed strictly by lowercase ICAO24 to guarantee zero
 * duplicate markers. Reuses the exact same billboard instances across 2D map
 * and 3D globe morph transitions, updating `alignedAxis` in place so headings
 * stay geographically accurate in both modes.
 */
export class AircraftLayer {
  private readonly viewer: Viewer;
  private readonly collection: BillboardCollection;
  private readonly selectionCollection: BillboardCollection;
  private readonly selectionRing: Billboard;
  private readonly aircraftIcon: string;
  private readonly unknownHeadingIcon: string;
  private readonly entries = new Map<string, AnimatedAircraft>();
  private readonly pickHandler: ScreenSpaceEventHandler;
  private readonly removePreRender: Event.RemoveCallback;
  private readonly scratchPosition = new Cartesian3();
  private readonly onSelectAircraft: (icao24: string | null) => void;
  private selectedIcao24: string | null = null;
  private lastHoverPickMs = 0;
  private isPointerDown = false;
  private destroyed = false;

  private readonly handlePointerDown = (): void => {
    this.isPointerDown = true;
  };

  private readonly handlePointerUp = (): void => {
    this.isPointerDown = false;
  };

  constructor(viewer: Viewer, onSelectAircraft: (icao24: string | null) => void) {
    this.viewer = viewer;
    this.onSelectAircraft = onSelectAircraft;

    this.aircraftIcon = createAircraftIcon();
    this.unknownHeadingIcon = createUnknownHeadingIcon();

    this.selectionCollection = viewer.scene.primitives.add(
      new BillboardCollection({ scene: viewer.scene }),
    );
    this.collection = viewer.scene.primitives.add(
      new BillboardCollection({ scene: viewer.scene }),
    );

    this.selectionRing = this.selectionCollection.add({
      show: false,
      position: Cartesian3.ZERO,
      image: createSelectionRingIcon(),
      color: COLOR_RING,
      width: 44,
      height: 44,
      scaleByDistance: RING_SCALE_BY_DISTANCE,
      horizontalOrigin: HorizontalOrigin.CENTER,
      verticalOrigin: VerticalOrigin.CENTER,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    });

    this.removePreRender = viewer.scene.preRender.addEventListener(this.handlePreRender);

    const canvas = viewer.scene.canvas;
    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: true });

    this.pickHandler = new ScreenSpaceEventHandler(canvas);
    this.pickHandler.setInputAction((movement: { position: Cartesian2 }) => {
      if (viewer.scene.mode === SceneMode.MORPHING) return;
      const picked = viewer.scene.pick(movement.position);
      if (picked && typeof picked.id === 'string' && this.entries.has(picked.id)) {
        this.onSelectAircraft(picked.id);
      } else {
        this.onSelectAircraft(null);
      }
    }, ScreenSpaceEventType.LEFT_CLICK);

    // Throttled hover hit-testing; skipped while dragging or morphing to avoid stalls.
    this.pickHandler.setInputAction((movement: { endPosition: Cartesian2 }) => {
      if (this.isPointerDown || viewer.scene.mode === SceneMode.MORPHING) {
        return;
      }
      const now = performance.now();
      if (now - this.lastHoverPickMs < HOVER_PICK_THROTTLE_MS) {
        return;
      }
      this.lastHoverPickMs = now;

      const picked = viewer.scene.pick(movement.endPosition);
      const isAircraft = Boolean(
        picked && typeof picked.id === 'string' && this.entries.has(picked.id),
      );
      canvas.style.cursor = isAircraft ? 'pointer' : '';
    }, ScreenSpaceEventType.MOUSE_MOVE);
  }

  private getAlignedAxis(hasHeading: boolean): Cartesian3 {
    return hasHeading ? Cartesian3.UNIT_Z : Cartesian3.ZERO;
  }

  public applySnapshot(aircraftList: AircraftState[]): void {
    if (this.destroyed) return;

    const seen = new Set<string>();
    const nowMs = performance.now();

    for (const aircraft of aircraftList) {
      if (aircraft.latitude === null || aircraft.longitude === null) continue;
      const id = aircraft.icao24.toLowerCase();
      seen.add(id);
      this.upsertAircraft(id, aircraft, nowMs, false);
    }

    for (const [id, entry] of this.entries) {
      if (!seen.has(id)) {
        this.collection.remove(entry.billboard);
        this.entries.delete(id);
      }
    }

    this.syncSelectionVisual();
    this.viewer.scene.requestRender();
  }

  public applyUpdate(updated: AircraftState[], removedIcao24s: string[]): void {
    if (this.destroyed) return;

    const nowMs = performance.now();

    for (const icao24 of removedIcao24s) {
      const id = icao24.toLowerCase();
      const entry = this.entries.get(id);
      if (entry) {
        this.collection.remove(entry.billboard);
        this.entries.delete(id);
      }
    }

    for (const aircraft of updated) {
      if (aircraft.latitude === null || aircraft.longitude === null) continue;
      const id = aircraft.icao24.toLowerCase();
      this.upsertAircraft(id, aircraft, nowMs, true);
    }

    this.syncSelectionVisual();
    this.viewer.scene.requestRender();
  }

  public setSelectedIcao24(icao24: string | null): void {
    if (this.destroyed) return;
    const normalized = icao24 ? icao24.toLowerCase() : null;
    if (this.selectedIcao24 === normalized) return;

    if (this.selectedIcao24) {
      const prev = this.entries.get(this.selectedIcao24);
      if (prev) {
        prev.billboard.color = prev.onGround ? COLOR_GROUND : COLOR_AIRBORNE;
        prev.billboard.width = prev.hasHeading ? 26 : 14;
        prev.billboard.height = prev.hasHeading ? 26 : 14;
      }
    }

    this.selectedIcao24 = normalized;
    this.syncSelectionVisual();
    this.viewer.scene.requestRender();
  }

  private upsertAircraft(
    id: string,
    aircraft: AircraftState,
    nowMs: number,
    interpolate: boolean,
  ): void {
    const lat = aircraft.latitude!;
    const lon = aircraft.longitude!;
    const alt = resolveDisplayAltitude(aircraft);
    const hasHeading = aircraft.headingDegrees !== null;
    const heading = aircraft.headingDegrees ?? 0;
    const isSelected = id === this.selectedIcao24;
    const is2D = this.viewer.scene.mode === SceneMode.SCENE2D;

    const existing = this.entries.get(id);
    if (!existing) {
      Cartesian3.fromDegrees(lon, lat, alt, Ellipsoid.WGS84, this.scratchPosition);
      const billboard = this.collection.add({
        id,
        position: this.scratchPosition,
        image: hasHeading ? this.aircraftIcon : this.unknownHeadingIcon,
        color: isSelected ? COLOR_SELECTED : aircraft.onGround ? COLOR_GROUND : COLOR_AIRBORNE,
        width: hasHeading ? (isSelected ? 32 : 26) : isSelected ? 18 : 14,
        height: hasHeading ? (isSelected ? 32 : 26) : isSelected ? 18 : 14,
        alignedAxis: this.getAlignedAxis(hasHeading),
        rotation: hasHeading ? -CesiumMath.toRadians(heading) : 0,
        scaleByDistance: SCALE_BY_DISTANCE,
        horizontalOrigin: HorizontalOrigin.CENTER,
        verticalOrigin: VerticalOrigin.CENTER,
        disableDepthTestDistance: is2D ? Number.POSITIVE_INFINITY : 1_500_000,
      });

      this.entries.set(id, {
        billboard,
        fromLat: lat,
        fromLon: lon,
        fromAlt: alt,
        fromHeading: heading,
        toLat: lat,
        toLon: lon,
        toAlt: alt,
        toHeading: heading,
        curLat: lat,
        curLon: lon,
        curAlt: alt,
        curHeading: heading,
        hasHeading,
        onGround: aircraft.onGround,
        startTimeMs: nowMs,
        durationMs: 0,
        animating: false,
      });
      return;
    }

    // Update icon/style if heading availability or ground state changed.
    if (existing.hasHeading !== hasHeading) {
      existing.hasHeading = hasHeading;
      existing.billboard.image = hasHeading ? this.aircraftIcon : this.unknownHeadingIcon;
      existing.billboard.alignedAxis = this.getAlignedAxis(hasHeading);
    }
    existing.onGround = aircraft.onGround;
    existing.billboard.color = isSelected
      ? COLOR_SELECTED
      : aircraft.onGround
        ? COLOR_GROUND
        : COLOR_AIRBORNE;
    existing.billboard.width = hasHeading ? (isSelected ? 32 : 26) : isSelected ? 18 : 14;
    existing.billboard.height = hasHeading ? (isSelected ? 32 : 26) : isSelected ? 18 : 14;

    const largeJump =
      Math.abs(lat - existing.curLat) > SNAP_DISTANCE_DEG ||
      Math.abs(shortestLonDelta(existing.curLon, lon)) > SNAP_DISTANCE_DEG;

    if (!interpolate || largeJump) {
      existing.fromLat = lat;
      existing.fromLon = lon;
      existing.fromAlt = alt;
      existing.fromHeading = heading;
      existing.toLat = lat;
      existing.toLon = lon;
      existing.toAlt = alt;
      existing.toHeading = heading;
      existing.curLat = lat;
      existing.curLon = lon;
      existing.curAlt = alt;
      existing.curHeading = heading;
      existing.animating = false;
      Cartesian3.fromDegrees(lon, lat, alt, Ellipsoid.WGS84, this.scratchPosition);
      existing.billboard.position = this.scratchPosition;
      existing.billboard.rotation = hasHeading ? -CesiumMath.toRadians(heading) : 0;
      return;
    }

    existing.fromLat = existing.curLat;
    existing.fromLon = existing.curLon;
    existing.fromAlt = existing.curAlt;
    existing.fromHeading = existing.curHeading;
    existing.toLat = lat;
    existing.toLon = lon;
    existing.toAlt = alt;
    existing.toHeading = heading;
    existing.startTimeMs = nowMs;
    existing.durationMs = INTERPOLATION_DURATION_MS;
    existing.animating = true;
  }

  private readonly handlePreRender = (): void => {
    if (this.destroyed) return;
    const nowMs = performance.now();
    let anyAnimating = false;

    for (const entry of this.entries.values()) {
      if (!entry.animating) continue;

      const rawT =
        entry.durationMs > 0 ? Math.min(1, (nowMs - entry.startTimeMs) / entry.durationMs) : 1;
      // Smooth ease-out curve prevents sudden stops.
      const t = 1 - (1 - rawT) ** 2;

      entry.curLat = entry.fromLat + (entry.toLat - entry.fromLat) * t;
      entry.curLon = normalizeLon(
        entry.fromLon + shortestLonDelta(entry.fromLon, entry.toLon) * t,
      );
      entry.curAlt = entry.fromAlt + (entry.toAlt - entry.fromAlt) * t;

      Cartesian3.fromDegrees(
        entry.curLon,
        entry.curLat,
        entry.curAlt,
        Ellipsoid.WGS84,
        this.scratchPosition,
      );
      entry.billboard.position = this.scratchPosition;

      if (entry.hasHeading) {
        entry.curHeading =
          (entry.fromHeading + shortestAngleDelta(entry.fromHeading, entry.toHeading) * t + 360) %
          360;
        entry.billboard.rotation = -CesiumMath.toRadians(entry.curHeading);
      }

      if (rawT >= 1) {
        entry.animating = false;
      } else {
        anyAnimating = true;
      }
    }

    if (this.selectedIcao24) {
      const selected = this.entries.get(this.selectedIcao24);
      if (selected) {
        this.selectionRing.show = true;
        this.selectionRing.position = selected.billboard.position;
      } else {
        this.selectionRing.show = false;
      }
    }

    // With requestRenderMode enabled, keep scheduling frames only while aircraft glide.
    if (anyAnimating) {
      this.viewer.scene.requestRender();
    }
  };

  private syncSelectionVisual(): void {
    if (!this.selectedIcao24) {
      this.selectionRing.show = false;
      return;
    }

    const selected = this.entries.get(this.selectedIcao24);
    if (!selected) {
      this.selectionRing.show = false;
      return;
    }

    selected.billboard.color = COLOR_SELECTED;
    selected.billboard.width = selected.hasHeading ? 32 : 18;
    selected.billboard.height = selected.hasHeading ? 32 : 18;
    this.selectionRing.show = true;
    this.selectionRing.position = selected.billboard.position;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.removePreRender();
    this.pickHandler.destroy();
    const canvas = this.viewer.scene.canvas;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    canvas.style.cursor = '';
    this.viewer.scene.primitives.remove(this.collection);
    this.viewer.scene.primitives.remove(this.selectionCollection);
    this.entries.clear();
  }
}
