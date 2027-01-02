import {
  Axis,
  BillboardCollection,
  Cartesian2,
  Cartesian3,
  Color,
  ColorBlendMode,
  Ellipsoid,
  HeadingPitchRange,
  HeadingPitchRoll,
  HorizontalOrigin,
  JulianDate,
  Math as CesiumMath,
  Matrix4,
  Model,
  NearFarScalar,
  PrimitiveCollection,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  ShadowMode,
  Transforms,
  VerticalOrigin,
  type Billboard,
  type Event,
  type Viewer,
} from 'cesium';
import type {
  AircraftMetadata,
  AircraftState,
  CameraFollowMode,
  FlightTrailPoint,
} from '@flight-trace/shared';
import {
  resolveAircraftModel,
  type AircraftModelDefinition,
} from './AircraftModelRegistry';
import {
  AircraftPositionInterpolationService,
  type AircraftMovementStatus,
  type InterpolatedPose,
} from './AircraftPositionInterpolationService';

export interface MovementMonitorStats {
  animatingCount: number;
  avgBufferSize: number;
  clockAdvancing: boolean;
  clockShouldAnimate: boolean;
  selectedStatus: AircraftMovementStatus | null;
  selectedBufferSize: number;
  selectedLastTwo: Array<{ lat: number; lon: number; alt: number; timestampMs: number }>;
}

interface RenderEntry {
  icao24: string;
  billboard: Billboard;
  pose: InterpolatedPose;
  worldPosition: Cartesian3;
}

interface ActiveModelEntry {
  icao24: string;
  modelKey: string;
  def: AircraftModelDefinition;
  model: Model | null;
  ready: boolean;
  loading: boolean;
  failed: boolean;
}

const HOVER_PICK_THROTTLE_MS = 80;
/** Upgrade to real 3D GLB aircraft models from regional/overhead zoom (<= 2,500 km). */
const CLOSE_VIEW_MAX_CAMERA_ALT_METERS = 2_500_000;
// Cap concurrent 3D GLB models so shader compilation stays snappy when zooming in.
const MAX_ACTIVE_MODELS = 12;
const MODEL_EVAL_THROTTLE_MS = 250;

const COLOR_AIRBORNE = Color.fromCssColorString('#f1f5f9').withAlpha(0.9);
const COLOR_GROUND = Color.fromCssColorString('#94a3b8').withAlpha(0.58);
const COLOR_STALE = Color.fromCssColorString('#64748b').withAlpha(0.45);
const COLOR_SELECTED = Color.fromCssColorString('#fbbf24');
const COLOR_MODEL_SELECTED_TINT = Color.fromCssColorString('#38bdf8');
const COLOR_MODEL_FALLBACK_TINT = Color.fromCssColorString('#cbd5e1');
const COLOR_RING = Color.fromCssColorString('#fbbf24').withAlpha(0.92);

// Tighter distant scale & soft orbital translucency prevent dense clutter at global zoom.
const SCALE_BY_DISTANCE = new NearFarScalar(60_000, 1.02, 18_000_000, 0.24);
const TRANSLUCENCY_BY_DISTANCE = new NearFarScalar(300_000, 0.98, 18_000_000, 0.72);
const FULL_OPACITY = new NearFarScalar(0, 1.0, 100_000_000, 1.0);
const RING_SCALE_BY_DISTANCE = new NearFarScalar(50_000, 1.25, 16_000_000, 0.55);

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

  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(3.4, -7);
  ctx.lineTo(18, 3);
  ctx.lineTo(18, 7.5);
  ctx.lineTo(3.5, 2.5);
  ctx.lineTo(2.8, 12.5);
  ctx.lineTo(9.5, 17.5);
  ctx.lineTo(9.5, 20.5);
  ctx.lineTo(0, 17.2);
  ctx.lineTo(-9.5, 20.5);
  ctx.lineTo(-9.5, 17.5);
  ctx.lineTo(-2.8, 12.5);
  ctx.lineTo(-3.5, 2.5);
  ctx.lineTo(-18, 7.5);
  ctx.lineTo(-18, 3);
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

export interface AircraftRenderingCallbacks {
  onSelectAircraft: (icao24: string | null) => void;
  onRequestMetadataBatch?: (icao24s: string[]) => void;
  onModelLoadError?: (icao24: string, url: string, message: string) => void;
}

