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
  icao24: string;
  callsign: string | null;
  originCountry: string | null;
  latitude: number | null;
  longitude: number | null;
  barometricAltitudeMeters: number | null;
  geometricAltitudeMeters: number | null;
  groundSpeedMps: number | null;
  headingDegrees: number | null;
  verticalRateMps: number | null;
  onGround: boolean;
  lastContactMs: number;
  positionUpdatedMs: number | null;
  squawk?: string | null;
  positionSource?: PositionSource;
  provider: string;
  metadata?: AircraftMetadata;
}

export interface AircraftMetadata {
  icao24: string;
  icaoTypeCode: string | null;
  typeName: string | null;
  manufacturer: string | null;
  registration: string | null;
  operator: string | null;
  operatorIcao: string | null;
  source: string | null;
  fetchedAtMs: number;
  unavailable?: boolean;
}

export interface FlightTrailPoint {
  lat: number;
  lon: number;
  altMeters: number;
  timestampMs: number;
}

export interface AirportInfo {
  icao: string | null;
  iata: string | null;
  name: string | null;
  municipality: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface FlightRouteInfo {
  callsign: string;
  flightNumber: string | null;
  airlineName: string | null;
  airlineIcao: string | null;
  origin: AirportInfo | null;
  destination: AirportInfo | null;
  source: string | null;
  fetchedAtMs: number;
  unavailable?: boolean;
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
