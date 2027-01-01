import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AircraftSnapshotPayload,
  AircraftState,
  AircraftStatusPayload,
  AircraftUpdatePayload,
  FlightTrailPoint,
} from '@flight-trace/shared';
import { createAircraftSocket } from '@/services/aircraftSocket';

export type SocketConnectionState = 'connecting' | 'connected' | 'disconnected';

export interface PipelineDiagnostics {
  lastFrontendUpdateMs: number | null;
  lastReceivedCount: number;
  lastChangedCoordinatesCount: number;
  staleAircraftCount: number;
  pollIntervalMs: number;
  updatesReceivedCount: number;
  lastUpdateUpdatedCount: number;
}

export interface AircraftStreamHandlers {
  onSnapshot?: (
    aircraft: AircraftState[],
    pollIntervalMs: number,
    previousPositions?: Record<string, FlightTrailPoint>,
  ) => void;
  onUpdate?: (updated: AircraftState[], removedIcao24s: string[]) => void;
}

export interface UseAircraftStreamResult {
  connectionState: SocketConnectionState;
  feedStatus: AircraftStatusPayload | null;
  diagnostics: PipelineDiagnostics;
  aircraftList: AircraftState[];
  aircraftCount: number;
  selectedIcao24: string | null;
  selectedAircraft: AircraftState | null;
  selectedPreviousAircraft: AircraftState | null;
  selectAircraft: (icao24: string | null) => void;
  getAircraftSnapshot: () => AircraftState[];
}

export function useAircraftStream(handlers: AircraftStreamHandlers = {}): UseAircraftStreamResult {
  const [connectionState, setConnectionState] = useState<SocketConnectionState>('connecting');
  const [feedStatus, setFeedStatus] = useState<AircraftStatusPayload | null>(null);
  const [diagnostics, setDiagnostics] = useState<PipelineDiagnostics>({
    lastFrontendUpdateMs: null,
    lastReceivedCount: 0,
    lastChangedCoordinatesCount: 0,
    staleAircraftCount: 0,
    pollIntervalMs: 90_000,
    updatesReceivedCount: 0,
    lastUpdateUpdatedCount: 0,
  });
  const [aircraftList, setAircraftList] = useState<AircraftState[]>([]);
  const [selectedIcao24, setSelectedIcao24] = useState<string | null>(null);
  const [selectedPreviousAircraft, setSelectedPreviousAircraft] = useState<AircraftState | null>(
    null,
  );

  const mapRef = useRef<Map<string, AircraftState>>(new Map());
  const selectedRef = useRef<string | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const publishList = useCallback(() => {
    setAircraftList(Array.from(mapRef.current.values()));
    if (selectedRef.current && !mapRef.current.has(selectedRef.current)) {
      selectedRef.current = null;
      setSelectedIcao24(null);
      setSelectedPreviousAircraft(null);
    }
  }, []);

  const selectAircraft = useCallback((icao24: string | null) => {
    const normalized = icao24 ? icao24.toLowerCase() : null;
    selectedRef.current = normalized;
    setSelectedIcao24(normalized);
    setSelectedPreviousAircraft(null);
  }, []);

  const getAircraftSnapshot = useCallback(() => {
    return Array.from(mapRef.current.values());
  }, []);

  useEffect(() => {
    const socket = createAircraftSocket();

    const handleConnect = () => {
      setConnectionState('connected');
      socket.emit('aircraft:request-status');
      socket.emit('aircraft:request-snapshot');
    };

    const handleDisconnect = () => {
      setConnectionState('disconnected');
    };

    const handleConnectError = () => {
      setConnectionState('disconnected');
    };

    const handleStatus = (payload: AircraftStatusPayload) => {
      setFeedStatus(payload);
      setDiagnostics((prev) => ({
        ...prev,
        lastReceivedCount: payload.receivedCount || prev.lastReceivedCount,
        lastChangedCoordinatesCount:
          payload.changedCoordinatesCount || prev.lastChangedCoordinatesCount,
        staleAircraftCount: payload.staleAircraftCount,
        pollIntervalMs: payload.pollIntervalMs,
      }));
    };

    const handleSnapshot = (payload: AircraftSnapshotPayload) => {
      const currentMap = mapRef.current;
      const nextMap = new Map<string, AircraftState>();
      for (const aircraft of payload.aircraft) {
        const id = aircraft.icao24.toLowerCase();
        const existing = currentMap.get(id);
        // Never allow an older cached snapshot on reconnect to overwrite fresher live state.
        if (existing && existing.lastContactMs > aircraft.lastContactMs) {
          nextMap.set(id, existing);
        } else {
          nextMap.set(id, aircraft);
        }
      }
      mapRef.current = nextMap;
      setDiagnostics((prev) => ({
        ...prev,
        lastFrontendUpdateMs: Date.now(),
        lastReceivedCount: payload.aircraft.length,
        pollIntervalMs: payload.pollIntervalMs ?? prev.pollIntervalMs,
      }));
      handlersRef.current.onSnapshot?.(
        Array.from(nextMap.values()),
        payload.pollIntervalMs ?? 90_000,
        payload.previousPositions,
      );
      publishList();
    };

    const handleUpdate = (payload: AircraftUpdatePayload) => {
      const map = mapRef.current;
      const activeId = selectedRef.current;
      const prevSelected = activeId ? (map.get(activeId) ?? null) : null;
      const acceptedUpdates: AircraftState[] = [];

      for (const icao24 of payload.removedIcao24s) {
        map.delete(icao24.toLowerCase());
      }
      for (const aircraft of payload.updated) {
        const id = aircraft.icao24.toLowerCase();
        const existing = map.get(id);
        // Reject out-of-order older observations so positions never move backward.
        if (existing && existing.lastContactMs > aircraft.lastContactMs) {
          continue;
        }
        map.set(id, aircraft);
        acceptedUpdates.push(aircraft);
      }

      if (activeId && prevSelected) {
        const nextSelected = acceptedUpdates.find((a) => a.icao24.toLowerCase() === activeId);
        if (nextSelected) {
          setSelectedPreviousAircraft(prevSelected);
        }
      }

      setDiagnostics((prev) => ({
        ...prev,
        lastFrontendUpdateMs: Date.now(),
        lastReceivedCount: payload.receivedCount,
        lastChangedCoordinatesCount: payload.changedCoordinatesCount,
        staleAircraftCount: payload.staleAircraftCount,
        updatesReceivedCount: prev.updatesReceivedCount + 1,
        lastUpdateUpdatedCount: acceptedUpdates.length,
      }));
      handlersRef.current.onUpdate?.(acceptedUpdates, payload.removedIcao24s);
      publishList();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('aircraft:status', handleStatus);
    socket.on('aircraft:snapshot', handleSnapshot);
    socket.on('aircraft:update', handleUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('aircraft:status', handleStatus);
      socket.off('aircraft:snapshot', handleSnapshot);
      socket.off('aircraft:update', handleUpdate);
      socket.disconnect();
    };
  }, [publishList]);

  const selectedAircraft = selectedIcao24
    ? (mapRef.current.get(selectedIcao24) ?? null)
    : null;

  return {
    connectionState,
    feedStatus,
    diagnostics,
    aircraftList,
    aircraftCount: aircraftList.length,
    selectedIcao24,
    selectedAircraft,
    selectedPreviousAircraft,
    selectAircraft,
    getAircraftSnapshot,
  };
}