/**
 * Hybrid distance-based CesiumJS aircraft renderer with:
 * - GPU-instanced billboards globally (handles 10k+ aircraft effortlessly).
 * - Automatic GLB 3D aircraft model upgrade at regional/close views (<= 2,500 km)
 *   and always for the selected aircraft regardless of zoom level.
 * - Safe `model.readyEvent` handoff so models never disappear under `requestRenderMode`.
 * - Smooth time-based interpolation synchronized to OpenSky's real poll interval.
 * - Smooth camera-follow perspectives (free, top, behind, side, orbit).
 */
export class AircraftRenderingService {
  private readonly viewer: Viewer;
  private readonly collection: BillboardCollection;
  private readonly selectionCollection: BillboardCollection;
  private readonly modelCollection: PrimitiveCollection;
  private readonly selectionRing: Billboard;
  private readonly aircraftIcon: string;
  private readonly unknownHeadingIcon: string;
  private readonly interpolator = new AircraftPositionInterpolationService();
  private readonly entries = new Map<string, RenderEntry>();
  private readonly activeModels = new Map<string, ActiveModelEntry>();
  private readonly metadataByIcao24 = new Map<string, AircraftMetadata>();
  private readonly requestedMetadata = new Set<string>();
  private readonly pickHandler: ScreenSpaceEventHandler;
  private readonly removePreUpdate: Event.RemoveCallback;
  private readonly removeCameraChanged: Event.RemoveCallback;
  private readonly callbacks: AircraftRenderingCallbacks;

  private readonly scratchHpr = new HeadingPitchRoll();
  private readonly scratchMatrix = new Matrix4();
  private readonly scratchFollowHpr = new HeadingPitchRange();

  private selectedIcao24: string | null = null;
  private modelsEnabled = true;
  private followMode: CameraFollowMode = 'free';
  private lastHoverPickMs = 0;
  private lastModelEvalMs = 0;
  private animatingCount = 0;
  private lastClockTime: JulianDate | null = null;
  private clockAdvancing = false;
  private isPointerDown = false;
  private destroyed = false;

  private readonly handlePointerDown = (): void => {
    this.isPointerDown = true;
  };

  private readonly handlePointerUp = (): void => {
    this.isPointerDown = false;
  };

