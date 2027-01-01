import type { AircraftState, FlightTrailPoint } from '@flight-trace/shared';

export type AircraftMovementStatus = 'moving' | 'waiting' | 'stale' | 'stationary';

export interface PositionSample {
  lat: number;
  lon: number;
  alt: number;
  heading: number;
  hasHeading: boolean;
  timestampMs: number;
}

export interface InterpolatedPose {
  samples: PositionSample[];
  curLat: number;
  curLon: number;
  curAlt: number;
  curHeading: number;
  hasHeading: boolean;
  pitchDegrees: number;
  onGround: boolean;
  lastContactMs: number;
  latestSampleTimestampMs: number;
  movementStatus: AircraftMovementStatus;
  /** Segment interpolation state (recomputed strictly from real observed deltas). */
  segFromLat: number;
  segFromLon: number;
  segFromAlt: number;
  segFromHeading: number;
  segToLat: number;
  segToLon: number;
  segToAlt: number;
  segToHeading: number;
  segStartPerfMs: number;
  segDurationMs: number;
  animating: boolean;
}

const DEFAULT_POLL_INTERVAL_MS = 90_000;
const MIN_DURATION_MS = 12_000;
const MAX_DURATION_MS = 150_000;
const MAX_BUFFER_SAMPLES = 12;
const SNAP_DISTANCE_DEG = 2.0;
const HEADING_JITTER_DEADBAND_DEG = 0.3;

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  let delta = (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  if (delta < -180) delta += 360;
  return delta;
}

export function shortestLonDelta(fromLon: number, toLon: number): number {
  let delta = toLon - fromLon;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta;
}

export function normalizeLon(lon: number): number {
  if (lon > 180) return lon - 360;
  if (lon < -180) return lon + 360;
  return lon;
}

export function resolveDisplayAltitude(aircraft: AircraftState): number {
  if (aircraft.onGround) return 20;
  const alt = aircraft.geometricAltitudeMeters ?? aircraft.barometricAltitudeMeters;
  if (alt === null || !Number.isFinite(alt)) return 0;
  return Math.max(20, alt);
}

export function resolvePitchDegrees(aircraft: AircraftState): number {
  if (aircraft.onGround) return 0;
  const vr = aircraft.verticalRateMps;
  const gs = aircraft.groundSpeedMps;
  if (vr === null || gs === null || gs < 25) return 0;
  const rawDeg = (Math.atan2(vr, gs) * 180) / Math.PI;
  return Math.max(-15, Math.min(15, rawDeg));
}

/**
 * Timestamped multi-sample position interpolator.
 *
 * - Maintains a bounded buffer of real observed positions per aircraft (`samples`).
 * - Strictly rejects older/duplicate timestamps so stale snapshots never overwrite newer data.
 * - Uses actual observed segment duration (with a small +10% tolerance for irregular
 *   OpenSky network latency) so aircraft glide seamlessly across poll boundaries
 *   instead of freezing prematurely at the end of every cycle.
 * - Never extrapolates infinitely: stops cleanly and marks `waiting` or `stale`
 *   when genuine updates stop arriving.
 */
export class AircraftPositionInterpolationService {
  private pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
  private staleThresholdMs = Math.max(DEFAULT_POLL_INTERVAL_MS * 2.5, 180_000);

  public setPollIntervalMs(pollIntervalMs: number): void {
    if (!Number.isFinite(pollIntervalMs) || pollIntervalMs <= 0) return;
    this.pollIntervalMs = Math.max(MIN_DURATION_MS, Math.min(MAX_DURATION_MS, pollIntervalMs));
    this.staleThresholdMs = Math.max(this.pollIntervalMs * 2.5, 180_000);
  }

  public getStaleThresholdMs(): number {
    return this.staleThresholdMs;
  }

