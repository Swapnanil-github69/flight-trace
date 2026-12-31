import type { AircraftMetadata } from '@flight-trace/shared';
import type { MetadataProvider } from './MetadataProvider.js';

interface HexDbAircraftResponse {
  ModeS?: unknown;
  Registration?: unknown;
  Manufacturer?: unknown;
  ICAOTypeCode?: unknown;
  Type?: unknown;
  RegisteredOwners?: unknown;
  OperatorFlagCode?: unknown;
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Primary free aircraft metadata provider backed by HexDB.io Mode-S registry.
 * Returns null cleanly when an ICAO24 address is unknown (HTTP 404).
 */
export class HexDbMetadataProvider implements MetadataProvider {
  public readonly name = 'HexDB';
  private readonly timeoutMs: number;

  constructor(timeoutMs = 8_000) {
    this.timeoutMs = timeoutMs;
  }

  public async lookupByIcao24(icao24: string): Promise<AircraftMetadata | null> {
    const normalized = icao24.trim().toLowerCase();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`https://hexdb.io/api/v1/aircraft/${encodeURIComponent(normalized)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`HexDB returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as HexDbAircraftResponse;
      const icaoTypeCode = nonEmpty(payload.ICAOTypeCode)?.toUpperCase() ?? null;
      const registration = nonEmpty(payload.Registration);
      const manufacturer = nonEmpty(payload.Manufacturer);
      const typeName = nonEmpty(payload.Type);
      const operator = nonEmpty(payload.RegisteredOwners);
      const operatorIcao = nonEmpty(payload.OperatorFlagCode)?.toUpperCase() ?? null;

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
