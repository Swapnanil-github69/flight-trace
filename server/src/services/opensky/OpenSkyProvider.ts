import type { AircraftState, AviationAuthMode } from '@flight-trace/shared';
import {
  AviationProviderError,
  type AviationDataProvider,
  type AviationFetchResult,
  type GeographicBounds,
} from '../aviation/AviationDataProvider.js';
import { OpenSkyAuth } from './OpenSkyAuth.js';
import { normalizeOpenSkyStateVector } from './normalizeOpenSky.js';

const OPENSKY_STATES_URL = 'https://opensky-network.org/api/states/all';

interface OpenSkyStatesResponse {
  time?: unknown;
  states?: unknown;
}

export interface OpenSkyProviderOptions {
  clientId: string | null;
  clientSecret: string | null;
  allowAnonymous: boolean;
  timeoutMs: number;
}

function parseHeaderInt(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * OpenSky Network implementation of `AviationDataProvider`.
 * Supports OAuth2 Client Credentials (recommended, 4,000 credits/day) and
 * anonymous fallback (400 credits/day) when `allowAnonymous` is true.
 */
export class OpenSkyProvider implements AviationDataProvider {
  public readonly name = 'OpenSky Network';
  private readonly auth: OpenSkyAuth | null;
  private readonly allowAnonymous: boolean;
  private readonly timeoutMs: number;

  constructor(options: OpenSkyProviderOptions) {
    this.allowAnonymous = options.allowAnonymous;
    this.timeoutMs = options.timeoutMs;
    this.auth =
      options.clientId && options.clientSecret
        ? new OpenSkyAuth(options.clientId, options.clientSecret, options.timeoutMs)
        : null;
  }

  public isConfigured(): boolean {
    return this.auth !== null;
  }

  public getAuthMode(): AviationAuthMode {
    if (this.auth) return 'oauth2';
    if (this.allowAnonymous) return 'anonymous';
    return 'none';
  }

  public canPoll(): boolean {
    return this.auth !== null || this.allowAnonymous;
  }

  public async fetchStates(bounds?: GeographicBounds): Promise<AviationFetchResult> {
    if (!this.canPoll()) {
      throw new AviationProviderError(
        'OpenSky OAuth2 credentials are missing and anonymous mode is disabled.',
      );
    }

    return this.executeFetch(bounds, false);
  }

  private async executeFetch(
    bounds: GeographicBounds | undefined,
    isAuthRetry: boolean,
  ): Promise<AviationFetchResult> {
    const url = new URL(OPENSKY_STATES_URL);
    if (bounds) {
      url.searchParams.set('lamin', String(bounds.minLat));
      url.searchParams.set('lamax', String(bounds.maxLat));
      url.searchParams.set('lomin', String(bounds.minLon));
      url.searchParams.set('lomax', String(bounds.maxLon));
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    const authMode = this.getAuthMode();
    if (this.auth) {
      const token = await this.auth.getAccessToken();
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      const rateLimitRemaining = parseHeaderInt(response.headers, 'x-rate-limit-remaining');
      const retryAfterSeconds = parseHeaderInt(
        response.headers,
        'x-rate-limit-retry-after-seconds',
      );

      if (response.status === 401 && this.auth) {
        this.auth.invalidate();
        if (!isAuthRetry) {
          // Clear timeout before retrying once with a freshly issued Bearer token.
          clearTimeout(timeout);
          return await this.executeFetch(bounds, true);
        }
        throw new AviationProviderError(
          'OpenSky authentication rejected (HTTP 401) after token refresh. Verify OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET.',
          {
            statusCode: 401,
            rateLimitRemaining,
            retryAfterSeconds,
          },
        );
      }

      if (response.status === 429) {
        throw new AviationProviderError(
          retryAfterSeconds !== null
            ? `OpenSky rate limit reached (retry after ${retryAfterSeconds}s).`
            : 'OpenSky rate limit reached (HTTP 429).',
          {
            statusCode: 429,
            rateLimitRemaining,
            retryAfterSeconds,
          },
        );
      }

      if (!response.ok) {
        throw new AviationProviderError(`OpenSky API returned HTTP ${response.status}.`, {
          statusCode: response.status,
          rateLimitRemaining,
          retryAfterSeconds,
        });
      }

      const payload = (await response.json()) as OpenSkyStatesResponse;
      const fetchedAtMs = Date.now();
      const sourceTimestampMs =
        typeof payload.time === 'number' && Number.isFinite(payload.time)
          ? Math.round(payload.time * 1000)
          : null;

      const rawStates = Array.isArray(payload.states) ? payload.states : [];
      const aircraft: AircraftState[] = [];
      let skippedInvalidCount = 0;

      for (const rawState of rawStates) {
        const normalized = normalizeOpenSkyStateVector(rawState, sourceTimestampMs ?? fetchedAtMs);
        if (normalized) {
          aircraft.push(normalized);
        } else {
          skippedInvalidCount += 1;
        }
      }

      return {
        aircraft,
        fetchedAtMs,
        sourceTimestampMs,
        skippedInvalidCount,
        rateLimitRemaining,
        retryAfterSeconds,
        authMode,
      };
    } catch (error) {
      if (error instanceof AviationProviderError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AviationProviderError(`OpenSky request timed out after ${this.timeoutMs}ms.`, {
          cause: error,
        });
      }
      throw new AviationProviderError('Network error while contacting OpenSky Network API.', {
        cause: error,
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
