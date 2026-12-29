import {
  CameraEventType,
  Cartesian3,
  Cartographic,
  Color,
  EllipsoidTerrainProvider,
  Ion,
  Math as CesiumMath,
  Terrain,
  Viewer,
  type Event,
  type ImageryLayer,
} from 'cesium';
import type { CameraTelemetry, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import type { CameraPreset } from '@/types/globe';
import { DEFAULT_CAMERA_PRESET } from './cameraPresets';
import { createImageryProvider } from './imageryProviders';

export interface GlobeControllerCallbacks {
  onCameraChange?: (telemetry: CameraTelemetry) => void;
  onLayerChange?: (layerId: ImageryLayerId, fallbackUsed: boolean, warning: string | null) => void;
  onTerrainChange?: (mode: TerrainMode, warning: string | null) => void;
}

const TELEMETRY_THROTTLE_MS = 100;

/**
 * Imperative CesiumJS wrapper keeping all 3D globe, camera, imagery, and
 * terrain logic decoupled from React components.
 *
 * Phase 3–5 aircraft collections and camera-follow controllers will attach
 * directly to the underlying `Viewer` instance managed here.
 */
export class GlobeController {
  private readonly viewer: Viewer;
  private readonly callbacks: GlobeControllerCallbacks;
  private readonly removeCameraListener: Event.RemoveCallback;
  private readonly hasIonToken: boolean;
  private activeLayer: ImageryLayer | null = null;
  private currentLayerId: ImageryLayerId = 'satellite';
  private currentTerrainMode: TerrainMode = 'ellipsoid';
  private lastTelemetryEmitMs = 0;
  private destroyed = false;

  constructor(container: HTMLElement, callbacks: GlobeControllerCallbacks = {}) {
    this.callbacks = callbacks;

    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN?.trim();
    this.hasIonToken = Boolean(ionToken);
    if (ionToken) {
      Ion.defaultAccessToken = ionToken;
    }

    // Create viewer with Cesium's built-in HUD chrome disabled so Flight Trace
    // owns the dark aviation interface while preserving proper attribution.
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
      shouldAnimate: true,
      requestRenderMode: false,
      terrainProvider: new EllipsoidTerrainProvider(),
      msaaSamples: 4,
    });

    this.configureScene();
    this.configureCameraControls();
    this.flyToPreset(DEFAULT_CAMERA_PRESET, 0);

    this.removeCameraListener = this.viewer.camera.changed.addEventListener(() => {
      this.emitCameraTelemetry(false);
    });
    // Also listen to moveEnd so the final resting coordinates always emit.
    this.viewer.camera.moveEnd.addEventListener(this.handleMoveEnd);

    this.emitCameraTelemetry(true);

    // Load default satellite layer with automatic offline fallback if blocked.
    void this.setImageryLayer('satellite');

    // Automatically upgrade to Cesium World Terrain if an ion token is provided.
    if (this.hasIonToken) {
      void this.setTerrainMode('world');
    }
  }

  private configureScene(): void {
    const { scene } = this.viewer;

    scene.backgroundColor = Color.fromCssColorString('#06090f');
    scene.globe.baseColor = Color.fromCssColorString('#0b1628');
    scene.globe.enableLighting = false;
    scene.globe.depthTestAgainstTerrain = false;
    scene.globe.showGroundAtmosphere = true;
    scene.globe.maximumScreenSpaceError = 1.5;

    if (scene.skyAtmosphere) {
      scene.skyAtmosphere.show = true;
      scene.skyAtmosphere.brightnessShift = -0.15;
    }

    // Subtle crisp space backdrop without overpowering the Earth.
    scene.highDynamicRange = false;
    scene.fog.enabled = true;
    scene.fog.density = 0.00018;
  }

  private configureCameraControls(): void {
    const controller = this.viewer.scene.screenSpaceCameraController;
    controller.enableRotate = true;
    controller.enableZoom = true;
    controller.enableTilt = true;
    controller.enableLook = true;
    controller.enableTranslate = true;
    controller.minimumZoomDistance = 120;
    controller.maximumZoomDistance = 45_000_000;

    // Ensure intuitive Google Earth-style mouse interaction:
    // Left drag rotates/pans, wheel zooms, middle/right drag tilts.
    controller.tiltEventTypes = [
      CameraEventType.MIDDLE_DRAG,
      CameraEventType.PINCH,
      CameraEventType.RIGHT_DRAG,
    ];
    controller.zoomEventTypes = [CameraEventType.WHEEL, CameraEventType.PINCH];

    // Reduce camera.changed threshold slightly for smooth HUD telemetry updates.
    this.viewer.camera.percentageChanged = 0.02;
  }

  private readonly handleMoveEnd = (): void => {
    this.emitCameraTelemetry(true);
  };

  private emitCameraTelemetry(force: boolean): void {
    if (this.destroyed || !this.callbacks.onCameraChange) return;

    const now = performance.now();
    if (!force && now - this.lastTelemetryEmitMs < TELEMETRY_THROTTLE_MS) {
      return;
    }
    this.lastTelemetryEmitMs = now;

    const camera = this.viewer.camera;
    const cartographic = Cartographic.fromCartesian(camera.positionWC);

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

  public getImageryLayerId(): ImageryLayerId {
    return this.currentLayerId;
  }

  public getTerrainMode(): TerrainMode {
    return this.currentTerrainMode;
  }

  public async setImageryLayer(layerId: ImageryLayerId): Promise<void> {
    if (this.destroyed) return;

    try {
      const provider = await createImageryProvider(layerId);
      if (this.destroyed) return;

      // Listen for tile failures on remote imagery so users see honest feedback.
      const removeErrorListener = provider.errorEvent.addEventListener(() => {
        if (layerId !== 'offline' && !this.destroyed) {
          this.callbacks.onLayerChange?.(
            layerId,
            false,
            'Some map tiles failed to load. Check your connection or switch to Offline Atlas.',
          );
          removeErrorListener();
        }
      });

      this.swapImageryLayer(provider);
      this.currentLayerId = layerId;
      this.callbacks.onLayerChange?.(layerId, false, null);
    } catch {
      if (this.destroyed) return;

      if (layerId !== 'offline') {
        try {
          const fallbackProvider = await createImageryProvider('offline');
          if (this.destroyed) return;
          this.swapImageryLayer(fallbackProvider);
          this.currentLayerId = 'offline';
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

  private swapImageryLayer(provider: Awaited<ReturnType<typeof createImageryProvider>>): void {
    const layers = this.viewer.imageryLayers;
    if (this.activeLayer) {
      layers.remove(this.activeLayer, true);
    }
    this.activeLayer = layers.addImageryProvider(provider, 0);
  }

  public async setTerrainMode(mode: TerrainMode): Promise<void> {
    if (this.destroyed) return;

    if (mode === 'ellipsoid') {
      this.viewer.terrainProvider = new EllipsoidTerrainProvider();
      this.currentTerrainMode = 'ellipsoid';
      this.callbacks.onTerrainChange?.('ellipsoid', null);
      return;
    }

    if (!this.hasIonToken) {
      this.callbacks.onTerrainChange?.(
        'ellipsoid',
        'Add VITE_CESIUM_ION_TOKEN to client/.env to enable Cesium World Terrain.',
      );
      return;
    }

    try {
      const worldTerrain = Terrain.fromWorldTerrain({
        requestVertexNormals: true,
        requestWaterMask: true,
      });
      this.viewer.scene.setTerrain(worldTerrain);
      this.currentTerrainMode = 'world';
      this.callbacks.onTerrainChange?.('world', null);
    } catch {
      if (this.destroyed) return;
      this.viewer.terrainProvider = new EllipsoidTerrainProvider();
      this.currentTerrainMode = 'ellipsoid';
      this.callbacks.onTerrainChange?.(
        'ellipsoid',
        'Cesium World Terrain could not be loaded. Reverted to Ellipsoid.',
      );
    }
  }

  public flyToPreset(preset: CameraPreset, durationSeconds = 1.6): void {
    if (this.destroyed) return;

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
    });
  }

  public zoomIn(): void {
    if (this.destroyed) return;
    const height = this.viewer.camera.positionCartographic.height;
    const moveAmount = Math.max(250, height * 0.4);
    this.viewer.camera.zoomIn(moveAmount);
  }

  public zoomOut(): void {
    if (this.destroyed) return;
    const height = this.viewer.camera.positionCartographic.height;
    const moveAmount = Math.max(400, Math.min(height * 0.65, 18_000_000));
    this.viewer.camera.zoomOut(moveAmount);
  }

  public resetNorth(): void {
    if (this.destroyed) return;
    const camera = this.viewer.camera;
    const current = Cartographic.fromCartesian(camera.positionWC);

    camera.flyTo({
      destination: Cartesian3.fromRadians(current.longitude, current.latitude, current.height),
      orientation: {
        heading: 0,
        pitch: camera.pitch,
        roll: 0,
      },
      duration: 0.65,
    });
  }

  public toggleTilt(): void {
    if (this.destroyed) return;
    const camera = this.viewer.camera;
    const currentPitchDeg = CesiumMath.toDegrees(camera.pitch);
    const targetPitchDeg = currentPitchDeg < -70 ? -40 : -90;
    const current = Cartographic.fromCartesian(camera.positionWC);

    camera.flyTo({
      destination: Cartesian3.fromRadians(current.longitude, current.latitude, current.height),
      orientation: {
        heading: camera.heading,
        pitch: CesiumMath.toRadians(targetPitchDeg),
        roll: 0,
      },
      duration: 0.75,
    });
  }

  public resetView(): void {
    this.flyToPreset(DEFAULT_CAMERA_PRESET, 1.4);
  }

  public resize(): void {
    if (this.destroyed) return;
    this.viewer.resize();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.removeCameraListener();
    this.viewer.camera.moveEnd.removeEventListener(this.handleMoveEnd);
    this.viewer.destroy();
  }
}
