import type { AircraftMetadata } from '@flight-trace/shared';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() ?? '').replace(/\/$/, '');

export async function fetchAircraftMetadata(
  icao24: string,
  signal?: AbortSignal,
): Promise<AircraftMetadata> {
  const response = await fetch(
    `${API_BASE_URL}/api/aircraft/${encodeURIComponent(icao24.trim().toLowerCase())}/metadata`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(`Metadata lookup failed with HTTP ${response.status}`);
  }

  return (await response.json()) as AircraftMetadata;
}

export async function fetchAircraftMetadataBatch(
  icao24s: string[],
  signal?: AbortSignal,
): Promise<Record<string, AircraftMetadata>> {
  if (icao24s.length === 0) return {};

  const response = await fetch(`${API_BASE_URL}/api/aircraft/metadata/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ icao24s: icao24s.slice(0, 40) }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Batch metadata lookup failed with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { metadata?: Record<string, AircraftMetadata> };
  return payload.metadata ?? {};
}
