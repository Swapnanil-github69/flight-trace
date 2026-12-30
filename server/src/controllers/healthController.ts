import type { Request, Response } from 'express';
import type { HealthResponse } from '@flight-trace/shared';
import { config } from '../config/env.js';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';

export function createHealthController(
  getConnectedClients: () => number,
  trackingService: AircraftTrackingService,
) {
  return (_req: Request, res: Response<HealthResponse>): void => {
    const feedStatus = trackingService.getStatus();

    const response: HealthResponse = {
      status: feedStatus.status === 'offline' ? 'degraded' : 'ok',
      service: 'flight-trace-server',
      version: '0.1.0',
      environment: config.nodeEnv,
      phase: 'Phase 3 (Real-Time Aircraft Tracking)',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      connectedClients: getConnectedClients(),
      aviationProvider: {
        name: feedStatus.provider,
        credentialsConfigured: trackingService.isCredentialsConfigured(),
        authMode: feedStatus.authMode,
        active: trackingService.isPollingActive(),
        status: feedStatus.status,
        aircraftCount: feedStatus.aircraftCount,
        lastUpdatedMs: feedStatus.lastUpdatedMs,
        isStale: feedStatus.isStale,
        rateLimitRemaining: feedStatus.rateLimitRemaining,
        pollIntervalMs: feedStatus.pollIntervalMs,
        note: feedStatus.message,
      },
      database: {
        configured: Boolean(config.databaseUrl),
        active: false,
        note: 'PostgreSQL / PostGIS persistence is scheduled for Phase 6.',
      },
    };

    res.status(200).json(response);
  };
}
