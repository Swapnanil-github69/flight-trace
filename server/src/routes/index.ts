import { Router } from 'express';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';
import { createAircraftRouter } from './aircraftRoutes.js';
import { createHealthRouter } from './healthRoutes.js';

export function createApiRouter(
  getConnectedClients: () => number,
  trackingService: AircraftTrackingService,
): Router {
  const router = Router();
  router.use('/health', createHealthRouter(getConnectedClients, trackingService));
  router.use('/aircraft', createAircraftRouter(trackingService));
  return router;
}
