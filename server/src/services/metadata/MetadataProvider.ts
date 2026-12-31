import type { AircraftMetadata } from '@flight-trace/shared';

/**
 * Provider-independent interface for resolving static aircraft metadata
 * (registration, manufacturer, ICAO type designator, operator) from a
 * Mode-S / ICAO24 hex address.
 */
export interface MetadataProvider {
  readonly name: string;
  lookupByIcao24(icao24: string): Promise<AircraftMetadata | null>;
}
