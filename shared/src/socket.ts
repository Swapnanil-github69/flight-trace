import type { AircraftState, DataFeedStatus } from './aircraft.js';

export interface FeedStatusPayload {
  status: DataFeedStatus;
  provider: string;
  aircraftCount: number;
  lastUpdatedMs: number | null;
  message: string;
}

export interface ServerToClientEvents {
  'feed:status': (payload: FeedStatusPayload) => void;
  /** Emitted in Phase 3 once live OpenSky polling is active. */
  'aircraft:snapshot': (payload: { timestampMs: number; aircraft: AircraftState[] }) => void;
}

export interface ClientToServerEvents {
  'feed:request-status': () => void;
}
