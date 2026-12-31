import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { AircraftTrackingService } from './services/aviation/AircraftTrackingService.js';
import { AdsbDbMetadataProvider } from './services/metadata/AdsbDbMetadataProvider.js';
import { AircraftMetadataService } from './services/metadata/AircraftMetadataService.js';
import { HexDbMetadataProvider } from './services/metadata/HexDbMetadataProvider.js';
import { OpenSkyProvider } from './services/opensky/OpenSkyProvider.js';
import { AdsbDbRouteProvider } from './services/routes/AdsbDbRouteProvider.js';
import { FlightRouteService } from './services/routes/FlightRouteService.js';
import { attachSocketServer } from './sockets/index.js';
import { logger } from './utils/logger.js';

let ioRef: ReturnType<typeof attachSocketServer> | null = null;

const openskyProvider = new OpenSkyProvider({
  clientId: config.opensky.clientId,
  clientSecret: config.opensky.clientSecret,
  allowAnonymous: config.opensky.allowAnonymous,
  timeoutMs: config.opensky.timeoutMs,
});

const metadataService = new AircraftMetadataService([
  new HexDbMetadataProvider(8_000),
  new AdsbDbMetadataProvider(8_000),
]);

const routeService = new FlightRouteService([new AdsbDbRouteProvider(8_000)]);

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

const app = createApp(
  () => ioRef?.engine.clientsCount ?? 0,
  trackingService,
  metadataService,
  routeService,
);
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
    metadataProviders: ['HexDB', 'ADSBdb'],
    routeProviders: ['ADSBdb'],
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
