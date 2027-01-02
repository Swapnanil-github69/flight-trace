import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AircraftState,
  CameraFollowMode,
  CameraTelemetry,
  FlightRouteInfo,
  FlightTrailPoint,
  ImageryLayerId,
  TerrainMode,
} from '@flight-trace/shared';
import {
  AircraftRenderingService,
  type MovementMonitorStats,
} from '@/aircraft/AircraftRenderingService';
import { FlightRouteService } from '@/aircraft/FlightRouteService';
import { FlightTrailService } from '@/aircraft/FlightTrailService';
import { AircraftInfoPanel } from '@/components/aircraft/AircraftInfoPanel';
import { MovementDebugPanel } from '@/components/aircraft/MovementDebugPanel';
import { GlobeViewer } from '@/components/globe/GlobeViewer';
import { NavigationControls } from '@/components/globe/NavigationControls';
import { TelemetryBar } from '@/components/globe/TelemetryBar';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import type { GlobeController } from '@/globe/GlobeController';
import { useAircraftMetadata } from '@/hooks/useAircraftMetadata';
import { useAircraftStream } from '@/hooks/useAircraftStream';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { useWatchlist } from '@/hooks/useWatchlist';
import { fetchAircraftTrail, fetchFlightRoute } from '@/services/flightDataApi';
import type { CameraPreset } from '@/types/globe';

function getInitialSidebarState(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 768;
}

interface TrackingDashboardProps {
  onGoHome?: () => void;
}

