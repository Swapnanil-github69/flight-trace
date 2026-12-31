import type { FlightRouteInfo } from '@flight-trace/shared';

/**
 * Provider-independent interface for resolving verified flight route
 * (airline, flight number, origin/destination airports) from a callsign.
 */
export interface RouteProvider {
  readonly name: string;
  lookupByCallsign(callsign: string): Promise<FlightRouteInfo | null>;
}
