import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type { GeographicBounds } from '../services/aviation/AviationDataProvider.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');

// Load root .env first, then allow server/.env overrides without committing secrets.
dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(currentDir, '../../.env'), override: true });

export interface ServerConfig {
  nodeEnv: string;
  port: number;
  clientOrigin: string;
  opensky: {
    clientId: string | null;
    clientSecret: string | null;
    allowAnonymous: boolean;
    pollIntervalMs: number;
    timeoutMs: number;
    staleAfterMs: number;
    bounds: GeographicBounds | null;
  };
  databaseUrl: string | null;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT value: "${raw}". Expected an integer between 1 and 65535.`);
  }
  return parsed;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return fallback;
}

function nonEmptyOrNull(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parseOptionalNumber(raw: string | undefined): number | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseBoundsFromEnv(): GeographicBounds | null {
  const minLat = parseOptionalNumber(process.env.OPENSKY_BBOX_LAMIN);
  const maxLat = parseOptionalNumber(process.env.OPENSKY_BBOX_LAMAX);
  const minLon = parseOptionalNumber(process.env.OPENSKY_BBOX_LOMIN);
  const maxLon = parseOptionalNumber(process.env.OPENSKY_BBOX_LOMAX);

  if (minLat === null || maxLat === null || minLon === null || maxLon === null) {
    return null;
  }
  if (minLat < -90 || maxLat > 90 || minLat >= maxLat) {
    return null;
  }
  if (minLon < -180 || maxLon > 180 || minLon >= maxLon) {
    return null;
  }

  return { minLat, maxLat, minLon, maxLon };
}

const clientId = nonEmptyOrNull(process.env.OPENSKY_CLIENT_ID);
const clientSecret = nonEmptyOrNull(process.env.OPENSKY_CLIENT_SECRET);
const hasOAuth = Boolean(clientId && clientSecret);
const defaultPollMs = hasOAuth ? 90_000 : 240_000;

export const config: ServerConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parsePort(process.env.PORT, 3001),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  opensky: {
    clientId,
    clientSecret,
    allowAnonymous: parseBoolean(process.env.OPENSKY_ALLOW_ANONYMOUS, true),
    pollIntervalMs: Math.max(10_000, parsePositiveInt(process.env.OPENSKY_POLL_INTERVAL_MS, defaultPollMs)),
    timeoutMs: Math.max(3_000, parsePositiveInt(process.env.OPENSKY_TIMEOUT_MS, 15_000)),
    staleAfterMs: Math.max(30_000, parsePositiveInt(process.env.OPENSKY_STALE_AFTER_MS, 300_000)),
    bounds: parseBoundsFromEnv(),
  },
  databaseUrl: nonEmptyOrNull(process.env.DATABASE_URL),
};
