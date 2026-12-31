import { Router } from 'express';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';
import type { AircraftMetadataService } from '../services/metadata/AircraftMetadataService.js';
import type { FlightRouteService } from '../services/routes/FlightRouteService.js';
import { createAircraftRouter } from './aircraftRoutes.js';
import { createHealthRouter } from './healthRoutes.js';

export function createApiRouter(
  getConnectedClients: () => number,
  trackingService: AircraftTrackingService,
  metadataService: AircraftMetadataService,
  routeService: FlightRouteService,
): Router {
  const router = Router();
  router.use('/health', createHealthRouter(getConnectedClients, trackingService));
  router.use('/aircraft', createAircraftRouter(trackingService, metadataService, routeService));
  return router;
}
