import { useCallback, useRef, useState } from 'react';
import type { CameraTelemetry, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { GlobeViewer } from '@/components/globe/GlobeViewer';
import { NavigationControls } from '@/components/globe/NavigationControls';
import { TelemetryBar } from '@/components/globe/TelemetryBar';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import type { GlobeController } from '@/globe/GlobeController';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import type { CameraPreset } from '@/types/globe';

export function TrackingDashboard() {
  const controllerRef = useRef<GlobeController | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [ionTokenConfigured, setIonTokenConfigured] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [camera, setCamera] = useState<CameraTelemetry | null>(null);
  const [activeLayer, setActiveLayer] = useState<ImageryLayerId>('satellite');
  const [terrainMode, setTerrainMode] = useState<TerrainMode>('ellipsoid');
  const [layerWarning, setLayerWarning] = useState<string | null>(null);
  const [terrainWarning, setTerrainWarning] = useState<string | null>(null);

  const health = useBackendHealth();

  const handleControllerReady = useCallback((controller: GlobeController | null) => {
    controllerRef.current = controller;
    setGlobeReady(Boolean(controller));
    setIonTokenConfigured(controller?.isIonTokenConfigured() ?? false);
  }, []);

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

  return (
    <div
      data-sidebar-open={sidebarOpen ? 'true' : 'false'}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#06090f]"
    >
      {/* Full-viewport 3D CesiumJS Globe */}
      <div className="absolute inset-0">
        <GlobeViewer
          onControllerReady={handleControllerReady}
          onCameraChange={setCamera}
          onLayerChange={handleLayerChange}
          onTerrainChange={handleTerrainChange}
        />
      </div>

      {/* Overlay UI Shell */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col">
        <TopBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          health={health}
        />

        <div className="relative flex min-h-0 flex-1">
          <Sidebar
            open={sidebarOpen}
            activeLayer={activeLayer}
            terrainMode={terrainMode}
            ionTokenConfigured={ionTokenConfigured}
            layerWarning={layerWarning}
            terrainWarning={terrainWarning}
            health={health}
            onSelectLayer={handleSelectLayer}
            onSelectTerrain={handleSelectTerrain}
            onSelectPreset={handleSelectPreset}
          />

          <div className="relative flex-1">
            <div className="pointer-events-auto absolute right-4 bottom-4">
              <NavigationControls
                onZoomIn={() => controllerRef.current?.zoomIn()}
                onZoomOut={() => controllerRef.current?.zoomOut()}
                onToggleTilt={() => controllerRef.current?.toggleTilt()}
                onResetNorth={() => controllerRef.current?.resetNorth()}
                onResetView={() => controllerRef.current?.resetView()}
                pitchDegrees={camera?.pitchDegrees ?? -90}
                headingDegrees={camera?.headingDegrees ?? 0}
                disabled={!globeReady}
              />
            </div>
          </div>
        </div>

        <TelemetryBar camera={camera} activeLayer={activeLayer} terrainMode={terrainMode} />
      </div>
    </div>
  );
}
