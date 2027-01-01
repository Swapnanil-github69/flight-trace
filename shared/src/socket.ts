import type {
  AircraftState,
  AviationAuthMode,
  DataFeedStatus,
  FlightTrailPoint,
} from './aircraft.js';

export interface AircraftStatusPayload {
  status: DataFeedStatus;
  provider: string;
  authMode: AviationAuthMode;
  aircraftCount: number;
  lastUpdatedMs: number | null;
  lastAttemptMs: number | null;
  isStale: boolean;
  rateLimitRemaining: number | null;
  retryAfterSeconds: number | null;
  pollIntervalMs: number;
  receivedCount: number;
  changedCoordinatesCount: number;
  staleAircraftCount: number;
  message: string;
}

export interface AircraftSnapshotPayload {
  timestampMs: number;
  provider: string;
  isStale: boolean;
  pollIntervalMs: number;
  aircraft: AircraftState[];
  /**
   * Real second-to-last observed position per ICAO24 (only for aircraft with >= 2
   * recorded observations). Lets new clients start interpolating immediately
   * between genuine observations without waiting a full poll cycle.
   */
  previousPositions?: Record<string, FlightTrailPoint>;
}

export interface AircraftUpdatePayload {
  timestampMs: number;
  provider: string;
  updated: AircraftState[];
  removedIcao24s: string[];
  totalCount: number;
  receivedCount: number;
  changedCoordinatesCount: number;
  staleAircraftCount: number;
}

export interface ServerToClientEvents {
  'aircraft:status': (payload: AircraftStatusPayload) => void;
  'aircraft:snapshot': (payload: AircraftSnapshotPayload) => void;
  'aircraft:update': (payload: AircraftUpdatePayload) => void;
}

export interface ClientToServerEvents {
  'aircraft:request-status': () => void;
  'aircraft:request-snapshot': () => void;
}
