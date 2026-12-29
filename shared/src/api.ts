import type { DataFeedStatus } from './aircraft.js';

export interface ProviderReadiness {
  name: string;
  credentialsConfigured: boolean;
  active: boolean;
  status: DataFeedStatus;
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