  public createPose(
    aircraft: AircraftState,
    nowPerfMs: number,
    nowEpochMs: number,
    previousPoint?: FlightTrailPoint,
  ): InterpolatedPose {
    const lat = aircraft.latitude!;
    const lon = aircraft.longitude!;
    const alt = resolveDisplayAltitude(aircraft);
    const hasHeading = aircraft.headingDegrees !== null;
    const heading = aircraft.headingDegrees ?? 0;
    const ts = aircraft.positionUpdatedMs ?? aircraft.lastContactMs;

    const currentSample: PositionSample = { lat, lon, alt, heading, hasHeading, timestampMs: ts };
    const samples: PositionSample[] = [];
    const isStale = nowEpochMs - aircraft.lastContactMs > this.staleThresholdMs;

    const canSeedFromPrevious =
      Boolean(previousPoint) &&
      !isStale &&
      previousPoint!.timestampMs < ts &&
      Math.abs(lat - previousPoint!.lat) <= SNAP_DISTANCE_DEG &&
      Math.abs(shortestLonDelta(previousPoint!.lon, lon)) <= SNAP_DISTANCE_DEG &&
      (Math.abs(lat - previousPoint!.lat) > 1e-6 || Math.abs(lon - previousPoint!.lon) > 1e-6);

    if (canSeedFromPrevious && previousPoint) {
      samples.push({
        lat: previousPoint.lat,
        lon: previousPoint.lon,
        alt: previousPoint.altMeters,
        heading,
        hasHeading,
        timestampMs: previousPoint.timestampMs,
      });
    }
    samples.push(currentSample);

    const pose: InterpolatedPose = {
      samples,
      curLat: canSeedFromPrevious ? previousPoint!.lat : lat,
      curLon: canSeedFromPrevious ? previousPoint!.lon : lon,
      curAlt: canSeedFromPrevious ? previousPoint!.altMeters : alt,
      curHeading: heading,
      hasHeading,
      pitchDegrees: resolvePitchDegrees(aircraft),
      onGround: aircraft.onGround,
      lastContactMs: aircraft.lastContactMs,
      latestSampleTimestampMs: ts,
      movementStatus: isStale ? 'stale' : canSeedFromPrevious ? 'moving' : 'waiting',
      segFromLat: canSeedFromPrevious ? previousPoint!.lat : lat,
      segFromLon: canSeedFromPrevious ? previousPoint!.lon : lon,
      segFromAlt: canSeedFromPrevious ? previousPoint!.altMeters : alt,
      segFromHeading: heading,
      segToLat: lat,
      segToLon: lon,
      segToAlt: alt,
      segToHeading: heading,
      segStartPerfMs: nowPerfMs,
      segDurationMs: canSeedFromPrevious ? this.computeSegmentDurationMs(previousPoint!.timestampMs, ts) : 0,
      animating: canSeedFromPrevious,
    };

    return pose;
  }

