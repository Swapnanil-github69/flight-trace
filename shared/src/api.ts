import type { AircraftState, AviationAuthMode, DataFeedStatus } from './aircraft.js';

export interface ProviderReadiness {
  name: string;
  credentialsConfigured: boolean;
  authMode: AviationAuthMode;
  active: boolean;
  status: DataFeedStatus;
  aircraftCount: number;
  lastUpdatedMs: number | null;
  isStale: boolean;
  rateLimitRemaining: number | null;
  pollIntervalMs: number;
  note: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  phase: string;
  timestamp: string;
  uptimeSeconds: number;
  connectedClients: number;
  aviationProvider: ProviderReadiness;
  database: {
    configured: boolean;
    active: boolean;
    note: string;
  };
}

export interface AircraftListResponse {
  provider: string;
  timestampMs: number | null;
  isStale: boolean;
  count: number;
  aircraft: AircraftState[];
}
