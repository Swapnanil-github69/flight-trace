import type { AircraftState, FlightTrailPoint } from '@flight-trace/shared';

const MAX_POINTS_PER_AIRCRAFT = 40;
const MIN_MOVE_DEG = 0.0015; // ~165 m; avoids storing stationary noise points.

/**
 * In-memory chronological observed position store for live flight trails.
 * Records only genuine received coordinates — never fabricates or extrapolates.
 */
export class FlightTrailStore {
  private readonly trails = new Map<string, FlightTrailPoint[]>();

  public recordBatch(aircraftList: AircraftState[], activeIds: Set<string>): void {
    for (const ac of aircraftList) {
      if (ac.latitude === null || ac.longitude === null) continue;
      const id = ac.icao24.toLowerCase();
      const altMeters = ac.onGround
        ? 20
        : Math.max(20, ac.geometricAltitudeMeters ?? ac.barometricAltitudeMeters ?? 0);
      const timestampMs = ac.positionUpdatedMs ?? ac.lastContactMs;

      let points = this.trails.get(id);
      if (!points) {
        points = [{ lat: ac.latitude, lon: ac.longitude, altMeters, timestampMs }];
        this.trails.set(id, points);
        continue;
      }

      const last = points[points.length - 1]!;
      const moved =
        Math.abs(ac.latitude - last.lat) >= MIN_MOVE_DEG ||
        Math.abs(ac.longitude - last.lon) >= MIN_MOVE_DEG;
      const newer = timestampMs > last.timestampMs;

      if (moved && newer) {
        points.push({ lat: ac.latitude, lon: ac.longitude, altMeters, timestampMs });
        if (points.length > MAX_POINTS_PER_AIRCRAFT) {
          points.shift();
        }
      }
    }

    // Prune trails for aircraft that disappeared from the live cache.
    for (const id of this.trails.keys()) {
      if (!activeIds.has(id)) {
        this.trails.delete(id);
      }
    }
  }

  public getTrail(icao24: string): FlightTrailPoint[] {
    return this.trails.get(icao24.trim().toLowerCase()) ?? [];
  }

  /**
   * Returns the real second-to-last observed coordinate for every aircraft that
   * has at least two distinct observations recorded in memory.
   */
  public getPreviousPositions(): Record<string, FlightTrailPoint> {
    const out: Record<string, FlightTrailPoint> = {};
    for (const [id, points] of this.trails) {
      if (points.length >= 2) {
        out[id] = points[points.length - 2]!;
      }
    }
    return out;
  }
}
