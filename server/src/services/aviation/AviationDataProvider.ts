import type { AircraftState } from '@flight-trace/shared';

export interface GeographicBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface AviationFetchResult {
  aircraft: AircraftState[];
  fetchedAtMs: number;
  rateLimitRemaining: number | null;
  retryAfterSeconds: number | null;
}

/**
 * Provider-independent contract for upstream aircraft telemetry sources.
 * OpenSky Network (Phase 3) implements this first; alternative providers
 * (e.g. Airplanes.live, ADS-B Exchange) can be added without modifying
 * controllers, caching, or Socket.IO broadcast layers.
 */
export interface AviationDataProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchStates(bounds?: GeographicBounds): Promise<AviationFetchResult>;
}
