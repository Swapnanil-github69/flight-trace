import type { AircraftMetadata } from '@flight-trace/shared';
import type { MetadataProvider } from './MetadataProvider.js';

interface AdsbDbResponse {
  response?: {
    aircraft?: {
      type?: unknown;
      icao_type?: unknown;
      manufacturer?: unknown;
      registration?: unknown;
      registered_owner?: unknown;
      registered_owner_operator_flag_code?: unknown;
    };
  };
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Fallback aircraft metadata provider backed by ADSBdb (free, community-run).
 * Never fabricates missing fields; returns null when unavailable.
 */
export class AdsbDbMetadataProvider implements MetadataProvider {
  public readonly name = 'ADSBdb';
  private readonly timeoutMs: number;

  constructor(timeoutMs = 8_000) {
    this.timeoutMs = timeoutMs;
  }

  public async lookupByIcao24(icao24: string): Promise<AircraftMetadata | null> {
    const normalized = icao24.trim().toLowerCase();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(
        `https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(normalized)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        },
      );

      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`ADSBdb returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as AdsbDbResponse;
      const ac = payload.response?.aircraft;
      if (!ac) return null;

      const icaoTypeCode = nonEmpty(ac.icao_type)?.toUpperCase() ?? null;
      const registration = nonEmpty(ac.registration);
      const manufacturer = nonEmpty(ac.manufacturer);
      const typeName = nonEmpty(ac.type);
      const operator = nonEmpty(ac.registered_owner);
      const operatorIcao = nonEmpty(ac.registered_owner_operator_flag_code)?.toUpperCase() ?? null;

      if (!icaoTypeCode && !registration && !typeName && !manufacturer && !operator) {
        return null;
      }

      return {
        icao24: normalized,
        icaoTypeCode,
        typeName,
        manufacturer,
        registration,
        operator,
        operatorIcao,
        source: this.name,
        fetchedAtMs: Date.now(),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
