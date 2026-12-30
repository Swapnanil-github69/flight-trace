import type { Request, Response } from 'express';
import type { AircraftListResponse } from '@flight-trace/shared';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';

export function createAircraftController(trackingService: AircraftTrackingService) {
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
  };
}