export function TrackingDashboard({ onGoHome }: TrackingDashboardProps = {}) {
  const controllerRef = useRef<GlobeController | null>(null);
  const rendererRef = useRef<AircraftRenderingService | null>(null);
  const trailServiceRef = useRef<FlightTrailService | null>(null);
  const routeServiceRef = useRef<FlightRouteService | null>(null);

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

  const [modelsEnabled, setModelsEnabled] = useState(true);
  const [showTrail, setShowTrail] = useState(true);
  const [showRoute, setShowRoute] = useState(true);
  const [followMode, setFollowMode] = useState<CameraFollowMode>('free');
  const [selectedRoute, setSelectedRoute] = useState<FlightRouteInfo | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  const health = useBackendHealth();
  const { favorites, toggleFavorite, removeFavorite, clearWatchlist, isFavorite } = useWatchlist();

  const selectedIcao24Ref = useRef<string | null>(null);
  const selectedRouteRef = useRef<FlightRouteInfo | null>(null);
  selectedRouteRef.current = selectedRoute;

  const handleStreamSnapshot = useCallback(
    (
      aircraft: AircraftState[],
      pollIntervalMs: number,
      previousPositions?: Record<string, FlightTrailPoint>,
    ) => {
      rendererRef.current?.applySnapshot(aircraft, pollIntervalMs, previousPositions);
    },
    [],
  );

  const handleStreamUpdate = useCallback((updated: AircraftState[], removedIcao24s: string[]) => {
    rendererRef.current?.applyUpdate(updated, removedIcao24s);

    const activeId = selectedIcao24Ref.current;
    if (!activeId) return;
    const match = updated.find((ac) => ac.icao24.toLowerCase() === activeId);
    if (match && match.latitude !== null && match.longitude !== null) {
      const altMeters = match.onGround
        ? 20
        : Math.max(20, match.geometricAltitudeMeters ?? match.barometricAltitudeMeters ?? 0);
      trailServiceRef.current?.appendPoint(activeId, {
        lat: match.latitude,
        lon: match.longitude,
        altMeters,
        timestampMs: match.positionUpdatedMs ?? match.lastContactMs,
      });
      if (selectedRouteRef.current) {
        routeServiceRef.current?.update(
          selectedRouteRef.current,
          match.latitude,
          match.longitude,
          altMeters,
        );
      }
    }
  }, []);

  const {
    connectionState,
    feedStatus,
    diagnostics,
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

  selectedIcao24Ref.current = selectedIcao24;

  const { metadataMap, selectedMetadata, isLoadingSelected, requestBatch } =
    useAircraftMetadata(selectedIcao24);

  const metadataMapRef = useRef(metadataMap);
  metadataMapRef.current = metadataMap;

  const selectedAircraftRef = useRef(selectedAircraft);
  selectedAircraftRef.current = selectedAircraft;

  const pollIntervalRef = useRef(diagnostics.pollIntervalMs);
  pollIntervalRef.current = diagnostics.pollIntervalMs;

  useEffect(() => {
    rendererRef.current?.setPollIntervalMs(diagnostics.pollIntervalMs);
  }, [diagnostics.pollIntervalMs]);

  // Sync enriched metadata into 3D renderer.
  useEffect(() => {
    rendererRef.current?.setMetadataMap(metadataMap);
  }, [metadataMap]);

  // Sync selection, follow reset, trail hydration, and verified route lookup.
  useEffect(() => {
    rendererRef.current?.setSelectedIcao24(selectedIcao24);
    if (!selectedIcao24) {
      setFollowMode('free');
      rendererRef.current?.setCameraFollowMode('free');
      setSelectedRoute(null);
      setIsLoadingRoute(false);
      trailServiceRef.current?.clear();
      routeServiceRef.current?.clear();
      return;
    }

    const controller = new AbortController();
    const ac = selectedAircraftRef.current;

    fetchAircraftTrail(selectedIcao24, controller.signal)
      .then((points) => {
        if (controller.signal.aborted) return;
        const currentPoint =
          ac && ac.latitude !== null && ac.longitude !== null
            ? {
                lat: ac.latitude,
                lon: ac.longitude,
                altMeters: ac.onGround
                  ? 20
                  : Math.max(20, ac.geometricAltitudeMeters ?? ac.barometricAltitudeMeters ?? 0),
                timestampMs: ac.positionUpdatedMs ?? ac.lastContactMs,
              }
            : undefined;
        trailServiceRef.current?.setTrail(selectedIcao24, points, currentPoint);
      })
      .catch(() => {
        // Keep trail empty gracefully on error.
      });

    const callsign = ac?.callsign?.trim();
    if (callsign) {
      setIsLoadingRoute(true);
      setSelectedRoute(null);
      routeServiceRef.current?.clear();
      fetchFlightRoute(callsign, controller.signal)
        .then((route) => {
          if (controller.signal.aborted) return;
          setSelectedRoute(route);
          const alt =
            ac && !ac.onGround
              ? Math.max(20, ac.geometricAltitudeMeters ?? ac.barometricAltitudeMeters ?? 0)
              : 20;
          routeServiceRef.current?.update(
            route,
            ac?.latitude ?? null,
            ac?.longitude ?? null,
            alt,
          );
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSelectedRoute(null);
            routeServiceRef.current?.clear();
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingRoute(false);
          }
        });
    } else {
      setSelectedRoute(null);
      setIsLoadingRoute(false);
      routeServiceRef.current?.clear();
    }

    return () => {
      controller.abort();
    };
  }, [selectedIcao24]);

  useEffect(() => {
    rendererRef.current?.setModelsEnabled(modelsEnabled);
  }, [modelsEnabled]);

  useEffect(() => {
    trailServiceRef.current?.setVisible(showTrail);
  }, [showTrail]);

  useEffect(() => {
    routeServiceRef.current?.setVisible(showRoute);
  }, [showRoute]);

  useEffect(() => {
    rendererRef.current?.setCameraFollowMode(followMode);
  }, [followMode]);

  const handleControllerReady = useCallback(
    (controller: GlobeController | null) => {
      rendererRef.current?.destroy();
      rendererRef.current = null;
      trailServiceRef.current?.destroy();
      trailServiceRef.current = null;
      routeServiceRef.current?.destroy();
      routeServiceRef.current = null;

      controllerRef.current = controller;
      setGlobeReady(Boolean(controller));
      setIonTokenConfigured(controller?.isIonTokenConfigured() ?? false);

      if (controller) {
        const viewer = controller.getViewer();
        trailServiceRef.current = new FlightTrailService(viewer);
        trailServiceRef.current.setVisible(true);
        routeServiceRef.current = new FlightRouteService(viewer);
        routeServiceRef.current.setVisible(true);

        const renderer = new AircraftRenderingService(viewer, {
          onSelectAircraft: (icao24) => {
            selectAircraft(icao24);
          },
          onRequestMetadataBatch: (icao24s) => {
            requestBatch(icao24s);
          },
        });
        rendererRef.current = renderer;
        renderer.setMetadataMap(metadataMapRef.current);
        const current = getAircraftSnapshot();
        if (current.length > 0) {
          renderer.applySnapshot(current, pollIntervalRef.current);
        }
        renderer.setSelectedIcao24(selectedIcao24Ref.current);
      }
    },
    [getAircraftSnapshot, requestBatch, selectAircraft],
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
    setFollowMode('free');
    controllerRef.current?.flyToPreset(preset);
  }, []);

  const handleSelectAircraftFromSearch = useCallback(
    (aircraft: AircraftState) => {
      selectAircraft(aircraft.icao24);
      if (aircraft.latitude !== null && aircraft.longitude !== null) {
        const alt = aircraft.onGround
          ? 20
          : Math.max(20, aircraft.geometricAltitudeMeters ?? aircraft.barometricAltitudeMeters ?? 10_000);
        controllerRef.current?.flyToCoordinates(aircraft.latitude, aircraft.longitude, 280_000, alt);
      }
    },
    [selectAircraft],
  );

  const handleCenterOnAircraft = useCallback((aircraft: AircraftState) => {
    if (aircraft.latitude !== null && aircraft.longitude !== null) {
      const aircraftAlt = aircraft.onGround
        ? 20
        : Math.max(
            20,
            aircraft.geometricAltitudeMeters ?? aircraft.barometricAltitudeMeters ?? 10_000,
          );
      controllerRef.current?.flyToCoordinates(aircraft.latitude, aircraft.longitude, 1_400, aircraftAlt);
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
  const handleToggleModels = useCallback(() => setModelsEnabled((v) => !v), []);
  const handleToggleTrail = useCallback(() => setShowTrail((v) => !v), []);
  const handleToggleRoute = useCallback(() => setShowRoute((v) => !v), []);
  const handleGetMonitorStats = useCallback(
    (): MovementMonitorStats =>
      rendererRef.current?.getMonitorStats() ?? {
        animatingCount: 0,
        avgBufferSize: 0,
        clockAdvancing: false,
        clockShouldAnimate: true,
        selectedStatus: null,
        selectedBufferSize: 0,
        selectedLastTwo: [],
      },
    [],
  );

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
          setFollowMode('free');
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

      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col">
        <TopBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={handleToggleSidebar}
          health={health}
          connectionState={connectionState}
          feedStatus={feedStatus}
          aircraftCount={aircraftCount}
          onGoHome={onGoHome}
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
            diagnostics={diagnostics}
            aircraftList={aircraftList}
            selectedIcao24={selectedIcao24}
            favorites={favorites}
            onRemoveFavorite={removeFavorite}
            onClearWatchlist={clearWatchlist}
            onCloseMobile={handleCloseMobileSidebar}
            onSelectLayer={handleSelectLayer}
            onSelectTerrain={handleSelectTerrain}
            onSelectPreset={handleSelectPreset}
            onSelectAircraft={handleSelectAircraftFromSearch}
          />

          <div className="relative flex-1">
            <div className="absolute top-3 left-3 z-10">
              <MovementDebugPanel
                connectionState={connectionState}
                feedStatus={feedStatus}
                diagnostics={diagnostics}
                aircraftCount={aircraftCount}
                selectedAircraft={selectedAircraft}
                getMonitorStats={handleGetMonitorStats}
              />
            </div>

            {selectedAircraft && (
              <AircraftInfoPanel
                aircraft={selectedAircraft}
                metadata={selectedMetadata}
                route={selectedRoute}
                isLoadingMetadata={isLoadingSelected}
                isLoadingRoute={isLoadingRoute}
                isStale={Boolean(feedStatus?.isStale)}
                modelsEnabled={modelsEnabled}
                showTrail={showTrail}
                showRoute={showRoute}
                followMode={followMode}
                isFavorite={isFavorite(selectedAircraft.icao24)}
                onToggleFavorite={() => toggleFavorite(selectedAircraft.icao24)}
                onToggleModels={handleToggleModels}
                onToggleTrail={handleToggleTrail}
                onToggleRoute={handleToggleRoute}
                onChangeFollowMode={setFollowMode}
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
