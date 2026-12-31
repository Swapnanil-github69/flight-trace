import { Router } from 'express';
import { createAircraftController } from '../controllers/aircraftController.js';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';
import type { AircraftMetadataService } from '../services/metadata/AircraftMetadataService.js';
import type { FlightRouteService } from '../services/routes/FlightRouteService.js';

export function createAircraftRouter(
  trackingService: AircraftTrackingService,
  metadataService: AircraftMetadataService,
  routeService: FlightRouteService,
): Router {
  const router = Router();
  const controller = createAircraftController(trackingService, metadataService, routeService);

  router.get('/', controller.list);
  router.get('/status', controller.status);
  router.post('/metadata/batch', controller.getMetadataBatch);
  router.get('/route/:callsign', controller.getRoute);
  router.get('/:icao24/metadata', controller.getMetadata);
  router.get('/:icao24/trail', controller.getTrail);
  router.get('/:icao24', controller.getByIcao24);

  return router;
}
