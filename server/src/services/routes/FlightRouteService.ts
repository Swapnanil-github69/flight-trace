import type { FlightRouteInfo } from '@flight-trace/shared';
import { logger } from '../../utils/logger.js';
import type { RouteProvider } from './RouteProvider.js';

interface CacheEntry {
  data: FlightRouteInfo;
  expiresAtMs: number;
}

const POSITIVE_TTL_MS = 12 * 60 * 60_000; // 12 hours
const NEGATIVE_TTL_MS = 60 * 60_000; // 1 hour
const MAX_CACHE_ENTRIES = 10_000;
const CALLSIGN_PATTERN = /^[A-Z0-9]{2,10}$/;

/**
 * Provider-independent flight route lookup service with bounded TTL caching
 * and coalesced concurrent requests. Never fabricates destinations.
 */
export class FlightRouteService {
  private readonly providers: RouteProvider[];
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<FlightRouteInfo>>();

  constructor(providers: RouteProvider[]) {
    this.providers = providers;
  }

  public isValidCallsign(callsign: string): boolean {
    return CALLSIGN_PATTERN.test(callsign.trim().toUpperCase());
  }

  public async getRoute(rawCallsign: string): Promise<FlightRouteInfo> {
    const callsign = rawCallsign.trim().toUpperCase();
    const nowMs = Date.now();

    const cached = this.cache.get(callsign);
    if (cached && cached.expiresAtMs > nowMs) {
      return cached.data;
    }

    const pending = this.inFlight.get(callsign);
    if (pending) {
      return pending;
    }

    const promise = this.resolve(callsign).finally(() => {
      this.inFlight.delete(callsign);
    });
    this.inFlight.set(callsign, promise);
    return promise;
  }

  private async resolve(callsign: string): Promise<FlightRouteInfo> {
    let hadError = false;
    for (const provider of this.providers) {
      try {
        const result = await provider.lookupByCallsign(callsign);
        if (result) {
          this.setCache(callsign, result, POSITIVE_TTL_MS);
          return result;
        }
      } catch (error) {
        hadError = true;
        logger.debug('Flight route provider lookup failed', {
          provider: provider.name,
          callsign,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const unavailable: FlightRouteInfo = {
      callsign,
      flightNumber: null,
      airlineName: null,
      airlineIcao: null,
      origin: null,
      destination: null,
      source: null,
      fetchedAtMs: Date.now(),
      unavailable: true,
    };
    this.setCache(callsign, unavailable, hadError ? 5 * 60_000 : NEGATIVE_TTL_MS);
    return unavailable;
  }

  private setCache(callsign: string, data: FlightRouteInfo, ttlMs: number): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }
    this.cache.set(callsign, { data, expiresAtMs: Date.now() + ttlMs });
  }
}
