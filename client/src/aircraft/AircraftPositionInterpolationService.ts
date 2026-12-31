import type { AircraftState } from '@flight-trace/shared';

export interface InterpolatedPose {
  fromLat: number;
  fromLon: number;
  fromAlt: number;
  fromHeading: number;
  toLat: number;
  toLon: number;
  toAlt: number;
  toHeading: number;
  curLat: number;
  curLon: number;
  curAlt: number;
  curHeading: number;
  hasHeading: boolean;
  pitchDegrees: number;
  onGround: boolean;
  lastContactMs: number;
  isStale: boolean;
  startTimeMs: number;
  durationMs: number;
  animating: boolean;
}

const DEFAULT_INTERPOLATION_MS = 90_000;
const MIN_INTERPOLATION_MS = 12_000;
const MAX_INTERPOLATION_MS = 120_000;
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
 * Time-based position/altitude/heading interpolator synchronized to the actual
 * backend OpenSky polling interval so aircraft move smoothly across the entire
 * interval between real telemetry updates (never freezing after 10s, and never
 * extrapolating indefinitely when telemetry goes stale).
 */
export class AircraftPositionInterpolationService {
  private interpolationDurationMs = DEFAULT_INTERPOLATION_MS;
  private staleThresholdMs = Math.max(DEFAULT_INTERPOLATION_MS * 2.5, 180_000);

  public setPollIntervalMs(pollIntervalMs: number): void {
    if (!Number.isFinite(pollIntervalMs) || pollIntervalMs <= 0) return;
    this.interpolationDurationMs = Math.max(
      MIN_INTERPOLATION_MS,
      Math.min(MAX_INTERPOLATION_MS, pollIntervalMs),
    );
    this.staleThresholdMs = Math.max(this.interpolationDurationMs * 2.5, 180_000);
  }

  public getStaleThresholdMs(): number {
    return this.staleThresholdMs;
  }

  public createPose(aircraft: AircraftState, nowPerfMs: number, nowEpochMs: number): InterpolatedPose {
    const lat = aircraft.latitude!;
    const lon = aircraft.longitude!;
    const alt = resolveDisplayAltitude(aircraft);
    const hasHeading = aircraft.headingDegrees !== null;
    const heading = aircraft.headingDegrees ?? 0;

    return {
      fromLat: lat,
      fromLon: lon,
      fromAlt: alt,
      fromHeading: heading,
      toLat: lat,
      toLon: lon,
      toAlt: alt,
      toHeading: heading,
      curLat: lat,
      curLon: lon,
      curAlt: alt,
      curHeading: heading,
      hasHeading,
      pitchDegrees: resolvePitchDegrees(aircraft),
      onGround: aircraft.onGround,
      lastContactMs: aircraft.lastContactMs,
      isStale: nowEpochMs - aircraft.lastContactMs > this.staleThresholdMs,
      startTimeMs: nowPerfMs,
      durationMs: 0,
      animating: false,
    };
  }

  public updatePose(
    pose: InterpolatedPose,
    aircraft: AircraftState,
    nowPerfMs: number,
    nowEpochMs: number,
    interpolate: boolean,
  ): void {
    const lat = aircraft.latitude!;
    const lon = aircraft.longitude!;
    const alt = resolveDisplayAltitude(aircraft);
    const hasHeading = aircraft.headingDegrees !== null;
    const incomingHeading = aircraft.headingDegrees ?? pose.toHeading;
    const heading =
      hasHeading && Math.abs(shortestAngleDelta(pose.toHeading, incomingHeading)) < HEADING_JITTER_DEADBAND_DEG
        ? pose.toHeading
        : incomingHeading;

    pose.hasHeading = hasHeading;
    pose.onGround = aircraft.onGround;
    pose.pitchDegrees = resolvePitchDegrees(aircraft);
    pose.lastContactMs = aircraft.lastContactMs;
    pose.isStale = nowEpochMs - aircraft.lastContactMs > this.staleThresholdMs;

    const largeJump =
      Math.abs(lat - pose.curLat) > SNAP_DISTANCE_DEG ||
      Math.abs(shortestLonDelta(pose.curLon, lon)) > SNAP_DISTANCE_DEG;
    const moved =
      Math.abs(lat - pose.curLat) > 1e-6 ||
      Math.abs(lon - pose.curLon) > 1e-6 ||
      Math.abs(alt - pose.curAlt) > 0.5 ||
      (hasHeading && Math.abs(shortestAngleDelta(pose.curHeading, heading)) >= HEADING_JITTER_DEADBAND_DEG);

    // Halt motion cleanly if telemetry is stale or the aircraft did not move.
    if (!interpolate || largeJump || pose.isStale || !moved) {
      pose.fromLat = lat;
      pose.fromLon = lon;
      pose.fromAlt = alt;
      pose.fromHeading = heading;
      pose.toLat = lat;
      pose.toLon = lon;
      pose.toAlt = alt;
      pose.toHeading = heading;
      pose.curLat = lat;
      pose.curLon = lon;
      pose.curAlt = alt;
      pose.curHeading = heading;
      pose.animating = false;
      return;
    }

    pose.fromLat = pose.curLat;
    pose.fromLon = pose.curLon;
    pose.fromAlt = pose.curAlt;
    pose.fromHeading = pose.curHeading;
    pose.toLat = lat;
    pose.toLon = lon;
    pose.toAlt = alt;
    pose.toHeading = heading;
    pose.startTimeMs = nowPerfMs;
    pose.durationMs = this.interpolationDurationMs;
    pose.animating = true;
  }

  public step(pose: InterpolatedPose, nowPerfMs: number): boolean {
    if (!pose.animating || pose.isStale) {
      pose.animating = false;
      return false;
    }

    const rawT = pose.durationMs > 0 ? Math.min(1, (nowPerfMs - pose.startTimeMs) / pose.durationMs) : 1;
    // Constant-velocity linear interpolation matches real cruising flight naturally.
    pose.curLat = pose.fromLat + (pose.toLat - pose.fromLat) * rawT;
    pose.curLon = normalizeLon(pose.fromLon + shortestLonDelta(pose.fromLon, pose.toLon) * rawT);
    pose.curAlt = pose.fromAlt + (pose.toAlt - pose.fromAlt) * rawT;

    if (pose.hasHeading) {
      pose.curHeading =
        (pose.fromHeading + shortestAngleDelta(pose.fromHeading, pose.toHeading) * rawT + 360) % 360;
    }

    if (rawT >= 1) {
      pose.animating = false;
      return false;
    }
    return true;
  }
}