  constructor(viewer: Viewer, callbacks: AircraftRenderingCallbacks) {
    this.viewer = viewer;
    this.callbacks = callbacks;

    this.aircraftIcon = createAircraftIcon();
    this.unknownHeadingIcon = createUnknownHeadingIcon();

    this.selectionCollection = viewer.scene.primitives.add(
      new BillboardCollection({ scene: viewer.scene }),
    );
    this.collection = viewer.scene.primitives.add(
      new BillboardCollection({ scene: viewer.scene }),
    );
    this.modelCollection = viewer.scene.primitives.add(new PrimitiveCollection());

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

    // Drive aircraft interpolation & modelMatrix updates in `scene.preUpdate` so
    // Cesium's `primitives.update()` uploads the fresh GPU transforms on the SAME frame.
    // (`preRender` runs AFTER `Model.update()`, which leaves models lagging behind.)
    this.removePreUpdate = viewer.scene.preUpdate.addEventListener(this.handlePreUpdate);
    this.removeCameraChanged = viewer.camera.changed.addEventListener(() => {
      this.scheduleModelEvaluation();
    });

    const canvas = viewer.scene.canvas;
    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: true });

    this.pickHandler = new ScreenSpaceEventHandler(canvas);
    this.pickHandler.setInputAction((movement: { position: Cartesian2 }) => {
      const picked = viewer.scene.pick(movement.position);
      const id = this.extractPickedIcao24(picked);
      this.callbacks.onSelectAircraft(id);
    }, ScreenSpaceEventType.LEFT_CLICK);

    this.pickHandler.setInputAction((movement: { endPosition: Cartesian2 }) => {
      if (this.isPointerDown) return;
      const now = performance.now();
      if (now - this.lastHoverPickMs < HOVER_PICK_THROTTLE_MS) return;
      this.lastHoverPickMs = now;

      const picked = viewer.scene.pick(movement.endPosition);
      canvas.style.cursor = this.extractPickedIcao24(picked) ? 'pointer' : '';
    }, ScreenSpaceEventType.MOUSE_MOVE);
  }

  private extractPickedIcao24(picked: unknown): string | null {
    if (!picked || typeof picked !== 'object') return null;
    const id = (picked as { id?: unknown }).id;
    if (typeof id === 'string' && this.entries.has(id)) {
      return id;
    }
    return null;
  }

  public getAnimatingCount(): number {
    return this.animatingCount;
  }

  public getMonitorStats(): MovementMonitorStats {
    let totalSamples = 0;
    for (const entry of this.entries.values()) {
      totalSamples += entry.pose.samples.length;
    }
    const avgBufferSize = this.entries.size > 0 ? totalSamples / this.entries.size : 0;

    let selectedStatus: AircraftMovementStatus | null = null;
    let selectedBufferSize = 0;
    let selectedLastTwo: Array<{ lat: number; lon: number; alt: number; timestampMs: number }> = [];

    if (this.selectedIcao24) {
      const entry = this.entries.get(this.selectedIcao24);
      if (entry) {
        selectedStatus = entry.pose.movementStatus;
        selectedBufferSize = entry.pose.samples.length;
        selectedLastTwo = entry.pose.samples.slice(-2).map((s) => ({
          lat: s.lat,
          lon: s.lon,
          alt: s.alt,
          timestampMs: s.timestampMs,
        }));
      }
    }

    return {
      animatingCount: this.animatingCount,
      avgBufferSize,
      clockAdvancing: this.clockAdvancing,
      clockShouldAnimate: this.viewer.clock.shouldAnimate,
      selectedStatus,
      selectedBufferSize,
      selectedLastTwo,
    };
  }

  public setPollIntervalMs(pollIntervalMs: number): void {
    this.interpolator.setPollIntervalMs(pollIntervalMs);
  }

  public setModelsEnabled(enabled: boolean): void {
    if (this.modelsEnabled === enabled) return;
    this.modelsEnabled = enabled;
    if (!enabled) {
      for (const id of Array.from(this.activeModels.keys())) {
        this.removeModel(id);
      }
    } else {
      this.evaluateModelLod(true);
    }
    this.viewer.scene.requestRender();
  }

  public setCameraFollowMode(mode: CameraFollowMode): void {
    this.followMode = mode;
    if (mode === 'free') {
      this.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      this.viewer.scene.requestRender();
      return;
    }
    this.applyCameraFollow();
    this.viewer.scene.requestRender();
  }

  public applySnapshot(
    aircraftList: AircraftState[],
    pollIntervalMs?: number,
    previousPositions?: Record<string, FlightTrailPoint>,
  ): void {
    if (this.destroyed) return;
    if (pollIntervalMs) {
      this.interpolator.setPollIntervalMs(pollIntervalMs);
    }

    const seen = new Set<string>();
    const nowPerfMs = performance.now();
    const nowEpochMs = Date.now();

    for (const aircraft of aircraftList) {
      if (aircraft.latitude === null || aircraft.longitude === null) continue;
      const id = aircraft.icao24.toLowerCase();
      seen.add(id);
      const exists = this.entries.has(id);
      this.upsertAircraft(id, aircraft, nowPerfMs, nowEpochMs, exists, previousPositions?.[id]);
    }

    for (const [id, entry] of this.entries) {
      if (!seen.has(id)) {
        this.collection.remove(entry.billboard);
        this.entries.delete(id);
        this.removeModel(id);
      }
    }

    this.syncSelectionVisual();
    this.evaluateModelLod(true);
    this.viewer.scene.requestRender();
  }

  public applyUpdate(updated: AircraftState[], removedIcao24s: string[]): void {
    if (this.destroyed) return;

    const nowPerfMs = performance.now();
    const nowEpochMs = Date.now();

    for (const icao24 of removedIcao24s) {
      const id = icao24.toLowerCase();
      const entry = this.entries.get(id);
      if (entry) {
        this.collection.remove(entry.billboard);
        this.entries.delete(id);
      }
      this.removeModel(id);
    }

    for (const aircraft of updated) {
      if (aircraft.latitude === null || aircraft.longitude === null) continue;
      const id = aircraft.icao24.toLowerCase();
      this.upsertAircraft(id, aircraft, nowPerfMs, nowEpochMs, true);
    }

    this.syncSelectionVisual();
    this.evaluateModelLod(true);
    this.viewer.scene.requestRender();
  }

  public setMetadataMap(metadata: Record<string, AircraftMetadata>): void {
    if (this.destroyed) return;
    let changed = false;

    for (const [icao24, meta] of Object.entries(metadata)) {
      const id = icao24.toLowerCase();
      const prev = this.metadataByIcao24.get(id);
      if (!prev || prev.icaoTypeCode !== meta.icaoTypeCode) {
        changed = true;
      }
      this.metadataByIcao24.set(id, meta);
    }

    if (changed) {
      this.evaluateModelLod(true);
      this.viewer.scene.requestRender();
    }
  }

  public setSelectedIcao24(icao24: string | null): void {
    if (this.destroyed) return;
    const normalized = icao24 ? icao24.toLowerCase() : null;
    if (this.selectedIcao24 === normalized) return;

    if (this.selectedIcao24) {
      const prev = this.entries.get(this.selectedIcao24);
      if (prev) {
        this.applyBillboardStyle(prev, false);
      }
      const prevModel = this.activeModels.get(this.selectedIcao24);
      if (prevModel?.model) {
        this.applyModelHighlight(prevModel.model, prevModel.def, false);
      }
    }

    this.selectedIcao24 = normalized;
    if (!normalized && this.followMode !== 'free') {
      this.followMode = 'free';
      this.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
    }

    this.syncSelectionVisual();
    this.evaluateModelLod(true);
    this.viewer.scene.requestRender();
  }

  private applyBillboardStyle(entry: RenderEntry, isSelected: boolean): void {
    const hasHeading = entry.pose.hasHeading;
    entry.billboard.color = isSelected
      ? COLOR_SELECTED
      : entry.pose.movementStatus === 'stale'
        ? COLOR_STALE
        : entry.pose.onGround
          ? COLOR_GROUND
          : COLOR_AIRBORNE;
    entry.billboard.width = hasHeading ? (isSelected ? 30 : 22) : isSelected ? 17 : 10;
    entry.billboard.height = hasHeading ? (isSelected ? 30 : 22) : isSelected ? 17 : 10;
    entry.billboard.translucencyByDistance = isSelected ? FULL_OPACITY : TRANSLUCENCY_BY_DISTANCE;
  }

  private upsertAircraft(
    id: string,
    aircraft: AircraftState,
    nowPerfMs: number,
    nowEpochMs: number,
    interpolate: boolean,
    previousPoint?: FlightTrailPoint,
  ): void {
    const isSelected = id === this.selectedIcao24;
    const existing = this.entries.get(id);

    if (!existing) {
      const pose = this.interpolator.createPose(aircraft, nowPerfMs, nowEpochMs, previousPoint);
      const worldPosition = Cartesian3.fromDegrees(pose.curLon, pose.curLat, pose.curAlt);
      const billboard = this.collection.add({
        id,
        position: worldPosition,
        image: pose.hasHeading ? this.aircraftIcon : this.unknownHeadingIcon,
        color: isSelected
          ? COLOR_SELECTED
          : pose.movementStatus === 'stale'
            ? COLOR_STALE
            : pose.onGround
              ? COLOR_GROUND
              : COLOR_AIRBORNE,
        width: pose.hasHeading ? (isSelected ? 30 : 22) : isSelected ? 17 : 10,
        height: pose.hasHeading ? (isSelected ? 30 : 22) : isSelected ? 17 : 10,
        alignedAxis: pose.hasHeading ? Cartesian3.UNIT_Z : Cartesian3.ZERO,
        rotation: pose.hasHeading ? -CesiumMath.toRadians(pose.curHeading) : 0,
        scaleByDistance: SCALE_BY_DISTANCE,
        translucencyByDistance: isSelected ? FULL_OPACITY : TRANSLUCENCY_BY_DISTANCE,
        horizontalOrigin: HorizontalOrigin.CENTER,
        verticalOrigin: VerticalOrigin.CENTER,
        disableDepthTestDistance: 1_500_000,
      });

      this.entries.set(id, { icao24: id, billboard, pose, worldPosition });
      return;
    }

    const prevHasHeading = existing.pose.hasHeading;
    this.interpolator.updatePose(existing.pose, aircraft, nowPerfMs, nowEpochMs, interpolate);

    if (prevHasHeading !== existing.pose.hasHeading) {
      existing.billboard.image = existing.pose.hasHeading
        ? this.aircraftIcon
        : this.unknownHeadingIcon;
      existing.billboard.alignedAxis = existing.pose.hasHeading
        ? Cartesian3.UNIT_Z
        : Cartesian3.ZERO;
    }

    this.applyBillboardStyle(existing, isSelected);

    if (!existing.pose.animating) {
      Cartesian3.fromDegrees(
        existing.pose.curLon,
        existing.pose.curLat,
        existing.pose.curAlt,
        Ellipsoid.WGS84,
        existing.worldPosition,
      );
      existing.billboard.position = existing.worldPosition;
      existing.billboard.rotation = existing.pose.hasHeading
        ? -CesiumMath.toRadians(existing.pose.curHeading)
        : 0;
      this.syncModelTransform(existing);
    }
  }

  private scheduleModelEvaluation(): void {
    const now = performance.now();
    if (now - this.lastModelEvalMs < MODEL_EVAL_THROTTLE_MS) return;
    this.lastModelEvalMs = now;
    this.evaluateModelLod(false);
  }

  private evaluateModelLod(force: boolean): void {
    if (this.destroyed || !this.modelsEnabled) return;
    if (force) {
      this.lastModelEvalMs = performance.now();
    }

    const camCartographic = this.viewer.camera.positionCartographic;
    const camAlt = Number.isFinite(camCartographic?.height)
      ? camCartographic.height
      : Number.POSITIVE_INFINITY;
    const camPos = this.viewer.camera.positionWC;

    const desiredIds = new Set<string>();
    const metadataToRequest: string[] = [];

    // Always prioritize the selected aircraft for 3D GLB model rendering at ANY zoom.
    if (this.selectedIcao24 && this.entries.has(this.selectedIcao24)) {
      desiredIds.add(this.selectedIcao24);
      if (!this.metadataByIcao24.has(this.selectedIcao24)) {
        metadataToRequest.push(this.selectedIcao24);
      }
    }

    // Upgrade closest visible aircraft from regional overhead view downward (<= 2,500 km).
    if (camAlt <= CLOSE_VIEW_MAX_CAMERA_ALT_METERS) {
      const candidates: Array<{ id: string; distSq: number }> = [];
      const maxDistSq = Math.max(camAlt * 3.5, 400_000) ** 2;

      for (const entry of this.entries.values()) {
        if (desiredIds.has(entry.icao24)) continue;
        const distSq = Cartesian3.distanceSquared(camPos, entry.worldPosition);
        if (distSq <= maxDistSq) {
          candidates.push({ id: entry.icao24, distSq });
        }
      }

      candidates.sort((a, b) => a.distSq - b.distSq);
      const remainingSlots = MAX_ACTIVE_MODELS - desiredIds.size;
      for (let i = 0; i < Math.min(remainingSlots, candidates.length); i++) {
        const candidate = candidates[i]!;
        desiredIds.add(candidate.id);
        if (
          !this.metadataByIcao24.has(candidate.id) &&
          !this.requestedMetadata.has(candidate.id)
        ) {
          metadataToRequest.push(candidate.id);
          this.requestedMetadata.add(candidate.id);
        }
      }
    }

    if (metadataToRequest.length > 0) {
      this.callbacks.onRequestMetadataBatch?.(metadataToRequest);
    }

    for (const id of Array.from(this.activeModels.keys())) {
      if (!desiredIds.has(id)) {
        this.removeModel(id);
      }
    }

    for (const id of desiredIds) {
      const entry = this.entries.get(id);
      if (!entry) continue;

      const meta = this.metadataByIcao24.get(id);
      const def = resolveAircraftModel(meta?.icaoTypeCode);
      const existingModel = this.activeModels.get(id);

      if (existingModel && existingModel.modelKey === def.key) {
        if (existingModel.ready && existingModel.model) {
          entry.billboard.show = false;
          this.applyModelHighlight(existingModel.model, def, id === this.selectedIcao24);
          this.syncModelTransform(entry);
        }
        continue;
      }

      if (existingModel) {
        this.removeModel(id);
      }
      void this.loadModelForEntry(entry, def);
    }
  }

  private async loadModelForEntry(entry: RenderEntry, def: AircraftModelDefinition): Promise<void> {
    const modelEntry: ActiveModelEntry = {
      icao24: entry.icao24,
      modelKey: def.key,
      def,
      model: null,
      ready: false,
      loading: true,
      failed: false,
    };
    this.activeModels.set(entry.icao24, modelEntry);

    try {
      this.computeModelMatrix(entry, def, this.scratchMatrix);
      const model = await Model.fromGltfAsync({
        url: def.url,
        modelMatrix: this.scratchMatrix,
        upAxis: def.upAxis === 'Y' ? Axis.Y : Axis.Z,
        forwardAxis: def.forwardAxis === 'X' ? Axis.X : Axis.Z,
        scale: def.scale,
        minimumPixelSize: def.minimumPixelSize,
        maximumScale: def.maximumScale,
        id: entry.icao24,
        incrementallyLoadTextures: true,
        shadows: ShadowMode.DISABLED,
      });

      const currentActive = this.activeModels.get(entry.icao24);
      if (this.destroyed || currentActive !== modelEntry || !this.entries.has(entry.icao24)) {
        model.destroy();
        return;
      }

      modelEntry.model = model;
      modelEntry.loading = false;
      this.applyModelHighlight(model, def, entry.icao24 === this.selectedIcao24);

      // Keep billboard visible until GLB shaders finish compiling and readyEvent fires!
      // Prevents aircraft vanishing under requestRenderMode: true.
      model.readyEvent.addEventListener(() => {
        const active = this.activeModels.get(entry.icao24);
        if (this.destroyed || active !== modelEntry) return;
        modelEntry.ready = true;
        entry.billboard.show = false;
        this.syncModelTransform(entry);
        this.viewer.scene.requestRender();
      });

      model.errorEvent.addEventListener((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Model render error';
        console.error(`[Flight Trace] 3D model error for ${entry.icao24} (${def.url}):`, err);
        this.callbacks.onModelLoadError?.(entry.icao24, def.url, message);
        modelEntry.failed = true;
        entry.billboard.show = true;
        this.viewer.scene.requestRender();
      });

      this.modelCollection.add(model);
      this.viewer.scene.requestRender();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load GLB asset';
      console.error(`[Flight Trace] Failed to load 3D model ${def.url} for ${entry.icao24}:`, err);
      this.callbacks.onModelLoadError?.(entry.icao24, def.url, message);
      modelEntry.loading = false;
      modelEntry.failed = true;
      entry.billboard.show = true;
      this.viewer.scene.requestRender();
    }
  }

  private removeModel(icao24: string): void {
    const active = this.activeModels.get(icao24);
    if (!active) return;
    if (active.model) {
      this.modelCollection.remove(active.model);
    }
    this.activeModels.delete(icao24);
    const entry = this.entries.get(icao24);
    if (entry) {
      entry.billboard.show = true;
    }
  }

  private applyModelHighlight(
    model: Model,
    def: AircraftModelDefinition,
    isSelected: boolean,
  ): void {
    if (isSelected) {
      model.color = COLOR_MODEL_SELECTED_TINT;
      model.colorBlendMode = ColorBlendMode.MIX;
      model.colorBlendAmount = 0.25;
      model.silhouetteColor = COLOR_SELECTED;
      model.silhouetteSize = 1.6;
    } else if (def.isFallback) {
      model.color = COLOR_MODEL_FALLBACK_TINT;
      model.colorBlendMode = ColorBlendMode.MIX;
      model.colorBlendAmount = 0.12;
      model.silhouetteSize = 0;
    } else {
      model.color = Color.WHITE;
      model.colorBlendMode = ColorBlendMode.HIGHLIGHT;
      model.silhouetteSize = 0;
    }
  }

  private computeModelMatrix(
    entry: RenderEntry,
    def: AircraftModelDefinition,
    result: Matrix4,
  ): Matrix4 {
    const headingDeg = entry.pose.hasHeading ? entry.pose.curHeading : 0;
    this.scratchHpr.heading = CesiumMath.toRadians(headingDeg + def.headingOffsetDegrees);
    this.scratchHpr.pitch = CesiumMath.toRadians(entry.pose.pitchDegrees);
    this.scratchHpr.roll = 0;
    return Transforms.headingPitchRollToFixedFrame(
      entry.worldPosition,
      this.scratchHpr,
      Ellipsoid.WGS84,
      undefined,
      result,
    );
  }

  private syncModelTransform(entry: RenderEntry): void {
    const active = this.activeModels.get(entry.icao24);
    if (!active?.model) return;
    this.computeModelMatrix(entry, active.def, this.scratchMatrix);
    active.model.modelMatrix = Matrix4.clone(this.scratchMatrix, active.model.modelMatrix);
  }

  private applyCameraFollow(): void {
    if (this.followMode === 'free' || !this.selectedIcao24) return;
    const entry = this.entries.get(this.selectedIcao24);
    if (!entry) return;

    const headingRad = CesiumMath.toRadians(entry.pose.hasHeading ? entry.pose.curHeading : 0);

    if (this.followMode === 'orbit') {
      // Lock target reference frame without overwriting user's chosen heading/pitch/range!
      const transform = Transforms.eastNorthUpToFixedFrame(entry.worldPosition);
      this.viewer.camera.lookAtTransform(transform);
      return;
    }

    switch (this.followMode) {
      case 'top':
        this.scratchFollowHpr.heading = headingRad;
        this.scratchFollowHpr.pitch = CesiumMath.toRadians(-88);
        this.scratchFollowHpr.range = 1_600;
        break;
      case 'behind':
        this.scratchFollowHpr.heading = headingRad;
        this.scratchFollowHpr.pitch = CesiumMath.toRadians(-16);
        this.scratchFollowHpr.range = 420;
        break;
      case 'side':
        this.scratchFollowHpr.heading = headingRad + Math.PI / 2;
        this.scratchFollowHpr.pitch = CesiumMath.toRadians(-10);
        this.scratchFollowHpr.range = 420;
        break;
    }

    this.viewer.camera.lookAt(entry.worldPosition, this.scratchFollowHpr);
  }

  private readonly handlePreUpdate = (): void => {
    if (this.destroyed) return;
    const nowPerfMs = performance.now();
    const nowEpochMs = Date.now();
    let activeAnimations = 0;

    // Verify Cesium's internal clock is advancing frame-to-frame.
    const currentClock = this.viewer.clock.currentTime;
    if (this.lastClockTime) {
      this.clockAdvancing = !JulianDate.equals(currentClock, this.lastClockTime);
    }
    this.lastClockTime = JulianDate.clone(currentClock, this.lastClockTime ?? undefined);

    for (const entry of this.entries.values()) {
      if (!entry.pose.animating) continue;

      if (this.interpolator.step(entry.pose, nowPerfMs, nowEpochMs)) {
        activeAnimations += 1;
      }

      Cartesian3.fromDegrees(
        entry.pose.curLon,
        entry.pose.curLat,
        entry.pose.curAlt,
        Ellipsoid.WGS84,
        entry.worldPosition,
      );
      entry.billboard.position = entry.worldPosition;

      if (entry.pose.hasHeading) {
        entry.billboard.rotation = -CesiumMath.toRadians(entry.pose.curHeading);
      }

      this.syncModelTransform(entry);
    }

    this.animatingCount = activeAnimations;

    if (this.selectedIcao24) {
      const selected = this.entries.get(this.selectedIcao24);
      if (selected) {
        this.selectionRing.show = true;
        this.selectionRing.position = selected.worldPosition;
        if (this.followMode !== 'free') {
          this.applyCameraFollow();
        }
      } else {
        this.selectionRing.show = false;
      }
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

    this.applyBillboardStyle(selected, true);
    this.selectionRing.show = true;
    this.selectionRing.position = selected.worldPosition;
    const active = this.activeModels.get(this.selectedIcao24);
    if (active?.model) {
      this.applyModelHighlight(active.model, active.def, true);
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.removePreUpdate();
    this.removeCameraChanged();
    this.pickHandler.destroy();
    const canvas = this.viewer.scene.canvas;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    canvas.style.cursor = '';
    this.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
    this.viewer.scene.primitives.remove(this.collection);
    this.viewer.scene.primitives.remove(this.selectionCollection);
    this.viewer.scene.primitives.remove(this.modelCollection);
    this.activeModels.clear();
    this.entries.clear();
  }
}
