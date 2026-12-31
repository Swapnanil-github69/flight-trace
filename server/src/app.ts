import cors from 'cors';
import express, { type Express } from 'express';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createApiRouter } from './routes/index.js';
import type { AircraftTrackingService } from './services/aviation/AircraftTrackingService.js';
import type { AircraftMetadataService } from './services/metadata/AircraftMetadataService.js';
import type { FlightRouteService } from './services/routes/FlightRouteService.js';

export function createApp(
  getConnectedClients: () => number,
  trackingService: AircraftTrackingService,
  metadataService: AircraftMetadataService,
  routeService: FlightRouteService,
): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: config.clientOrigin,
      methods: ['GET', 'POST', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    createApiRouter(getConnectedClients, trackingService, metadataService, routeService),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
