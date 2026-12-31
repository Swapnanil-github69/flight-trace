import type { AircraftState, AviationAuthMode, DataFeedStatus } from './aircraft.js';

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