  public updatePose(
    pose: InterpolatedPose,
    aircraft: AircraftState,
    nowPerfMs: number,
    nowEpochMs: number,
    interpolate: boolean,
  ): boolean {
    const incomingTs = aircraft.positionUpdatedMs ?? aircraft.lastContactMs;
    const isStale = nowEpochMs - aircraft.lastContactMs > this.staleThresholdMs;

    // Never allow an older observation to overwrite newer telemetry.
    if (incomingTs < pose.latestSampleTimestampMs && aircraft.lastContactMs < pose.lastContactMs) {
      return false;
    }

    const lat = aircraft.latitude!;
    const lon = aircraft.longitude!;
    const alt = resolveDisplayAltitude(aircraft);
    const hasHeading = aircraft.headingDegrees !== null;
    const incomingHeading = aircraft.headingDegrees ?? pose.segToHeading;
    const heading =
      hasHeading &&
      Math.abs(shortestAngleDelta(pose.segToHeading, incomingHeading)) < HEADING_JITTER_DEADBAND_DEG
        ? pose.segToHeading
        : incomingHeading;

    pose.hasHeading = hasHeading;
    pose.onGround = aircraft.onGround;
    pose.pitchDegrees = resolvePitchDegrees(aircraft);
    pose.lastContactMs = Math.max(pose.lastContactMs, aircraft.lastContactMs);

    if (isStale) {
      pose.movementStatus = 'stale';
      pose.animating = false;
      return true;
    }

    const lastSample = pose.samples[pose.samples.length - 1];
    const isNewerSample = !lastSample || incomingTs > lastSample.timestampMs;
    const moved =
      !lastSample ||
      Math.abs(lat - lastSample.lat) > 1e-6 ||
      Math.abs(lon - lastSample.lon) > 1e-6 ||
      Math.abs(alt - lastSample.alt) > 0.5;

    if (!isNewerSample && !moved) {
      // Same observation repeated — keep current animation running if still in progress.
      return false;
    }

    const nextSample: PositionSample = {
      lat,
      lon,
      alt,
      heading,
      hasHeading,
      timestampMs: Math.max(incomingTs, lastSample?.timestampMs ?? incomingTs),
    };
    pose.samples.push(nextSample);
    if (pose.samples.length > MAX_BUFFER_SAMPLES) {
      pose.samples.shift();
    }
    pose.latestSampleTimestampMs = nextSample.timestampMs;

    const largeJump =
      Math.abs(lat - pose.curLat) > SNAP_DISTANCE_DEG ||
      Math.abs(shortestLonDelta(pose.curLon, lon)) > SNAP_DISTANCE_DEG;

    if (!interpolate || largeJump) {
      pose.curLat = lat;
      pose.curLon = lon;
      pose.curAlt = alt;
      pose.curHeading = heading;
      pose.segFromLat = lat;
      pose.segFromLon = lon;
      pose.segFromAlt = alt;
      pose.segFromHeading = heading;
      pose.segToLat = lat;
      pose.segToLon = lon;
      pose.segToAlt = alt;
      pose.segToHeading = heading;
      pose.animating = false;
      pose.movementStatus = 'waiting';
      return true;
    }

    if (!moved) {
      pose.animating = false;
      pose.movementStatus = aircraft.onGround || (aircraft.groundSpeedMps ?? 0) < 5 ? 'stationary' : 'waiting';
      return true;
    }

    // Start smoothly from the current rendered position to the new real observation.
    pose.segFromLat = pose.curLat;
    pose.segFromLon = pose.curLon;
    pose.segFromAlt = pose.curAlt;
    pose.segFromHeading = pose.curHeading;
    pose.segToLat = lat;
    pose.segToLon = lon;
    pose.segToAlt = alt;
    pose.segToHeading = heading;
    pose.segStartPerfMs = nowPerfMs;
    pose.segDurationMs = this.computeSegmentDurationMs(
      lastSample?.timestampMs ?? incomingTs - this.pollIntervalMs,
      incomingTs,
    );
    pose.animating = true;
    pose.movementStatus = 'moving';
    return true;
  }

  private computeSegmentDurationMs(prevTimestampMs: number, nextTimestampMs: number): number {
    const rawDelta = nextTimestampMs - prevTimestampMs;
    const base =
      Number.isFinite(rawDelta) && rawDelta >= MIN_DURATION_MS && rawDelta <= MAX_DURATION_MS
        ? rawDelta
        : this.pollIntervalMs;
    // Small +10% cushion bridges irregular OpenSky poll latency smoothly without extrapolating.
    return Math.min(MAX_DURATION_MS, Math.round(base * 1.1));
  }

  public step(pose: InterpolatedPose, nowPerfMs: number, nowEpochMs: number): boolean {
    if (nowEpochMs - pose.lastContactMs > this.staleThresholdMs) {
      pose.movementStatus = 'stale';
      pose.animating = false;
      return false;
    }

    if (!pose.animating) {
      return false;
    }

    const rawT =
      pose.segDurationMs > 0
        ? Math.min(1, Math.max(0, (nowPerfMs - pose.segStartPerfMs) / pose.segDurationMs))
        : 1;

    pose.curLat = pose.segFromLat + (pose.segToLat - pose.segFromLat) * rawT;
    pose.curLon = normalizeLon(
      pose.segFromLon + shortestLonDelta(pose.segFromLon, pose.segToLon) * rawT,
    );
    pose.curAlt = pose.segFromAlt + (pose.segToAlt - pose.segFromAlt) * rawT;

    if (pose.hasHeading) {
      pose.curHeading =
        (pose.segFromHeading + shortestAngleDelta(pose.segFromHeading, pose.segToHeading) * rawT + 360) %
        360;
    }

    if (rawT >= 1) {
      pose.animating = false;
      pose.movementStatus = 'waiting';
      return false;
    }

    pose.movementStatus = 'moving';
    return true;
  }
}
