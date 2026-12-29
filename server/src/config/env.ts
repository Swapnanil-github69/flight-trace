import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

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
    pollIntervalMs: number;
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

function nonEmptyOrNull(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export const config: ServerConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parsePort(process.env.PORT, 3001),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  opensky: {
    clientId: nonEmptyOrNull(process.env.OPENSKY_CLIENT_ID),
    clientSecret: nonEmptyOrNull(process.env.OPENSKY_CLIENT_SECRET),
    pollIntervalMs: parsePositiveInt(process.env.OPENSKY_POLL_INTERVAL_MS, 90_000),
  },
  databaseUrl: nonEmptyOrNull(process.env.DATABASE_URL),
};
