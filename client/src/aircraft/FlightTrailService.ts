import {
  Cartesian3,
  Color,
  Material,
  PolylineCollection,
  type Viewer,
} from 'cesium';
import type { FlightTrailPoint } from '@flight-trace/shared';

const MAX_TRAIL_POINTS = 60;
const GAP_TIME_MS = 12 * 60_000;
const GAP_DISTANCE_DEG = 3.0;
const COLOR_TRAIL = Color.fromCssColorString('#22d3ee');

/**
 * Renders the selected aircraft's actual observed chronological flight trail
 * as a dotted/dashed cyan line. Splits segments cleanly on telemetry gaps or
 * antimeridian jumps so zero misleading straight lines are drawn.
 */
export class FlightTrailService {
  private readonly viewer: Viewer;
  private readonly polylines: PolylineCollection;
  private points: FlightTrailPoint[] = [];
  private activeIcao24: string | null = null;
  private visible = true;
  private destroyed = false;

  constructor(viewer: Viewer) {
    this.viewer = viewer;
    this.polylines = viewer.scene.primitives.add(new PolylineCollection());
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.polylines.show = visible;
    this.viewer.scene.requestRender();
  }

  public setTrail(icao24: string | null, points: FlightTrailPoint[], currentPos?: FlightTrailPoint): void {
    if (this.destroyed) return;
    this.activeIcao24 = icao24 ? icao24.toLowerCase() : null;
    this.points = points.slice(-MAX_TRAIL_POINTS);
    if (currentPos) {
      this.appendPointInternal(currentPos);
    }
    this.rebuild();
  }

  public appendPoint(icao24: string, point: FlightTrailPoint): void {
    if (this.destroyed || !this.activeIcao24 || this.activeIcao24 !== icao24.toLowerCase()) return;
    if (this.appendPointInternal(point)) {
      this.rebuild();
    }
  }

  public clear(): void {
    if (this.destroyed) return;
    this.activeIcao24 = null;
    this.points = [];
    this.polylines.removeAll();
    this.viewer.scene.requestRender();
  }

  private appendPointInternal(point: FlightTrailPoint): boolean {
    const last = this.points[this.points.length - 1];
    if (last) {
      const moved =
        Math.abs(point.lat - last.lat) >= 0.001 || Math.abs(point.lon - last.lon) >= 0.001;
      if (!moved || point.timestampMs < last.timestampMs) {
        return false;
      }
    }
    this.points.push(point);
    if (this.points.length > MAX_TRAIL_POINTS) {
      this.points.shift();
    }
    return true;
  }

  private rebuild(): void {
    this.polylines.removeAll();
    this.polylines.show = this.visible;

    if (!this.visible || this.points.length < 2) {
      this.viewer.scene.requestRender();
      return;
    }

    const segments: FlightTrailPoint[][] = [];
    let currentSegment: FlightTrailPoint[] = [this.points[0]!];

    for (let i = 1; i < this.points.length; i++) {
      const prev = this.points[i - 1]!;
      const curr = this.points[i]!;
      const timeGap = curr.timestampMs - prev.timestampMs > GAP_TIME_MS;
      const spatialGap =
        Math.abs(curr.lat - prev.lat) > GAP_DISTANCE_DEG ||
        Math.abs(curr.lon - prev.lon) > GAP_DISTANCE_DEG;

      if (timeGap || spatialGap) {
        if (currentSegment.length >= 2) {
          segments.push(currentSegment);
        }
        currentSegment = [curr];
      } else {
        currentSegment.push(curr);
      }
    }
    if (currentSegment.length >= 2) {
      segments.push(currentSegment);
    }

    for (const seg of segments) {
      const positions: Cartesian3[] = [];
      for (let i = 0; i < seg.length; i++) {
        const curr = seg[i]!;
        const currAlt = Math.max(curr.altMeters, 400);
        if (i > 0) {
          const prev = seg[i - 1]!;
          const prevAlt = Math.max(prev.altMeters, 400);
          // Subdivide longer chords so the trail follows Earth's curvature above terrain.
          const span = Math.hypot(curr.lat - prev.lat, curr.lon - prev.lon);
          const extraSteps = span > 0.6 ? Math.min(8, Math.ceil(span / 0.45)) : 0;
          for (let s = 1; s < extraSteps; s++) {
            const f = s / extraSteps;
            positions.push(
              Cartesian3.fromDegrees(
                prev.lon + (curr.lon - prev.lon) * f,
                prev.lat + (curr.lat - prev.lat) * f,
                prevAlt + (currAlt - prevAlt) * f,
              ),
            );
          }
        }
        positions.push(Cartesian3.fromDegrees(curr.lon, curr.lat, currAlt));
      }

      this.polylines.add({
        positions,
        width: 3.5,
        material: Material.fromType('PolylineDash', {
          color: COLOR_TRAIL,
          gapColor: Color.TRANSPARENT,
          dashLength: 20,
          dashPattern: 0xf800,
        }),
      });
    }

    this.viewer.scene.requestRender();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.viewer.scene.primitives.remove(this.polylines);
  }
}
