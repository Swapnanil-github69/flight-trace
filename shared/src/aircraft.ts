/**
 * Normalized aircraft telemetry representation shared between backend providers,
 * Socket.IO payloads, database persistence (Phase 6), and the CesiumJS client.
 *
 * Units (SI throughout the normalized contract):
 * - latitude / longitude: WGS84 decimal degrees
 * - barometricAltitudeMeters / geometricAltitudeMeters: meters
 * - groundSpeedMps: meters per second (m/s)
 * - headingDegrees: true track clockwise from geographic north (0–360°)
 * - verticalRateMps: meters per second (positive = climbing, negative = descending)
 * - lastContactMs / positionUpdatedMs: Unix epoch milliseconds (UTC)
 *
 * Fields that are not supplied by the upstream aviation data provider MUST remain
 * null — never fabricated.
 */
export type PositionSource = 'adsb' | 'asterix' | 'mlat' | 'flarm' | 'unknown';

export interface AircraftState {
  /** Unique ICAO 24-bit transponder address in lowercase hex (e.g. "3c6444"). */
  icao24: string;
  /** Trimmed flight callsign if broadcast, otherwise null. */
  callsign: string | null;
  /** Country derived from ICAO24 registration block, if provided. */
  originCountry: string | null;
  /** WGS84 latitude in decimal degrees. */
  latitude: number | null;
  /** WGS84 longitude in decimal degrees. */
  longitude: number | null;
  /** Barometric altitude in meters. */
  barometricAltitudeMeters: number | null;
  /** Geometric (GNSS) altitude in meters. */
  geometricAltitudeMeters: number | null;
  /** Ground speed in meters per second. */
  groundSpeedMps: number | null;
  /** True track/heading clockwise from geographic north in degrees (0–360). */
  headingDegrees: number | null;
  /** Vertical speed in meters per second (positive = climbing). */
  verticalRateMps: number | null;
  /** True if transponder reports aircraft is on the surface. */
  onGround: boolean;
  /** Unix epoch timestamp (ms) of the last contact received by the provider. */
  lastContactMs: number;
  /** Unix epoch timestamp (ms) when position was last updated, if available. */
  positionUpdatedMs: number | null;
  /** Transponder squawk code, if supplied by provider. */
  squawk?: string | null;
  /** Source technology for the position estimate, if supplied. */
  positionSource?: PositionSource;
  /** Name of the upstream provider supplying this record. */
  provider: string;
  /** Optional metadata enriched from secondary sources (never fabricated). */
  metadata?: AircraftMetadata;
}

export interface AircraftMetadata {
  /** ICAO aircraft type designator (e.g. "A320", "B738"). */
  icaoTypeCode: string | null;
  /** Aircraft registration tail number (e.g. "D-AIUC"). */
  registration: string | null;
  /** Operator / airline name if sourced from verified metadata. */
  operator: string | null;
}

export type DataFeedStatus =
  | 'not_configured'
  | 'connecting'
  | 'live'
  | 'stale'
  | 'degraded'
  | 'offline'
  | 'fixture';

export type AviationAuthMode = 'oauth2' | 'anonymous' | 'none';
