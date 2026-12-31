import {
  Cartesian2,
  Cartesian3,
  Color,
  EllipsoidGeodesic,
  Cartographic,
  LabelCollection,
  LabelStyle,
  Material,
  PointPrimitiveCollection,
  PolylineCollection,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import type { AirportInfo, FlightRouteInfo } from '@flight-trace/shared';

const COLOR_DESTINATION = Color.fromCssColorString('#f59e0b');
const COLOR_ORIGIN = Color.fromCssColorString('#94a3b8');
const COLOR_ROUTE_REMAINING = Color.fromCssColorString('#f59e0b');
const COLOR_ROUTE_ORIGIN_LEG = Color.fromCssColorString('rgba(245, 158, 11, 0.32)');

function sampleGeodesic(
  fromLat: number,
  fromLon: number,
  fromAlt: number,
  toLat: number,
  toLon: number,
  toAlt: number,
  steps = 48,
): Cartesian3[] {
  const start = Cartographic.fromDegrees(fromLon, fromLat, fromAlt);
  const end = Cartographic.fromDegrees(toLon, toLat, toAlt);
  const geodesic = new EllipsoidGeodesic(start, end);
  const positions: Cartesian3[] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const pt = geodesic.interpolateUsingFraction(f);
    const alt = fromAlt + (toAlt - fromAlt) * f;
    positions.push(Cartesian3.fromRadians(pt.longitude, pt.latitude, alt));
  }
  return positions;
}

/**
 * Renders verified planned flight route visually distinct from the actual
 * observed cyan dotted trail:
 * - Remaining leg (aircraft -> destination): amber dashed geodesic curve.
 * - Origin leg (origin -> aircraft): subtle translucent amber context line.
 * - Crisp airport markers and IATA/ICAO labels.
 *
 * Never renders anything when route/destination data is unavailable.
 */
export class FlightRouteService {
  private readonly viewer: Viewer;
  private readonly polylines: PolylineCollection;
  private readonly points: PointPrimitiveCollection;
  private readonly labels: LabelCollection;
  private visible = true;
  private currentRoute: FlightRouteInfo | null = null;
  private destroyed = false;

  constructor(viewer: Viewer) {
    this.viewer = viewer;
    this.polylines = viewer.scene.primitives.add(new PolylineCollection());
    this.points = viewer.scene.primitives.add(new PointPrimitiveCollection());
    this.labels = viewer.scene.primitives.add(new LabelCollection());
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.polylines.show = visible;
    this.points.show = visible;
    this.labels.show = visible;
    this.viewer.scene.requestRender();
  }

  public update(
    route: FlightRouteInfo | null,
    aircraftLat: number | null,
    aircraftLon: number | null,
    aircraftAlt: number,
  ): void {
    if (this.destroyed) return;
    this.currentRoute = route;
    this.polylines.removeAll();
    this.points.removeAll();
    this.labels.removeAll();

    this.polylines.show = this.visible;
    this.points.show = this.visible;
    this.labels.show = this.visible;

    if (!this.visible || !route || route.unavailable) {
      this.viewer.scene.requestRender();
      return;
    }

    const addAirport = (airport: AirportInfo, color: Color, prefix: string) => {
      if (airport.latitude === null || airport.longitude === null) return;
      const pos = Cartesian3.fromDegrees(airport.longitude, airport.latitude, 150);
      this.points.add({
        position: pos,
        color,
        pixelSize: 9,
        outlineColor: Color.fromCssColorString('#04070e'),
        outlineWidth: 2,
      });
      const code = airport.iata ?? airport.icao ?? '';
      this.labels.add({
        position: pos,
        text: `${prefix}: ${code}`,
        font: '600 11px ui-monospace, SFMono-Regular, Menlo, monospace',
        fillColor: Color.WHITE,
        outlineColor: Color.fromCssColorString('#04070e'),
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: VerticalOrigin.BOTTOM,
        pixelOffset: new Cartesian2(0, -12),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      });
    };

    if (route.origin) {
      addAirport(route.origin, COLOR_ORIGIN, 'DEP');
      if (
        aircraftLat !== null &&
        aircraftLon !== null &&
        route.origin.latitude !== null &&
        route.origin.longitude !== null
      ) {
        this.polylines.add({
          positions: sampleGeodesic(
            route.origin.latitude,
            route.origin.longitude,
            200,
            aircraftLat,
            aircraftLon,
            aircraftAlt,
            32,
          ),
          width: 2,
          material: Material.fromType('PolylineDash', {
            color: COLOR_ROUTE_ORIGIN_LEG,
            gapColor: Color.TRANSPARENT,
            dashLength: 12,
          }),
        });
      }
    }

    if (route.destination) {
      addAirport(route.destination, COLOR_DESTINATION, 'ARR');
      if (
        aircraftLat !== null &&
        aircraftLon !== null &&
        route.destination.latitude !== null &&
        route.destination.longitude !== null
      ) {
        this.polylines.add({
          positions: sampleGeodesic(
            aircraftLat,
            aircraftLon,
            aircraftAlt,
            route.destination.latitude,
            route.destination.longitude,
            200,
            48,
          ),
          width: 2.5,
          material: Material.fromType('PolylineDash', {
            color: COLOR_ROUTE_REMAINING,
            gapColor: Color.TRANSPARENT,
            dashLength: 16,
          }),
        });
      }
    }

    this.viewer.scene.requestRender();
  }

  public getCurrentRoute(): FlightRouteInfo | null {
    return this.currentRoute;
  }

  public clear(): void {
    if (this.destroyed) return;
    this.currentRoute = null;
    this.polylines.removeAll();
    this.points.removeAll();
    this.labels.removeAll();
    this.viewer.scene.requestRender();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.viewer.scene.primitives.remove(this.polylines);
    this.viewer.scene.primitives.remove(this.points);
    this.viewer.scene.primitives.remove(this.labels);
  }
}
