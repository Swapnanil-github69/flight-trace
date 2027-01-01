import type {
  AircraftSnapshotPayload,
  AircraftStatusPayload,
  AircraftUpdatePayload,
  DataFeedStatus,
  FlightTrailPoint,
} from '@flight-trace/shared';
import { logger } from '../../utils/logger.js';
import { AircraftCache } from './AircraftCache.js';
import {
  AviationProviderError,
  type AviationDataProvider,
  type GeographicBounds,
} from './AviationDataProvider.js';
import { FlightTrailStore } from './FlightTrailStore.js';

export interface AircraftTrackingOptions {
  pollIntervalMs: number;
  staleAfterMs: number;
  bounds: GeographicBounds | null;
  onUpdate?: (payload: AircraftUpdatePayload) => void;
  onStatus?: (payload: AircraftStatusPayload) => void;
}

const MAX_FAILURE_BACKOFF_MS = 10 * 60_000;

/**
 * Centralized polling service sharing a single upstream aviation data stream
 * across all Socket.IO and REST clients.
 *
 * Also records real observed chronological coordinates in `FlightTrailStore`
 * and exposes honest movement diagnostics (`receivedCount`,
 * `changedCoordinatesCount`, `staleAircraftCount`).
 */
export class AircraftTrackingService {
  private readonly provider: AviationDataProvider;
  private readonly cache: AircraftCache;
  private readonly trailStore = new FlightTrailStore();
  private readonly options: AircraftTrackingOptions;

  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;
  private consecutiveFailures = 0;

  private status: DataFeedStatus = 'connecting';
  private statusMessage = 'Initializing aviation data provider…';
  private lastAttemptMs: number | null = null;
  private rateLimitRemaining: number | null = null;
  private retryAfterSeconds: number | null = null;
  private receivedCount = 0;
  private changedCoordinatesCount = 0;
  private staleAircraftCount = 0;
  private isStale = false;

  constructor(provider: AviationDataProvider, options: AircraftTrackingOptions) {
    this.provider = provider;
    this.options = options;
    this.cache = new AircraftCache(options.staleAfterMs);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;

    if (!this.provider.canPoll()) {
      this.setStatus(
        'not_configured',
        'OpenSky OAuth2 credentials are not set and anonymous mode is disabled.',
        false,
      );
      logger.warn('Aviation polling disabled: provider cannot poll with current configuration', {
        provider: this.provider.name,
        authMode: this.provider.getAuthMode(),
      });
      return;
    }

    logger.info('Starting centralized aviation tracking service', {
      provider: this.provider.name,
      authMode: this.provider.getAuthMode(),
      pollIntervalMs: this.options.pollIntervalMs,
      staleAfterMs: this.options.staleAfterMs,
      bounds: this.options.bounds,
    });

    this.setStatus('connecting', `Connecting to ${this.provider.name}…`, false);
    void this.pollOnce();
  }

  public stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public getSnapshot(): AircraftSnapshotPayload {
    return {
      timestampMs: this.cache.getLastUpdatedMs() ?? Date.now(),
      provider: this.provider.name,
      isStale: this.isStale,
      pollIntervalMs: this.options.pollIntervalMs,
      aircraft: this.cache.getAll(),
      previousPositions: this.trailStore.getPreviousPositions(),
    };
  }

  public getTrail(icao24: string): FlightTrailPoint[] {
    return this.trailStore.getTrail(icao24);
  }

  public getAircraftByIcao24(icao24: string) {
    return this.cache.getByIcao24(icao24);
  }

  public getStatus(): AircraftStatusPayload {
    return {
      status: this.status,
      provider: this.provider.name,
      authMode: this.provider.getAuthMode(),
      aircraftCount: this.cache.size(),
      lastUpdatedMs: this.cache.getLastUpdatedMs(),
      lastAttemptMs: this.lastAttemptMs,
      isStale: this.isStale,
      rateLimitRemaining: this.rateLimitRemaining,
      retryAfterSeconds: this.retryAfterSeconds,
      pollIntervalMs: this.options.pollIntervalMs,
      receivedCount: this.receivedCount,
      changedCoordinatesCount: this.changedCoordinatesCount,
      staleAircraftCount: this.staleAircraftCount,
      message: this.statusMessage,
    };
  }

  public getProviderName(): string {
    return this.provider.name;
  }

  public isCredentialsConfigured(): boolean {
    return this.provider.isConfigured();
  }

  public isPollingActive(): boolean {
    return this.running && this.provider.canPoll();
  }

