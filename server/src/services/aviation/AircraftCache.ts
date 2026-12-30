import type { AircraftState } from '@flight-trace/shared';

export interface CacheDiffResult {
  updated: AircraftState[];
  removedIcao24s: string[];
  totalCount: number;
}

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
 * Thread-safe (single-process event loop) in-memory cache of the latest
 * normalized aircraft states keyed strictly by lowercase ICAO24.
 *
 * Computes compact delta updates and purges stale aircraft cleanly so
 * Socket.IO clients never receive duplicate entities or stale ghosts.
 */
export class AircraftCache {
  private readonly entries = new Map<string, AircraftState>();
  private readonly staleAfterMs: number;
  private lastUpdatedMs: number | null = null;

  constructor(staleAfterMs: number) {
    this.staleAfterMs = staleAfterMs;
  }

  public applySnapshot(incoming: AircraftState[], fetchedAtMs: number): CacheDiffResult {
    // Deduplicate incoming records by icao24, preferring the freshest contact timestamp.
    const deduped = new Map<string, AircraftState>();
    for (const aircraft of incoming) {
      const existing = deduped.get(aircraft.icao24);
      if (!existing || aircraft.lastContactMs >= existing.lastContactMs) {
        deduped.set(aircraft.icao24, aircraft);
      }
    }

    const updated: AircraftState[] = [];
    const removedIcao24s: string[] = [];

    for (const [icao24, next] of deduped) {
      // Skip records that are already past the stale cutoff relative to poll time.
      if (fetchedAtMs - next.lastContactMs > this.staleAfterMs) {
        if (this.entries.delete(icao24)) {
          removedIcao24s.push(icao24);
        }
        continue;
      }

      const prev = this.entries.get(icao24);
      if (!prev || hasMeaningfulChange(prev, next)) {
        this.entries.set(icao24, next);
        updated.push(next);
      }
    }

    // Remove aircraft absent from the latest provider snapshot OR past stale cutoff.
    for (const [icao24, current] of this.entries) {
      const missingFromFeed = !deduped.has(icao24);
      const expired = fetchedAtMs - current.lastContactMs > this.staleAfterMs;
      if (missingFromFeed || expired) {
        this.entries.delete(icao24);
        removedIcao24s.push(icao24);
      }
    }

    this.lastUpdatedMs = fetchedAtMs;

    return {
      updated,
      removedIcao24s,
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

  public getAll(): AircraftState[] {
    return Array.from(this.entries.values());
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
