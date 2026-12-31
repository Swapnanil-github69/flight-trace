import type { AircraftMetadata } from '@flight-trace/shared';
import { logger } from '../../utils/logger.js';
import type { MetadataProvider } from './MetadataProvider.js';

interface CacheEntry {
  data: AircraftMetadata;
  expiresAtMs: number;
}

const POSITIVE_TTL_MS = 24 * 60 * 60_000; // 24 hours
const NEGATIVE_TTL_MS = 60 * 60_000; // 1 hour
const MAX_CACHE_ENTRIES = 20_000;
const MAX_CONCURRENT_LOOKUPS = 4;
const ICAO24_PATTERN = /^[0-9a-f]{6}$/;

/**
 * Provider-independent aircraft metadata enrichment service.
 *
 * Features:
 * - Bounded in-memory LRU-like cache (24h positive, 1h negative).
 * - Deduplicates concurrent lookups for the same ICAO24.
 * - Caps upstream concurrency to stay polite to free registries.
 * - Tries providers in order (HexDB -> ADSBdb) and never fabricates fields.
 */
export class AircraftMetadataService {
  private readonly providers: MetadataProvider[];
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<AircraftMetadata>>();
  private activeLookups = 0;
  private readonly waitQueue: Array<() => void> = [];

  constructor(providers: MetadataProvider[]) {
    this.providers = providers;
  }

  public isValidIcao24(icao24: string): boolean {
    return ICAO24_PATTERN.test(icao24.trim().toLowerCase());
  }

  public async getMetadata(rawIcao24: string): Promise<AircraftMetadata> {
    const icao24 = rawIcao24.trim().toLowerCase();
    const nowMs = Date.now();

    const cached = this.cache.get(icao24);
    if (cached && cached.expiresAtMs > nowMs) {
      return cached.data;
    }

    const pending = this.inFlight.get(icao24);
    if (pending) {
      return pending;
    }

    const promise = this.resolveWithLimit(icao24).finally(() => {
      this.inFlight.delete(icao24);
    });
    this.inFlight.set(icao24, promise);
    return promise;
  }

  public async getMetadataBatch(rawIcao24s: string[]): Promise<Record<string, AircraftMetadata>> {
    const unique = Array.from(
      new Set(
        rawIcao24s
          .map((id) => id.trim().toLowerCase())
          .filter((id) => ICAO24_PATTERN.test(id)),
      ),
    ).slice(0, 40);

    const results: Record<string, AircraftMetadata> = {};
    await Promise.all(
      unique.map(async (icao24) => {
        results[icao24] = await this.getMetadata(icao24);
      }),
    );
    return results;
  }

  private async resolveWithLimit(icao24: string): Promise<AircraftMetadata> {
    if (this.activeLookups >= MAX_CONCURRENT_LOOKUPS) {
      await new Promise<void>((resolve) => {
        this.waitQueue.push(resolve);
      });
    }

    this.activeLookups += 1;
    try {
      let hadUpstreamError = false;

      for (const provider of this.providers) {
        try {
          const result = await provider.lookupByIcao24(icao24);
          if (result) {
            this.setCache(icao24, result, POSITIVE_TTL_MS);
            return result;
          }
        } catch (error) {
          hadUpstreamError = true;
          logger.debug('Aircraft metadata provider lookup failed', {
            provider: provider.name,
            icao24,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      const unavailable: AircraftMetadata = {
        icao24,
        icaoTypeCode: null,
        typeName: null,
        manufacturer: null,
        registration: null,
        operator: null,
        operatorIcao: null,
        source: null,
        fetchedAtMs: Date.now(),
        unavailable: true,
      };

      // Cache shorter when upstream failed transiently so retries recover quickly.
      this.setCache(icao24, unavailable, hadUpstreamError ? 5 * 60_000 : NEGATIVE_TTL_MS);
      return unavailable;
    } finally {
      this.activeLookups -= 1;
      const next = this.waitQueue.shift();
      next?.();
    }
  }

  private setCache(icao24: string, data: AircraftMetadata, ttlMs: number): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(icao24, {
      data,
      expiresAtMs: Date.now() + ttlMs,
    });
  }
}
