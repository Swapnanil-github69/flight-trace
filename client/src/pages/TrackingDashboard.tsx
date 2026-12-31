import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AircraftState,
  CameraTelemetry,
  ImageryLayerId,
  TerrainMode,
} from '@flight-trace/shared';
import { AircraftLayer } from '@/aircraft/AircraftLayer';
import { AircraftInfoPanel } from '@/components/aircraft/AircraftInfoPanel';
import { GlobeViewer } from '@/components/globe/GlobeViewer';
import { NavigationControls } from '@/components/globe/NavigationControls';
import { TelemetryBar } from '@/components/globe/TelemetryBar';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import type { GlobeController } from '@/globe/GlobeController';
import { useAircraftStream } from '@/hooks/useAircraftStream';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import type { CameraPreset } from '@/types/globe';

function getInitialSidebarState(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 768;
}

export function TrackingDashboard() {
  const controllerRef = useRef<GlobeController | null>(null);
  const aircraftLayerRef = useRef<AircraftLayer | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [ionTokenConfigured, setIonTokenConfigured] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(getInitialSidebarState);
  const [camera, setCamera] = useState<CameraTelemetry | null>(null);
  const [activeLayer, setActiveLayer] = useState<ImageryLayerId>('satellite');
  const [terrainMode, setTerrainMode] = useState<TerrainMode>('ellipsoid');
  const [isTilting, setIsTilting] = useState(false);
  const [layerWarning, setLayerWarning] = useState<string | null>(null);
  const [terrainWarning, setTerrainWarning] = useState<string | null>(null);
  const [pendingTiles, setPendingTiles] = useState(0);

  const health = useBackendHealth();

  const handleStreamSnapshot = useCallback((aircraft: AircraftState[]) => {
    aircraftLayerRef.current?.applySnapshot(aircraft);
  }, []);

  const handleStreamUpdate = useCallback((updated: AircraftState[], removedIcao24s: string[]) => {
    aircraftLayerRef.current?.applyUpdate(updated, removedIcao24s);
  }, []);

  const {
    connectionState,
    feedStatus,
    aircraftList,
    aircraftCount,
    selectedIcao24,
    selectedAircraft,
    selectAircraft,
    getAircraftSnapshot,
  } = useAircraftStream({
    onSnapshot: handleStreamSnapshot,
    onUpdate: handleStreamUpdate,
  });

  // Keep Cesium highlight ring synchronized with React selection state.
  const selectedIcao24Ref = useRef<string | null>(selectedIcao24);
  selectedIcao24Ref.current = selectedIcao24;

  useEffect(() => {
    aircraftLayerRef.current?.setSelectedIcao24(selectedIcao24);
  }, [selectedIcao24]);

  const handleControllerReady = useCallback(
    (controller: GlobeController | null) => {
      // Tear down previous aircraft layer before re-attaching (React StrictMode safe).
      aircraftLayerRef.current?.destroy();
      aircraftLayerRef.current = null;

      controllerRef.current = controller;
      setGlobeReady(Boolean(controller));
      setIonTokenConfigured(controller?.isIonTokenConfigured() ?? false);

      if (controller) {
        const layer = new AircraftLayer(controller.getViewer(), (icao24) => {
          selectAircraft(icao24);
        });
        aircraftLayerRef.current = layer;
        const current = getAircraftSnapshot();
        if (current.length > 0) {
          layer.applySnapshot(current);
        }
        layer.setSelectedIcao24(selectedIcao24Ref.current);
      }
    },
    [getAircraftSnapshot, selectAircraft],
  );

  const handleLayerChange = useCallback(
    (layerId: ImageryLayerId, _fallbackUsed: boolean, warning: string | null) => {
      setActiveLayer(layerId);
      setLayerWarning(warning);
    },
    [],
  );

  const handleTerrainChange = useCallback((mode: TerrainMode, warning: string | null) => {
    setTerrainMode(mode);
    setTerrainWarning(warning);
  }, []);

  const handleTiltingChange = useCallback((tilting: boolean) => {
    setIsTilting(tilting);
  }, []);

  const handleSelectLayer = useCallback((layerId: ImageryLayerId) => {
    setLayerWarning(null);
    void controllerRef.current?.setImageryLayer(layerId);
  }, []);

  const handleSelectTerrain = useCallback((mode: TerrainMode) => {
    setTerrainWarning(null);
    void controllerRef.current?.setTerrainMode(mode);
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    controllerRef.current?.flyToPreset(preset);
  }, []);

  const handleSelectAircraftFromSearch = useCallback(
    (aircraft: AircraftState) => {
      selectAircraft(aircraft.icao24);
      if (aircraft.latitude !== null && aircraft.longitude !== null) {
        controllerRef.current?.flyToCoordinates(aircraft.latitude, aircraft.longitude, 500_000);
      }
    },
    [selectAircraft],
  );

  const handleCenterOnAircraft = useCallback((aircraft: AircraftState) => {
    if (aircraft.latitude !== null && aircraft.longitude !== null) {
      controllerRef.current?.flyToCoordinates(aircraft.latitude, aircraft.longitude, 320_000);
    }
  }, []);

  const handleCloseMobileSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((open) => !open);
  }, []);

  const handleZoomIn = useCallback(() => controllerRef.current?.zoomIn(), []);
  const handleZoomOut = useCallback(() => controllerRef.current?.zoomOut(), []);
  const handleToggleTilt = useCallback(() => controllerRef.current?.toggleTilt(), []);
  const handleCloseAircraft = useCallback(() => selectAircraft(null), [selectAircraft]);

  // Keyboard shortcuts for quick navigation (M, +, -, T, N, R, Esc).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const controller = controllerRef.current;
      if (!controller) return;

      switch (event.key.toLowerCase()) {
        case '+':
        case '=':
          controller.zoomIn();
          break;
        case '-':
          controller.zoomOut();
          break;
        case 't':
          controller.toggleTilt();
          break;
        case 'n':
          controller.resetNorth();
          break;
        case 'r':
          controller.resetView();
          break;
        case 'escape':
          selectAircraft(null);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectAircraft]);

  return (
    <div
      data-sidebar-open={sidebarOpen ? 'true' : 'false'}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#04070e]"
    >
      {/* Full-viewport single CesiumJS Scene (2D Map & 3D Globe) */}
      <div className="absolute inset-0">
        <GlobeViewer
          onControllerReady={handleControllerReady}
          onCameraChange={setCamera}
          onLayerChange={handleLayerChange}
          onTerrainChange={handleTerrainChange}
          onTiltingChange={handleTiltingChange}
          onTileLoadProgress={setPendingTiles}
        />
      </div>

      {/* Overlay UI Shell */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col">
        <TopBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={handleToggleSidebar}
          health={health}
          connectionState={connectionState}
          feedStatus={feedStatus}
          aircraftCount={aircraftCount}
        />

        <div className="relative flex min-h-0 flex-1">
          <Sidebar
            open={sidebarOpen}
            activeLayer={activeLayer}
            terrainMode={terrainMode}
            ionTokenConfigured={ionTokenConfigured}
            layerWarning={layerWarning}
            terrainWarning={terrainWarning}
            connectionState={connectionState}
            feedStatus={feedStatus}
            aircraftList={aircraftList}
            selectedIcao24={selectedIcao24}
            onCloseMobile={handleCloseMobileSidebar}
            onSelectLayer={handleSelectLayer}
            onSelectTerrain={handleSelectTerrain}
            onSelectPreset={handleSelectPreset}
            onSelectAircraft={handleSelectAircraftFromSearch}
          />

          <div className="relative flex-1">
            {selectedAircraft && (
              <AircraftInfoPanel
                aircraft={selectedAircraft}
                isStale={Boolean(feedStatus?.isStale)}
                onCenter={handleCenterOnAircraft}
                onClose={handleCloseAircraft}
              />
            )}

            <div className="pointer-events-auto absolute right-3 bottom-3 sm:right-4 sm:bottom-4">
              <NavigationControls
                isTilting={isTilting}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onToggleTilt={handleToggleTilt}
                pitchDegrees={camera?.pitchDegrees ?? -90}
                disabled={!globeReady}
              />
            </div>
          </div>
        </div>

        <TelemetryBar
          camera={camera}
          activeLayer={activeLayer}
          terrainMode={terrainMode}
          pendingTiles={pendingTiles}
        />
      </div>
    </div>
  );
}