  private scheduleNext(delayMs: number): void {
    if (!this.running) return;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => {
      void this.pollOnce();
    }, delayMs);
    this.timer.unref?.();
  }

  private setStatus(status: DataFeedStatus, message: string, isStale: boolean): void {
    this.status = status;
    this.statusMessage = message;
    this.isStale = isStale;
    this.options.onStatus?.(this.getStatus());
  }

  private async pollOnce(): Promise<void> {
    if (!this.running || this.inFlight) return;
    this.inFlight = true;
    this.lastAttemptMs = Date.now();

    try {
      const result = await this.provider.fetchStates(this.options.bounds ?? undefined);
      this.consecutiveFailures = 0;
      this.rateLimitRemaining = result.rateLimitRemaining;
      this.retryAfterSeconds = result.retryAfterSeconds;

      const diff = this.cache.applySnapshot(result.aircraft, result.fetchedAtMs);
      this.trailStore.recordBatch(this.cache.getAll(), this.cache.getActiveIds());

      this.receivedCount = result.aircraft.length;
      this.changedCoordinatesCount = diff.changedCoordinatesCount;
      this.staleAircraftCount = diff.staleAircraftCount;

      logger.info('Aviation snapshot fetched', {
        provider: this.provider.name,
        authMode: result.authMode,
        received: result.aircraft.length,
        skippedInvalid: result.skippedInvalidCount,
        tracked: diff.totalCount,
        updated: diff.updated.length,
        changedCoords: diff.changedCoordinatesCount,
        staleCount: diff.staleAircraftCount,
        removed: diff.removedIcao24s.length,
        rateLimitRemaining: result.rateLimitRemaining,
      });

      if (diff.updated.length > 0 || diff.removedIcao24s.length > 0) {
        this.options.onUpdate?.({
          timestampMs: result.fetchedAtMs,
          provider: this.provider.name,
          updated: diff.updated,
          removedIcao24s: diff.removedIcao24s,
          totalCount: diff.totalCount,
          receivedCount: this.receivedCount,
          changedCoordinatesCount: this.changedCoordinatesCount,
          staleAircraftCount: this.staleAircraftCount,
        });
      }

      const modeLabel = result.authMode === 'oauth2' ? 'OAuth2' : 'anonymous';
      this.setStatus(
        'live',
        `Live telemetry from ${this.provider.name} (${modeLabel}).`,
        false,
      );

      this.scheduleNext(this.options.pollIntervalMs);
    } catch (error) {
      this.consecutiveFailures += 1;
      const nowMs = Date.now();
      const pruned = this.cache.pruneStale(nowMs);
      this.staleAircraftCount = this.cache.countStale(nowMs);

      if (pruned.length > 0) {
        this.options.onUpdate?.({
          timestampMs: nowMs,
          provider: this.provider.name,
          updated: [],
          removedIcao24s: pruned,
          totalCount: this.cache.size(),
          receivedCount: this.receivedCount,
          changedCoordinatesCount: 0,
          staleAircraftCount: this.staleAircraftCount,
        });
      }

      let message = 'Unable to reach aviation data provider.';
      let retryAfterSeconds: number | null = null;
      let statusCode: number | null = null;

      if (error instanceof AviationProviderError) {
        message = error.message;
        retryAfterSeconds = error.retryAfterSeconds;
        statusCode = error.statusCode;
        if (error.rateLimitRemaining !== null) {
          this.rateLimitRemaining = error.rateLimitRemaining;
        }
      } else if (error instanceof Error) {
        message = error.message;
      }

      this.retryAfterSeconds = retryAfterSeconds;

      const hasCached = this.cache.size() > 0;
      const nextStatus: DataFeedStatus = hasCached ? 'stale' : 'offline';
      const statusText = hasCached ? `${message} Showing cached data (stale).` : message;

      this.setStatus(nextStatus, statusText, hasCached);

      const backoffMs =
        retryAfterSeconds !== null && retryAfterSeconds > 0
          ? Math.max(retryAfterSeconds * 1000, this.options.pollIntervalMs)
          : Math.min(
              this.options.pollIntervalMs * 2 ** Math.min(this.consecutiveFailures - 1, 3),
              MAX_FAILURE_BACKOFF_MS,
            );

      logger.warn('Aviation poll failed; backing off', {
        provider: this.provider.name,
        statusCode,
        retryAfterSeconds,
        rateLimitRemaining: this.rateLimitRemaining,
        consecutiveFailures: this.consecutiveFailures,
        nextRetryInMs: backoffMs,
        cachedAircraft: this.cache.size(),
        error: message,
      });

      this.scheduleNext(backoffMs);
    } finally {
      this.inFlight = false;
    }
  }
}
