import type { AircraftState, AviationAuthMode } from '@flight-trace/shared';

export interface GeographicBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface AviationFetchResult {
  aircraft: AircraftState[];
  fetchedAtMs: number;
  sourceTimestampMs: number | null;
  skippedInvalidCount: number;
  rateLimitRemaining: number | null;
  retryAfterSeconds: number | null;
  authMode: AviationAuthMode;
}

export class AviationProviderError extends Error {
  public readonly statusCode: number | null;
  public readonly retryAfterSeconds: number | null;
  public readonly rateLimitRemaining: number | null;

  constructor(
    message: string,
    options: {
      statusCode?: number | null;
      retryAfterSeconds?: number | null;
      rateLimitRemaining?: number | null;
      cause?: unknown;
    } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AviationProviderError';
    this.statusCode = options.statusCode ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.rateLimitRemaining = options.rateLimitRemaining ?? null;
  }
}

/**
 * Provider-independent contract for upstream aircraft telemetry sources.
 * OpenSky Network implements this first; alternative providers (e.g.
 * Airplanes.live, ADS-B Exchange) can be added without modifying controllers,
 * caching, or Socket.IO broadcast layers.
 */
export interface AviationDataProvider {
  readonly name: string;
  isConfigured(): boolean;
  getAuthMode(): AviationAuthMode;
  canPoll(): boolean;
  fetchStates(bounds?: GeographicBounds): Promise<AviationFetchResult>;
}
