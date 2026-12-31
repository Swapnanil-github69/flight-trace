import type { AirportInfo, FlightRouteInfo } from '@flight-trace/shared';
import type { RouteProvider } from './RouteProvider.js';

interface AdsbDbAirport {
  icao_code?: unknown;
  iata_code?: unknown;
  name?: unknown;
  municipality?: unknown;
  country_name?: unknown;
  latitude?: unknown;
  longitude?: unknown;
}

interface AdsbDbRouteResponse {
  response?: {
    flightroute?: {
      callsign?: unknown;
      callsign_iata?: unknown;
      airline?: {
        name?: unknown;
        icao?: unknown;
      };
      origin?: AdsbDbAirport;
      destination?: AdsbDbAirport;
    };
  };
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asFiniteCoord(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

function mapAirport(raw: AdsbDbAirport | undefined): AirportInfo | null {
  if (!raw) return null;
  const icao = nonEmpty(raw.icao_code)?.toUpperCase() ?? null;
  const iata = nonEmpty(raw.iata_code)?.toUpperCase() ?? null;
  const name = nonEmpty(raw.name);
  if (!icao && !iata && !name) return null;

  return {
    icao,
    iata,
    name,
    municipality: nonEmpty(raw.municipality),
    country: nonEmpty(raw.country_name),
    latitude: asFiniteCoord(raw.latitude, -90, 90),
    longitude: asFiniteCoord(raw.longitude, -180, 180),
  };
}

/**
 * Free community-maintained flight route provider backed by ADSBdb.
 * Returns verified airline & airport coordinates when available; returns null
 * when unknown (never guesses nearest airports or fabricates routes).
 */
export class AdsbDbRouteProvider implements RouteProvider {
  public readonly name = 'ADSBdb';
  private readonly timeoutMs: number;

  constructor(timeoutMs = 8_000) {
    this.timeoutMs = timeoutMs;
  }

  public async lookupByCallsign(callsign: string): Promise<FlightRouteInfo | null> {
    const normalized = callsign.trim().toUpperCase();
    if (!normalized) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(
        `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(normalized)}`,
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
        throw new Error(`ADSBdb route endpoint returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as AdsbDbRouteResponse;
      const route = payload.response?.flightroute;
      if (!route) return null;

      const origin = mapAirport(route.origin);
      const destination = mapAirport(route.destination);
      if (!origin && !destination) return null;

      return {
        callsign: normalized,
        flightNumber: nonEmpty(route.callsign_iata),
        airlineName: nonEmpty(route.airline?.name),
        airlineIcao: nonEmpty(route.airline?.icao)?.toUpperCase() ?? null,
        origin,
        destination,
        source: this.name,
        fetchedAtMs: Date.now(),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
