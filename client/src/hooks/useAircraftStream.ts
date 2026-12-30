import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AircraftSnapshotPayload,
  AircraftState,
  AircraftStatusPayload,
  AircraftUpdatePayload,
} from '@flight-trace/shared';
import { createAircraftSocket } from '@/services/aircraftSocket';

export type SocketConnectionState = 'connecting' | 'connected' | 'disconnected';

export interface AircraftStreamHandlers {
  onSnapshot?: (aircraft: AircraftState[]) => void;
  onUpdate?: (updated: AircraftState[], removedIcao24s: string[]) => void;
}

export interface UseAircraftStreamResult {
  connectionState: SocketConnectionState;
  feedStatus: AircraftStatusPayload | null;
  aircraftList: AircraftState[];
  aircraftCount: number;
  selectedIcao24: string | null;
  selectedAircraft: AircraftState | null;
  selectAircraft: (icao24: string | null) => void;
  getAircraftSnapshot: () => AircraftState[];
}

/**
 * Manages the Socket.IO connection to Flight Trace's backend aviation cache.
 * Handles snapshots on connect/reconnect, compact delta updates, status
 * transitions, and stable ICAO24 selection state.
 */
export function useAircraftStream(handlers: AircraftStreamHandlers = {}): UseAircraftStreamResult {
  const [connectionState, setConnectionState] = useState<SocketConnectionState>('connecting');
  const [feedStatus, setFeedStatus] = useState<AircraftStatusPayload | null>(null);
  const [aircraftList, setAircraftList] = useState<AircraftState[]>([]);
  const [selectedIcao24, setSelectedIcao24] = useState<string | null>(null);

  const mapRef = useRef<Map<string, AircraftState>>(new Map());
  const selectedRef = useRef<string | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const publishList = useCallback(() => {
    setAircraftList(Array.from(mapRef.current.values()));
    // Clear selection cleanly if the aircraft left the live feed.
    if (selectedRef.current && !mapRef.current.has(selectedRef.current)) {
      selectedRef.current = null;
      setSelectedIcao24(null);
    }
  }, []);

  const selectAircraft = useCallback((icao24: string | null) => {
    const normalized = icao24 ? icao24.toLowerCase() : null;
    selectedRef.current = normalized;
    setSelectedIcao24(normalized);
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
    };

    const handleSnapshot = (payload: AircraftSnapshotPayload) => {
      const nextMap = new Map<string, AircraftState>();
      for (const aircraft of payload.aircraft) {
        nextMap.set(aircraft.icao24.toLowerCase(), aircraft);
      }
      mapRef.current = nextMap;
      handlersRef.current.onSnapshot?.(Array.from(nextMap.values()));
      publishList();
    };

    const handleUpdate = (payload: AircraftUpdatePayload) => {
      const map = mapRef.current;
      for (const icao24 of payload.removedIcao24s) {
        map.delete(icao24.toLowerCase());
      }
      for (const aircraft of payload.updated) {
        map.set(aircraft.icao24.toLowerCase(), aircraft);
      }
      handlersRef.current.onUpdate?.(payload.updated, payload.removedIcao24s);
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
    aircraftList,
    aircraftCount: aircraftList.length,
    selectedIcao24,
    selectedAircraft,
    selectAircraft,
    getAircraftSnapshot,
  };
}
