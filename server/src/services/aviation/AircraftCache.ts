import type { AircraftState } from '@flight-trace/shared';

export interface CacheDiffResult {
  updated: AircraftState[];
  removedIcao24s: string[];
  changedCoordinatesCount: number;
  staleAircraftCount: number;
  totalCount: number;
}

const STALE_TELEMETRY_MS = 120_000;

function hasMeaningfulChange(prev: AircraftState, next: AircraftState): boolean {
  return (
    prev.latitude !== next.latitude ||
    prev.longitude !== next.longitude ||
    prev.barometricAltitudeMeters !== next.barometricAltitudeMeters ||
    prev.geometricAltitudeMeters !== next.geometricAltitudeMeters ||
    prev.groundSpeedMps !== next.groundSpeedMps ||
    prev.headingDegrees !== next.headingDegrees ||
    prev.verticalRateMps !== next.verticalRateMps ||
    prev.onGround !== next.onGround ||
    prev.callsign !== next.callsign ||
    prev.squawk !== next.squawk ||
    prev.lastContactMs !== next.lastContactMs ||
    prev.positionUpdatedMs !== next.positionUpdatedMs
  );
}

/**
 * In-memory cache of the latest normalized aircraft states keyed strictly by
 * lowercase ICAO24. Tracks exact coordinate changes and stale aircraft counts
 * for real-time pipeline diagnostics.
 */
export class AircraftCache {
  private readonly entries = new Map<string, AircraftState>();
  private readonly staleAfterMs: number;
  private lastUpdatedMs: number | null = null;

  constructor(staleAfterMs: number) {
    this.staleAfterMs = staleAfterMs;
  }

  public applySnapshot(incoming: AircraftState[], fetchedAtMs: number): CacheDiffResult {
    const deduped = new Map<string, AircraftState>();
    for (const aircraft of incoming) {
      const existing = deduped.get(aircraft.icao24);
      if (!existing || aircraft.lastContactMs >= existing.lastContactMs) {
        deduped.set(aircraft.icao24, aircraft);
      }
    }

    const updated: AircraftState[] = [];
    const removedIcao24s: string[] = [];
    let changedCoordinatesCount = 0;

    for (const [icao24, next] of deduped) {
      if (fetchedAtMs - next.lastContactMs > this.staleAfterMs) {
        if (this.entries.delete(icao24)) {
          removedIcao24s.push(icao24);
        }
        continue;
      }

      const prev = this.entries.get(icao24);
      if (!prev) {
        this.entries.set(icao24, next);
        updated.push(next);
        continue;
      }

      if (prev.latitude !== next.latitude || prev.longitude !== next.longitude) {
        changedCoordinatesCount += 1;
      }

      if (hasMeaningfulChange(prev, next)) {
        this.entries.set(icao24, next);
        updated.push(next);
      }
    }

    for (const [icao24, current] of this.entries) {
      const missingFromFeed = !deduped.has(icao24);
      const expired = fetchedAtMs - current.lastContactMs > this.staleAfterMs;
      if (missingFromFeed || expired) {
        this.entries.delete(icao24);
        removedIcao24s.push(icao24);
      }
    }

    let staleAircraftCount = 0;
    for (const ac of this.entries.values()) {
      if (fetchedAtMs - ac.lastContactMs > STALE_TELEMETRY_MS) {
        staleAircraftCount += 1;
      }
    }

    this.lastUpdatedMs = fetchedAtMs;

    return {
      updated,
      removedIcao24s,
      changedCoordinatesCount,
      staleAircraftCount,
      totalCount: this.entries.size,
    };
  }

  public pruneStale(nowMs: number): string[] {
    const removed: string[] = [];
    for (const [icao24, current] of this.entries) {
      if (nowMs - current.lastContactMs > this.staleAfterMs) {
        this.entries.delete(icao24);
        removed.push(icao24);
      }
    }
    return removed;
  }

  public countStale(nowMs: number): number {
    let count = 0;
    for (const ac of this.entries.values()) {
      if (nowMs - ac.lastContactMs > STALE_TELEMETRY_MS) {
        count += 1;
      }
    }
    return count;
  }

  public getAll(): AircraftState[] {
    return Array.from(this.entries.values());
  }

  public getActiveIds(): Set<string> {
    return new Set(this.entries.keys());
  }

  public getByIcao24(icao24: string): AircraftState | undefined {
    return this.entries.get(icao24.trim().toLowerCase());
  }

  public size(): number {
    return this.entries.size;
  }

  public getLastUpdatedMs(): number | null {
    return this.lastUpdatedMs;
  }
}
