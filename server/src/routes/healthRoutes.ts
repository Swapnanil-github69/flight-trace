import { Router } from 'express';
import { createHealthController } from '../controllers/healthController.js';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';

export function createHealthRouter(
  getConnectedClients: () => number,
  trackingService: AircraftTrackingService,
): Router {
  const router = Router();
  router.get('/', createHealthController(getConnectedClients, trackingService));
  return router;
}
