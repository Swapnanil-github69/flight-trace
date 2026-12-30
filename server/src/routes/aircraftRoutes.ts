import { Router } from 'express';
import { createAircraftController } from '../controllers/aircraftController.js';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';

export function createAircraftRouter(trackingService: AircraftTrackingService): Router {
  const router = Router();
  const controller = createAircraftController(trackingService);

  router.get('/', controller.list);
  router.get('/status', controller.status);
  router.get('/:icao24', controller.getByIcao24);

  return router;
}
