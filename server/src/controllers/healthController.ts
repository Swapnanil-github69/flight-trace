import type { Request, Response } from 'express';
import type { HealthResponse } from '@flight-trace/shared';
import { config } from '../config/env.js';

export function createHealthController(getConnectedClients: () => number) {
  return (_req: Request, res: Response<HealthResponse>): void => {
    const openskyConfigured = Boolean(config.opensky.clientId && config.opensky.clientSecret);

    const response: HealthResponse = {
      status: 'ok',
      service: 'flight-trace-server',
      version: '0.1.0',
      environment: config.nodeEnv,
      phase: 'Phase 1–2 (Foundation & 3D Globe)',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      connectedClients: getConnectedClients(),
      aviationProvider: {
        name: 'OpenSky Network',
        credentialsConfigured: openskyConfigured,
        active: false,
        status: 'not_configured',
        pollIntervalMs: config.opensky.pollIntervalMs,
        note: openskyConfigured
          ? 'Credentials detected on server. Live polling activates in Phase 3.'
          : 'No OpenSky OAuth2 credentials set. Live polling activates in Phase 3.',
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
