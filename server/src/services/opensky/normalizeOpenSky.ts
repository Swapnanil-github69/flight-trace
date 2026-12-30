import type { AircraftState, PositionSource } from '@flight-trace/shared';

const PROVIDER_NAME = 'OpenSky Network';

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeHeading(value: unknown): number | null {
  const num = asFiniteNumber(value);
  if (num === null) return null;
  return ((num % 360) + 360) % 360;
}

function mapPositionSource(value: unknown): PositionSource {
  switch (value) {
    case 0:
      return 'adsb';
    case 1:
      return 'asterix';
    case 2:
      return 'mlat';
    case 3:
      return 'flarm';
    default:
      return 'unknown';
  }
}

/**
 * Normalizes a single OpenSky Network `/api/states/all` tuple into Flight Trace's
 * canonical SI-unit `AircraftState`.
 *
 * Official OpenSky state vector indices:
 *  0: icao24 (string)          9: velocity (m/s)
 *  1: callsign (string|null)  10: true_track (deg clockwise from N)
 *  2: origin_country (string) 11: vertical_rate (m/s)
 *  3: time_position (unix s)  12: sensors (int[]|null)
 *  4: last_contact (unix s)   13: geo_altitude (m)
 *  5: longitude (deg)         14: squawk (string|null)
 *  6: latitude (deg)          15: spi (boolean)
 *  7: baro_altitude (m)       16: position_source (0..3)
 *  8: on_ground (boolean)
 *
 * Returns null if icao24 or coordinates are missing/invalid.
 * Never fabricates missing telemetry or metadata fields.
 */
export function normalizeOpenSkyStateVector(
  raw: unknown,
  fallbackTimestampMs: number,
): AircraftState | null {
  if (!Array.isArray(raw) || raw.length < 11) {
    return null;
  }

  const icao24Raw = asNonEmptyString(raw[0]);
  if (!icao24Raw) {
    return null;
  }
  const icao24 = icao24Raw.toLowerCase();

  const longitude = asFiniteNumber(raw[5]);
  const latitude = asFiniteNumber(raw[6]);

  if (
    longitude === null ||
    latitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  const timePositionSec = asFiniteNumber(raw[3]);
  const lastContactSec = asFiniteNumber(raw[4]);

  return {
    icao24,
    callsign: asNonEmptyString(raw[1]),
    originCountry: asNonEmptyString(raw[2]),
    latitude,
    longitude,
    barometricAltitudeMeters: asFiniteNumber(raw[7]),
    geometricAltitudeMeters: asFiniteNumber(raw[13]),
    groundSpeedMps: asFiniteNumber(raw[9]),
    headingDegrees: normalizeHeading(raw[10]),
    verticalRateMps: asFiniteNumber(raw[11]),
    onGround: raw[8] === true,
    lastContactMs: lastContactSec !== null ? Math.round(lastContactSec * 1000) : fallbackTimestampMs,
    positionUpdatedMs: timePositionSec !== null ? Math.round(timePositionSec * 1000) : null,
    squawk: asNonEmptyString(raw[14]),
    positionSource: mapPositionSource(raw[16]),
    provider: PROVIDER_NAME,
  };
}
