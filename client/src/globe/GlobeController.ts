import {
  BoundingSphere,
  CameraEventType,
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  EasingFunction,
  Ellipsoid,
  EllipsoidTerrainProvider,
  HeadingPitchRange,
  Ion,
  KeyboardEventModifier,
  Math as CesiumMath,
  Matrix4,
  SceneMode,
  Terrain,
  Viewer,
  type Event,
  type ImageryLayer,
  type ImageryProvider,
} from 'cesium';
import type { CameraTelemetry, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import type { CameraPreset } from '@/types/globe';
import { DEFAULT_CAMERA_PRESET } from './cameraPresets';
import { createImageryProvider } from './imageryProviders';

export interface GlobeControllerCallbacks {
  onCameraChange?: (telemetry: CameraTelemetry) => void;
  onLayerChange?: (layerId: ImageryLayerId, fallbackUsed: boolean, warning: string | null) => void;
  onTerrainChange?: (mode: TerrainMode, warning: string | null) => void;
  onTiltingChange?: (isTilting: boolean) => void;
  onTileLoadProgress?: (remaining: number) => void;
  onRenderError?: (message: string) => void;
}

interface TerrainFocusAnchor {
  targetCartesian: Cartesian3;
  cartographic: Cartographic;
  rangeMeters: number;
}

const TELEMETRY_THROTTLE_MS = 100;
// Use -89.5° instead of exact -90° to avoid Cesium's flyToBoundingSphere gimbal singularity.
const TILT_TOP_DOWN_DEG = -89.5;
const TILT_OBLIQUE_DEG = -35;
const MIN_VIEW_RANGE_METERS = 250;
const MAX_VIEW_RANGE_METERS = 42_000_000;
const TILT_MIN_PITCH_RAD = CesiumMath.toRadians(-12);

function describeIonError(error: unknown, resourceLabel: string): string {
  const statusCode =
    typeof error === 'object' && error !== null && 'statusCode' in error
      ? (error as { statusCode?: unknown }).statusCode
      : undefined;

  if (statusCode === 401 || statusCode === 403) {
    return `Cesium ion rejected VITE_CESIUM_ION_TOKEN (HTTP ${statusCode}) when loading ${resourceLabel}. Check that the token is valid, unexpired, and has assets:read scope.`;
  }
  return `Could not load ${resourceLabel} from Cesium ion. Check your network connection or VITE_CESIUM_ION_TOKEN.`;
}

/**
 * Imperative CesiumJS wrapper keeping all 3D globe, terrain-aware tilt, camera,
 * imagery caching, and terrain logic decoupled from React components.
 *
 * Stays continuously in `SceneMode.SCENE3D` (like Google Earth) so switching
 * between Overhead (2D) and Oblique Relief (3D) pivots smoothly around the real
 * terrain surface under the center of the screen without jarring morph stalls.
 */
export class GlobeController {
  private readonly viewer: Viewer;
  private readonly callbacks: GlobeControllerCallbacks;
  private readonly removeCameraListener: Event.RemoveCallback;
  private readonly removeTileProgressListener: Event.RemoveCallback;
  private readonly removeRenderErrorListener: Event.RemoveCallback;
  private removeTerrainErrorListener: Event.RemoveCallback | null = null;
  private removeTerrainReadyListener: Event.RemoveCallback | null = null;
  private removeImageryErrorListener: Event.RemoveCallback | null = null;

  private readonly hasIonToken: boolean;
  /** Cached imagery layers keyed by ID so switching avoids re-initializing providers. */
  private readonly cachedImageryLayers = new Map<ImageryLayerId, ImageryLayer>();
  private readonly cachedProviders = new Map<ImageryLayerId, ImageryProvider>();
  private currentLayerId: ImageryLayerId = 'satellite';
  private currentTerrainMode: TerrainMode = 'ellipsoid';
  private lastObliquePitchDeg = TILT_OBLIQUE_DEG;
  private previousTopDownRange: number | null = null;
  private isTiltedState = false;
  private lastTelemetryEmitMs = 0;
  private destroyed = false;

  // Reusable scratch objects to avoid GC churn during telemetry/tilt updates.
  private readonly scratchCenter2D = new Cartesian2();
  private readonly scratchCartographic = new Cartographic();
  private readonly scratchSphere = new BoundingSphere();

  constructor(container: HTMLElement, callbacks: GlobeControllerCallbacks = {}) {
    this.callbacks = callbacks;

    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN?.trim();
    this.hasIonToken = Boolean(ionToken);
    if (ionToken) {
      Ion.defaultAccessToken = ionToken;
    }

    // Create a single 3D Viewer with on-demand rendering to keep idle GPU/CPU near zero
    // while still animating camera flights and live aircraft interpolation smoothly.
    this.viewer = new Viewer(container, {
      animation: false,
      baseLayerPicker: false,
      baseLayer: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      navigationInstructionsInitiallyVisible: false,
      sceneMode: SceneMode.SCENE3D,
      shouldAnimate: true,
      requestRenderMode: true,
      maximumRenderTimeChange: Number.POSITIVE_INFINITY,
      terrainProvider: new EllipsoidTerrainProvider(),
      msaaSamples: 4,
    });

    // Cap pixel ratio at 2x to balance crisp visuals with GPU efficiency.
    this.viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);

    this.configureScene();
    this.configureCameraControls();
    this.flyToPreset(DEFAULT_CAMERA_PRESET, 0);

    this.removeCameraListener = this.viewer.camera.changed.addEventListener(() => {
      this.emitCameraTelemetry(false);
    });
    this.viewer.camera.moveEnd.addEventListener(this.handleMoveEnd);

    this.removeTileProgressListener = this.viewer.scene.globe.tileLoadProgressEvent.addEventListener(
      (remaining: number) => {
        if (!this.destroyed) {
          this.callbacks.onTileLoadProgress?.(remaining);
        }
      },
    );

    this.removeRenderErrorListener = this.viewer.scene.renderError.addEventListener(
      (_scene, error: unknown) => {
        if (this.destroyed) return;
        const message =
          error instanceof Error ? error.message : 'A WebGL rendering error occurred.';
        this.callbacks.onRenderError?.(message);
      },
    );

    this.emitCameraTelemetry(true);

    // Load Cesium World Imagery when a Cesium ion token is configured; otherwise fall back to Esri Satellite.
    const initialLayer: ImageryLayerId = this.hasIonToken ? 'ion-world' : 'satellite';
    this.currentLayerId = initialLayer;
    void this.setImageryLayer(initialLayer);

    // Automatically upgrade to Cesium World Terrain if an ion token is provided.
    if (this.hasIonToken) {
      void this.setTerrainMode('world');
    }
  }

  private configureScene(): void {
    const { scene } = this.viewer;

    // Deep navy-black space backdrop with subtle electric-blue atmospheric glow.
    scene.backgroundColor = Color.fromCssColorString('#04070e');
    scene.globe.baseColor = Color.fromCssColorString('#071124');
    scene.globe.enableLighting = false;
    scene.globe.depthTestAgainstTerrain = false;
    scene.globe.showGroundAtmosphere = true;
    // Crisper mountain & valley geometry when zoomed in and tilted.
    scene.globe.maximumScreenSpaceError = 1.25;
    scene.globe.tileCacheSize = 400;
    scene.globe.preloadAncestors = true;
    scene.globe.preloadSiblings = false;

    if (scene.skyAtmosphere) {
      scene.skyAtmosphere.show = true;
      scene.skyAtmosphere.hueShift = 0.02;
      scene.skyAtmosphere.saturationShift = 0.12;
      scene.skyAtmosphere.brightnessShift = -0.1;
    }

    if (scene.skyBox) {
      scene.skyBox.show = true;
    }

    scene.highDynamicRange = false;
    scene.fog.enabled = true;
    scene.fog.density = 0.00018;
    scene.fog.minimumBrightness = 0.05;

    // Emit smooth camera telemetry updates during movement without spamming.
    this.viewer.camera.percentageChanged = 0.02;
  }

  private configureCameraControls(): void {
    const controller = this.viewer.scene.screenSpaceCameraController;
    controller.enableRotate = true;
    controller.enableTilt = true;
    controller.enableLook = true;
    controller.enableTranslate = true;
    controller.enableZoom = true;
    controller.enableCollisionDetection = true;
    controller.minimumZoomDistance = 120;
    controller.maximumZoomDistance = MAX_VIEW_RANGE_METERS;

    // Smooth Google Earth-style momentum for panning, spinning, zooming & tilting.
    controller.inertiaSpin = 0.9;
    controller.inertiaTranslate = 0.9;
    controller.inertiaZoom = 0.85;
    controller.maximumMovementRatio = 0.15;

    // Support multiple ergonomic ways to tilt (great for both mice and laptop trackpads):
    // - Middle drag
    // - Right drag
    // - Shift + Left drag (matches Google Earth)
    // - Ctrl + Left drag
    // - Two-finger pinch/rotate
    controller.tiltEventTypes = [
      CameraEventType.MIDDLE_DRAG,
      CameraEventType.RIGHT_DRAG,
      CameraEventType.PINCH,
      { eventType: CameraEventType.LEFT_DRAG, modifier: KeyboardEventModifier.SHIFT },
      { eventType: CameraEventType.LEFT_DRAG, modifier: KeyboardEventModifier.CTRL },
    ];
    controller.zoomEventTypes = [CameraEventType.WHEEL, CameraEventType.PINCH];
  }

  private readonly handleMoveEnd = (): void => {
    this.emitCameraTelemetry(true);
  };

  /**
   * Picks the actual terrain surface point under the viewport center (falling back
   * to the WGS84 ellipsoid when zoomed high or over oceans). Pivoting tilt around
   * this exact mountain/ground point prevents the view from sliding away or diving
   * underground when inspecting terrain relief.
   */
  private pickTerrainFocusAnchor(): TerrainFocusAnchor {
    const { camera, scene } = this.viewer;
    const width = scene.canvas.clientWidth || scene.canvas.width;
    const height = scene.canvas.clientHeight || scene.canvas.height;

    this.scratchCenter2D.x = width / 2;
    this.scratchCenter2D.y = height / 2;

    const ray = camera.getPickRay(this.scratchCenter2D);
    let targetCartesian = ray ? scene.globe.pick(ray, scene) : undefined;
    if (!targetCartesian) {
      targetCartesian = camera.pickEllipsoid(this.scratchCenter2D, Ellipsoid.WGS84);
    }

    if (targetCartesian) {
      const cartographic = Cartographic.fromCartesian(
        targetCartesian,
        Ellipsoid.WGS84,
        this.scratchCartographic,
      );
      const distance = Math.min(
        MAX_VIEW_RANGE_METERS,
        Math.max(MIN_VIEW_RANGE_METERS, Cartesian3.distance(camera.positionWC, targetCartesian)),
      );
      return {
        targetCartesian,
        cartographic: Cartographic.clone(cartographic),
        rangeMeters: distance,
      };
    }

    // Fallback when looking past the horizon (extreme oblique tilt).
    const camPos = camera.positionCartographic;
    const lat = Number.isFinite(camPos?.latitude) ? camPos.latitude : 0;
    const lon = Number.isFinite(camPos?.longitude) ? camPos.longitude : 0;
    const heightMeters = Number.isFinite(camPos?.height)
      ? Math.max(MIN_VIEW_RANGE_METERS, camPos.height)
      : 5_000_000;
    const fallbackTarget = Cartesian3.fromRadians(lon, lat, 0);
    return {
      targetCartesian: fallbackTarget,
      cartographic: new Cartographic(lon, lat, 0),
      rangeMeters: Math.min(MAX_VIEW_RANGE_METERS, heightMeters),
    };
  }

  /**
   * Smoothly pivots the camera to a target pitch angle around the exact terrain
   * surface at the center of the viewport.
   */
  public tiltTo(targetPitchDeg: number, durationSeconds = 0.65): void {
    if (this.destroyed) return;
    const { camera } = this.viewer;
    const clampedPitchRad = Math.max(
      CesiumMath.toRadians(-89.5),
      Math.min(TILT_MIN_PITCH_RAD, CesiumMath.toRadians(targetPitchDeg)),
    );

    camera.cancelFlight();

    const anchor = this.pickTerrainFocusAnchor();
    const safeHeading = Number.isFinite(camera.heading) ? camera.heading : 0;
    const returningTopDown = targetPitchDeg <= -75;
    const targetRange =
      returningTopDown && this.previousTopDownRange !== null
        ? this.previousTopDownRange
        : anchor.rangeMeters;

    this.scratchSphere.center = anchor.targetCartesian;
    this.scratchSphere.radius = 0;

    this.callbacks.onTiltingChange?.(true);

    camera.flyToBoundingSphere(this.scratchSphere, {
      offset: new HeadingPitchRange(safeHeading, clampedPitchRad, targetRange),
      duration: durationSeconds,
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
      complete: () => {
        if (this.destroyed) return;
        camera.lookAtTransform(Matrix4.IDENTITY);
        this.isTiltedState = !returningTopDown;
        if (returningTopDown) {
          this.previousTopDownRange = null;
        }
        this.viewer.scene.requestRender();
        this.emitCameraTelemetry(true);
        this.callbacks.onTiltingChange?.(false);
      },
      cancel: () => {
        if (this.destroyed) return;
        camera.lookAtTransform(Matrix4.IDENTITY);
        this.callbacks.onTiltingChange?.(false);
      },
    });
    this.viewer.scene.requestRender();
  }

  private emitCameraTelemetry(force: boolean): void {
    if (this.destroyed || !this.callbacks.onCameraChange) return;
    if (this.viewer.scene.mode === SceneMode.MORPHING) return;

    const now = performance.now();
    if (!force && now - this.lastTelemetryEmitMs < TELEMETRY_THROTTLE_MS) {
      return;
    }

    const camera = this.viewer.camera;
    const cartographic = camera.positionCartographic;
    // Guard against undefined/NaN values during frame transitions so DeveloperError can never stop rendering.
    if (
      !cartographic ||
      !Number.isFinite(cartographic.latitude) ||
      !Number.isFinite(cartographic.longitude) ||
      !Number.isFinite(cartographic.height) ||
      !Number.isFinite(camera.heading) ||
      !Number.isFinite(camera.pitch)
    ) {
      return;
    }

    this.lastTelemetryEmitMs = now;

    this.callbacks.onCameraChange({
      latitude: CesiumMath.toDegrees(cartographic.latitude),
      longitude: CesiumMath.toDegrees(cartographic.longitude),
      altitudeMeters: Math.max(0, cartographic.height),
      headingDegrees: (CesiumMath.toDegrees(camera.heading) + 360) % 360,
      pitchDegrees: CesiumMath.toDegrees(camera.pitch),
    });
  }

  public isIonTokenConfigured(): boolean {
    return this.hasIonToken;
  }

  public getViewer(): Viewer {
    return this.viewer;
  }

  public getImageryLayerId(): ImageryLayerId {
    return this.currentLayerId;
  }

  public getTerrainMode(): TerrainMode {
    return this.currentTerrainMode;
  }

  /**
   * Predictably toggles between overhead (-89.5°) and 3D terrain relief (-35°),
   * pivoting cleanly around the ground/mountain point at screen center and
   * restoring the previous zoom range when toggling back.
   */
  public toggleTilt(): void {
    if (this.destroyed) return;
    const pitch = this.viewer.camera.pitch;
    const currentPitchDeg = Number.isFinite(pitch) ? CesiumMath.toDegrees(pitch) : -89.5;
    const currentlyOverhead = !this.isTiltedState && currentPitchDeg < -60;

    if (currentlyOverhead) {
      const anchor = this.pickTerrainFocusAnchor();
      this.previousTopDownRange = anchor.rangeMeters;
      this.isTiltedState = true;
      this.tiltTo(this.lastObliquePitchDeg, 0.65);
    } else {
      this.isTiltedState = false;
      this.tiltTo(TILT_TOP_DOWN_DEG, 0.65);
    }
  }

  public async setImageryLayer(layerId: ImageryLayerId): Promise<void> {
    if (this.destroyed) return;

    if (layerId === 'ion-world' && !this.hasIonToken) {
      this.callbacks.onLayerChange?.(
        this.currentLayerId,
        false,
        'VITE_CESIUM_ION_TOKEN is missing in .env. Add a Cesium ion token to enable Cesium World Imagery.',
      );
      return;
    }

    // Reuse already-initialized imagery layer immediately without extra network/API requests.
    const cachedLayer = this.cachedImageryLayers.get(layerId);
    if (cachedLayer) {
      this.showOnlyLayer(layerId);
      this.currentLayerId = layerId;
      this.viewer.scene.requestRender();
      this.callbacks.onLayerChange?.(layerId, false, null);
      return;
    }

    this.clearImageryErrorListener();

    try {
      const provider =
        this.cachedProviders.get(layerId) ?? (await createImageryProvider(layerId));
      if (this.destroyed) return;

      this.cachedProviders.set(layerId, provider);

      this.removeImageryErrorListener = provider.errorEvent.addEventListener((err: unknown) => {
        if (layerId !== 'offline' && !this.destroyed) {
          const message =
            layerId === 'ion-world'
              ? describeIonError(err, 'Cesium World Imagery tiles')
              : 'Some map tiles failed to load. Check your connection or switch to Offline Atlas.';
          this.callbacks.onLayerChange?.(layerId, false, message);
          this.clearImageryErrorListener();
        }
      });

      this.registerAndShowLayer(layerId, provider);
      this.currentLayerId = layerId;
      this.viewer.scene.requestRender();
      this.callbacks.onLayerChange?.(layerId, false, null);
    } catch (error) {
      if (this.destroyed) return;

      if (layerId === 'ion-world') {
        const ionErrorMessage = describeIonError(error, 'Cesium World Imagery');
        try {
          const existingEsri = this.cachedImageryLayers.get('satellite');
          if (existingEsri) {
            this.showOnlyLayer('satellite');
          } else {
            const esriProvider = await createImageryProvider('satellite');
            if (this.destroyed) return;
            this.cachedProviders.set('satellite', esriProvider);
            this.registerAndShowLayer('satellite', esriProvider);
          }
          this.currentLayerId = 'satellite';
          this.viewer.scene.requestRender();
          this.callbacks.onLayerChange?.(
            'satellite',
            true,
            `${ionErrorMessage} Falling back to Esri Satellite imagery.`,
          );
          return;
        } catch {
          // Fall through to offline fallback below.
        }
      }

      if (layerId !== 'offline') {
        try {
          const existingOffline = this.cachedImageryLayers.get('offline');
          if (existingOffline) {
            this.showOnlyLayer('offline');
          } else {
            const fallbackProvider = await createImageryProvider('offline');
            if (this.destroyed) return;
            this.cachedProviders.set('offline', fallbackProvider);
            this.registerAndShowLayer('offline', fallbackProvider);
          }
          this.currentLayerId = 'offline';
          this.viewer.scene.requestRender();
          this.callbacks.onLayerChange?.(
            'offline',
            true,
            `Could not reach ${layerId} imagery provider. Showing bundled Offline Atlas.`,
          );
          return;
        } catch {
          // Handled by final callback below.
        }
      }

      this.callbacks.onLayerChange?.(
        this.currentLayerId,
        false,
        'Unable to initialize imagery provider.',
      );
    }
  }

  private registerAndShowLayer(layerId: ImageryLayerId, provider: ImageryProvider): void {
    const layer = this.viewer.imageryLayers.addImageryProvider(provider, 0);
    this.cachedImageryLayers.set(layerId, layer);
    this.showOnlyLayer(layerId);
  }

  private showOnlyLayer(activeId: ImageryLayerId): void {
    for (const [id, layer] of this.cachedImageryLayers) {
      layer.show = id === activeId;
    }
  }

  private clearImageryErrorListener(): void {
    this.removeImageryErrorListener?.();
    this.removeImageryErrorListener = null;
  }

  private clearTerrainListeners(): void {
    this.removeTerrainErrorListener?.();
    this.removeTerrainErrorListener = null;
    this.removeTerrainReadyListener?.();
    this.removeTerrainReadyListener = null;
  }

  public async setTerrainMode(mode: TerrainMode): Promise<void> {
    if (this.destroyed) return;

    this.clearTerrainListeners();

    if (mode === 'ellipsoid') {
      this.viewer.terrainProvider = new EllipsoidTerrainProvider();
      this.currentTerrainMode = 'ellipsoid';
      this.viewer.scene.requestRender();
      this.callbacks.onTerrainChange?.('ellipsoid', null);
      return;
    }

    if (!this.hasIonToken) {
      this.callbacks.onTerrainChange?.(
        'ellipsoid',
        'Add VITE_CESIUM_ION_TOKEN to the root .env file to enable Cesium World Terrain.',
      );
      return;
    }

    try {
      const worldTerrain = Terrain.fromWorldTerrain({
        requestVertexNormals: true,
        requestWaterMask: true,
      });

      this.removeTerrainReadyListener = worldTerrain.readyEvent.addEventListener(() => {
        if (this.destroyed) return;
        this.currentTerrainMode = 'world';
        this.viewer.scene.requestRender();
        this.callbacks.onTerrainChange?.('world', null);
        this.clearTerrainListeners();
      });

      this.removeTerrainErrorListener = worldTerrain.errorEvent.addEventListener((error: unknown) => {
        if (this.destroyed) return;
        this.clearTerrainListeners();
        this.viewer.terrainProvider = new EllipsoidTerrainProvider();
        this.currentTerrainMode = 'ellipsoid';
        this.viewer.scene.requestRender();
        this.callbacks.onTerrainChange?.(
          'ellipsoid',
          `${describeIonError(error, 'Cesium World Terrain')} Using Ellipsoid.`,
        );
      });

      this.viewer.scene.setTerrain(worldTerrain);
      this.currentTerrainMode = 'world';
      this.viewer.scene.requestRender();
      this.callbacks.onTerrainChange?.('world', null);
    } catch (error) {
      if (this.destroyed) return;
      this.clearTerrainListeners();
      this.viewer.terrainProvider = new EllipsoidTerrainProvider();
      this.currentTerrainMode = 'ellipsoid';
      this.viewer.scene.requestRender();
      this.callbacks.onTerrainChange?.(
        'ellipsoid',
        `${describeIonError(error, 'Cesium World Terrain')} Reverted to Ellipsoid.`,
      );
    }
  }

  public flyToPreset(preset: CameraPreset, durationSeconds = 1.4): void {
    if (this.destroyed) return;

    this.viewer.camera.cancelFlight();

    this.viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        preset.longitude,
        preset.latitude,
        preset.altitudeMeters,
      ),
      orientation: {
        heading: CesiumMath.toRadians(preset.headingDegrees),
        pitch: CesiumMath.toRadians(preset.pitchDegrees),
        roll: 0,
      },
      duration: durationSeconds,
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
      complete: () => {
        if (this.destroyed) return;
        this.emitCameraTelemetry(true);
      },
    });
  }

  public zoomIn(): void {
    if (this.destroyed) return;
    const height = this.viewer.camera.positionCartographic.height;
    const moveAmount = Math.max(250, height * 0.4);
    this.viewer.camera.zoomIn(moveAmount);
    this.viewer.scene.requestRender();
  }

  public zoomOut(): void {
    if (this.destroyed) return;
    const height = this.viewer.camera.positionCartographic.height;
    const moveAmount = Math.max(400, Math.min(height * 0.65, 18_000_000));
    this.viewer.camera.zoomOut(moveAmount);
    this.viewer.scene.requestRender();
  }

  public resetNorth(): void {
    if (this.destroyed) return;
    const { camera } = this.viewer;
    const anchor = this.pickTerrainFocusAnchor();
    const safePitch = Number.isFinite(camera.pitch)
      ? Math.min(TILT_MIN_PITCH_RAD, camera.pitch)
      : CesiumMath.toRadians(-90);

    camera.cancelFlight();
    this.scratchSphere.center = anchor.targetCartesian;
    this.scratchSphere.radius = 0;

    camera.flyToBoundingSphere(this.scratchSphere, {
      offset: new HeadingPitchRange(0, safePitch, anchor.rangeMeters),
      duration: 0.6,
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
      complete: () => {
        if (this.destroyed) return;
        camera.lookAtTransform(Matrix4.IDENTITY);
        this.viewer.scene.requestRender();
      },
      cancel: () => {
        if (this.destroyed) return;
        camera.lookAtTransform(Matrix4.IDENTITY);
      },
    });
  }

  public resetView(): void {
    this.flyToPreset(DEFAULT_CAMERA_PRESET, 1.3);
  }

  /**
   * One-shot smooth focus toward a geographic coordinate (used by aircraft
   * search/info panel "Zoom to 3D Aircraft" action).
   */
  public flyToCoordinates(
    latitude: number,
    longitude: number,
    rangeMeters = 320_000,
    targetAltitudeMeters = 0,
    durationSeconds = 1.1,
  ): void {
    if (this.destroyed) return;
    this.viewer.camera.cancelFlight();

    const target = Cartesian3.fromDegrees(longitude, latitude, Math.max(0, targetAltitudeMeters));
    this.scratchSphere.center = target;
    this.scratchSphere.radius = 0;

    this.viewer.camera.flyToBoundingSphere(this.scratchSphere, {
      offset: new HeadingPitchRange(
        Number.isFinite(this.viewer.camera.heading) ? this.viewer.camera.heading : 0,
        CesiumMath.toRadians(targetAltitudeMeters > 0 ? -28 : -55),
        Math.max(400, rangeMeters),
      ),
      duration: durationSeconds,
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
      complete: () => {
        if (this.destroyed) return;
        this.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
        this.emitCameraTelemetry(true);
      },
      cancel: () => {
        if (this.destroyed) return;
        this.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      },
    });
  }

  public resize(): void {
    if (this.destroyed) return;
    this.viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
    this.viewer.resize();
    this.viewer.scene.requestRender();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearImageryErrorListener();
    this.clearTerrainListeners();
    this.removeCameraListener();
    this.removeTileProgressListener();
    this.removeRenderErrorListener();
    this.viewer.camera.moveEnd.removeEventListener(this.handleMoveEnd);
    this.cachedImageryLayers.clear();
    this.cachedProviders.clear();
    this.viewer.destroy();
  }
}
