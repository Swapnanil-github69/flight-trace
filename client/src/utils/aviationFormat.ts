import type { PositionSource } from '@flight-trace/shared';

const METERS_TO_FEET = 3.28084;
const MPS_TO_KNOTS = 1.943844;
const MPS_TO_FPM = 196.8504;

export function formatAltitudeDual(meters: number | null): string {
  if (meters === null) return 'Unavailable';
  const feet = Math.round(meters * METERS_TO_FEET);
  return `${feet.toLocaleString('en-US')} ft (${Math.round(meters).toLocaleString('en-US')} m)`;
}

export function formatAltitudeFeetShort(meters: number | null): string {
  if (meters === null) return '—';
  const feet = Math.round(meters * METERS_TO_FEET);
  return `${feet.toLocaleString('en-US')} ft`;
}

export function formatGroundSpeedDual(mps: number | null): string {
  if (mps === null) return 'Unavailable';
  const knots = Math.round(mps * MPS_TO_KNOTS);
  const kmh = Math.round(mps * 3.6);
  return `${knots} kt (${kmh} km/h)`;
}

export function formatVerticalRateDual(mps: number | null): string {
  if (mps === null) return 'Unavailable';
  const fpm = Math.round(mps * MPS_TO_FPM);
  const sign = fpm > 0 ? '+' : '';
  return `${sign}${fpm.toLocaleString('en-US')} fpm (${mps >= 0 ? '+' : ''}${mps.toFixed(1)} m/s)`;
}

export function formatHeadingDegrees(degrees: number | null): string {
  if (degrees === null) return 'Unavailable';
  return `${degrees.toFixed(1)}°`;
}

export function formatPositionSource(source: PositionSource | undefined): string {
  switch (source) {
    case 'adsb':
      return 'ADS-B';
    case 'asterix':
      return 'ASTERIX';
    case 'mlat':
      return 'MLAT';
    case 'flarm':
      return 'FLARM';
    default:
      return 'Unknown';
  }
}

export function formatRelativeTime(timestampMs: number | null, nowMs = Date.now()): string {
  if (timestampMs === null) return 'Never';
  const deltaSeconds = Math.max(0, Math.round((nowMs - timestampMs) / 1000));
  if (deltaSeconds < 5) return 'Just now';
  if (deltaSeconds < 60) return `${deltaSeconds}s ago`;
  const minutes = Math.floor(deltaSeconds / 60);
  if (minutes < 60) return `${minutes}m ${deltaSeconds % 60}s ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ago`;
}

export function formatUtcTimestamp(timestampMs: number | null): string {
  if (timestampMs === null) return 'Unavailable';
  return new Date(timestampMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}
