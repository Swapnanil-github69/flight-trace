import type { FlightRouteInfo, FlightTrailPoint } from '@flight-trace/shared';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() ?? '').replace(/\/$/, '');

export async function fetchAircraftTrail(
  icao24: string,
  signal?: AbortSignal,
): Promise<FlightTrailPoint[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/aircraft/${encodeURIComponent(icao24.trim().toLowerCase())}/trail`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    },
  );
  if (!response.ok) {
    throw new Error(`Trail lookup failed with HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { points?: FlightTrailPoint[] };
  return Array.isArray(payload.points) ? payload.points : [];
}

export async function fetchFlightRoute(
  callsign: string,
  signal?: AbortSignal,
): Promise<FlightRouteInfo> {
  const response = await fetch(
    `${API_BASE_URL}/api/aircraft/route/${encodeURIComponent(callsign.trim().toUpperCase())}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    },
  );
  if (!response.ok) {
    throw new Error(`Route lookup failed with HTTP ${response.status}`);
  }
  return (await response.json()) as FlightRouteInfo;
}
