import type { Request, Response } from 'express';
import type { AircraftListResponse } from '@flight-trace/shared';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';
import type { AircraftMetadataService } from '../services/metadata/AircraftMetadataService.js';
import type { FlightRouteService } from '../services/routes/FlightRouteService.js';

export function createAircraftController(
  trackingService: AircraftTrackingService,
  metadataService: AircraftMetadataService,
  routeService: FlightRouteService,
) {
  return {
    list: (req: Request, res: Response<AircraftListResponse>): void => {
      const snapshot = trackingService.getSnapshot();
      const queryRaw = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

      const aircraft = queryRaw
        ? snapshot.aircraft.filter(
            (ac) =>
              ac.icao24.includes(queryRaw) ||
              (ac.callsign !== null && ac.callsign.toLowerCase().includes(queryRaw)),
          )
        : snapshot.aircraft;

      res.status(200).json({
        provider: snapshot.provider,
        timestampMs: snapshot.aircraft.length > 0 ? snapshot.timestampMs : null,
        isStale: snapshot.isStale,
        count: aircraft.length,
        aircraft,
      });
    },

    status: (_req: Request, res: Response): void => {
      res.status(200).json(trackingService.getStatus());
    },

    getByIcao24: (req: Request, res: Response): void => {
      const icao24 = typeof req.params.icao24 === 'string' ? req.params.icao24 : '';
      const found = trackingService.getAircraftByIcao24(icao24);
      if (!found) {
        res.status(404).json({
          error: 'Not Found',
          message: `No tracked aircraft found for ICAO24 "${icao24}".`,
        });
        return;
      }
      res.status(200).json(found);
    },

    getTrail: (req: Request, res: Response): void => {
      const icao24 = typeof req.params.icao24 === 'string' ? req.params.icao24 : '';
      const points = trackingService.getTrail(icao24);
      res.status(200).json({
        icao24: icao24.trim().toLowerCase(),
        points,
      });
    },

    getMetadata: async (req: Request, res: Response): Promise<void> => {
      const icao24 = typeof req.params.icao24 === 'string' ? req.params.icao24 : '';
      if (!metadataService.isValidIcao24(icao24)) {
        res.status(400).json({
          error: 'Bad Request',
          message: `Invalid ICAO24 hex address "${icao24}". Expected 6 hex characters.`,
        });
        return;
      }

      const metadata = await metadataService.getMetadata(icao24);
      res.status(200).json(metadata);
    },

    getMetadataBatch: async (req: Request, res: Response): Promise<void> => {
      const body = req.body as { icao24s?: unknown } | undefined;
      if (!body || !Array.isArray(body.icao24s)) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Expected JSON body with an "icao24s" string array (max 40 items).',
        });
        return;
      }

      const icao24s = body.icao24s.filter((item): item is string => typeof item === 'string');
      const metadata = await metadataService.getMetadataBatch(icao24s);
      res.status(200).json({ metadata });
    },

    getRoute: async (req: Request, res: Response): Promise<void> => {
      const callsign = typeof req.params.callsign === 'string' ? req.params.callsign : '';
      if (!routeService.isValidCallsign(callsign)) {
        res.status(400).json({
          error: 'Bad Request',
          message: `Invalid callsign "${callsign}".`,
        });
        return;
      }

      const route = await routeService.getRoute(callsign);
      res.status(200).json(route);
    },
  };
}
