import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { AircraftTrackingService } from './services/aviation/AircraftTrackingService.js';
import { OpenSkyProvider } from './services/opensky/OpenSkyProvider.js';
import { attachSocketServer } from './sockets/index.js';
import { logger } from './utils/logger.js';

let ioRef: ReturnType<typeof attachSocketServer> | null = null;

const openskyProvider = new OpenSkyProvider({
  clientId: config.opensky.clientId,
  clientSecret: config.opensky.clientSecret,
  allowAnonymous: config.opensky.allowAnonymous,
  timeoutMs: config.opensky.timeoutMs,
});

const trackingService = new AircraftTrackingService(openskyProvider, {
  pollIntervalMs: config.opensky.pollIntervalMs,
  staleAfterMs: config.opensky.staleAfterMs,
  bounds: config.opensky.bounds,
  onUpdate: (payload) => {
    ioRef?.emit('aircraft:update', payload);
  },
  onStatus: (payload) => {
    ioRef?.emit('aircraft:status', payload);
  },
});

const app = createApp(() => ioRef?.engine.clientsCount ?? 0, trackingService);
const httpServer = http.createServer(app);
const io = attachSocketServer(httpServer, trackingService);
ioRef = io;

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  logger.error('HTTP server failed to start', { code: error.code, message: error.message });
  process.exit(1);
});

httpServer.listen(config.port, () => {
  logger.info('Flight Trace server started', {
    port: config.port,
    environment: config.nodeEnv,
    clientOrigin: config.clientOrigin,
    aviationProvider: openskyProvider.name,
    authMode: openskyProvider.getAuthMode(),
    pollIntervalMs: config.opensky.pollIntervalMs,
    bboxConfigured: Boolean(config.opensky.bounds),
  });

  trackingService.start();
});

function shutdown(signal: string): void {
  logger.info(`Received ${signal}; shutting down gracefully`);
  trackingService.stop();
  io.close(() => {
    httpServer.close(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
