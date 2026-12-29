export function formatLatitude(degrees: number): string {
  const hemisphere = degrees >= 0 ? 'N' : 'S';
  return `${Math.abs(degrees).toFixed(4)}° ${hemisphere}`;
}

export function formatLongitude(degrees: number): string {
  const hemisphere = degrees >= 0 ? 'E' : 'W';
  return `${Math.abs(degrees).toFixed(4)}° ${hemisphere}`;
}

export function formatAltitudeMeters(meters: number): string {
  if (meters >= 100_000) {
    return `${(meters / 1_000).toLocaleString('en-US', { maximumFractionDigits: 0 })} km`;
  }
  if (meters >= 10_000) {
    return `${(meters / 1_000).toFixed(1)} km`;
  }
  return `${Math.round(meters).toLocaleString('en-US')} m`;
}

export function formatHeading(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  return `${normalized.toFixed(0).padStart(3, '0')}°`;
}

export function formatPitch(degrees: number): string {
  return `${degrees.toFixed(0)}°`;
}
