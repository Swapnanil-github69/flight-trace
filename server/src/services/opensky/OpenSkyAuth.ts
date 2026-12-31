import { logger } from '../../utils/logger.js';
import { AviationProviderError } from '../aviation/AviationDataProvider.js';

const OPENSKY_TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

const TOKEN_REFRESH_BUFFER_MS = 60_000;

interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
  refreshBufferMs: number;
}

interface OAuthTokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
  error?: unknown;
  error_description?: unknown;
}

/**
 * Manages OpenSky Network OAuth2 Client Credentials tokens.
 * Tokens are cached in memory, refreshed 60 seconds prior to expiry,
 * and concurrent refreshes are coalesced. Credentials are never logged.
 */
export class OpenSkyAuth {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly timeoutMs: number;
  private cached: TokenCache | null = null;
  private refreshPromise: Promise<string> | null = null;

  constructor(clientId: string, clientSecret: string, timeoutMs: number) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.timeoutMs = timeoutMs;
  }

  public async getAccessToken(): Promise<string> {
    if (this.cached && Date.now() < this.cached.expiresAtMs - this.cached.refreshBufferMs) {
      return this.cached.accessToken;
    }

    if (!this.refreshPromise) {
      this.refreshPromise = this.requestToken().finally(() => {
        this.refreshPromise = null;
      });
    }

    return this.refreshPromise;
  }

  public invalidate(): void {
    this.cached = null;
  }

  private async requestToken(): Promise<string> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(OPENSKY_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body,
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as OAuthTokenResponse | null;

      if (!response.ok) {
        const desc =
          typeof payload?.error_description === 'string'
            ? payload.error_description
            : `HTTP ${response.status}`;
        throw new AviationProviderError(`OpenSky OAuth2 token request failed (${desc}).`, {
          statusCode: response.status,
        });
      }

      if (typeof payload?.access_token !== 'string' || payload.access_token.length === 0) {
        throw new AviationProviderError('OpenSky OAuth2 token response was missing access_token.');
      }

      const expiresInSeconds =
        typeof payload.expires_in === 'number' &&
        Number.isFinite(payload.expires_in) &&
        payload.expires_in > 0
          ? payload.expires_in
          : 1800;

      this.cached = {
        accessToken: payload.access_token,
        expiresAtMs: Date.now() + expiresInSeconds * 1000,
        // Refresh 60s before expiry (or halfway through TTL for short-lived tokens).
        refreshBufferMs: Math.min(TOKEN_REFRESH_BUFFER_MS, Math.floor(expiresInSeconds * 500)),
      };

      logger.debug('OpenSky OAuth2 access token acquired', { expiresInSeconds });
      return this.cached.accessToken;
    } catch (error) {
      if (error instanceof AviationProviderError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AviationProviderError('OpenSky OAuth2 token request timed out.', {
          cause: error,
        });
      }
      throw new AviationProviderError('Failed to reach OpenSky OAuth2 token endpoint.', {
        cause: error,
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
