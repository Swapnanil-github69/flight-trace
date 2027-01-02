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
const COLOR_ORIGIN = Color.fromCssColorString('#cbd5e1');
const COLOR_ROUTE_REMAINING = Color.fromCssColorString('#fbbf24');
const COLOR_ROUTE_ORIGIN_LEG = Color.fromCssColorString('rgba(251, 191, 36, 0.68)');

function sampleGeodesic(
  fromLat: number,
  fromLon: number,
  fromAlt: number,
  toLat: number,
  toLon: number,
  toAlt: number,
  steps = 64,
): Cartesian3[] {
  const safeFromAlt = Math.max(fromAlt, 900);
  const safeToAlt = Math.max(toAlt, 900);
  const start = Cartographic.fromDegrees(fromLon, fromLat, safeFromAlt);
  const end = Cartographic.fromDegrees(toLon, toLat, safeToAlt);
  const geodesic = new EllipsoidGeodesic(start, end);
  // Subtle elevation arch keeps long-haul routes cleanly above terrain at all zoom levels.
  const archMeters = Math.min(24_000, Math.max(2_500, geodesic.surfaceDistance * 0.008));
  const positions: Cartesian3[] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const pt = geodesic.interpolateUsingFraction(f);
    const alt = safeFromAlt + (safeToAlt - safeFromAlt) * f + Math.sin(f * Math.PI) * archMeters;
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
        font: '600 11px "Josefin Sans", sans-serif',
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
            900,
            aircraftLat,
            aircraftLon,
            aircraftAlt,
            48,
          ),
          width: 2.5,
          material: Material.fromType('PolylineDash', {
            color: COLOR_ROUTE_ORIGIN_LEG,
            gapColor: Color.TRANSPARENT,
            dashLength: 20,
            dashPattern: 0xff00,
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
            900,
            64,
          ),
          width: 3,
          material: Material.fromType('PolylineDash', {
            color: COLOR_ROUTE_REMAINING,
            gapColor: Color.TRANSPARENT,
            dashLength: 22,
            dashPattern: 0xff00,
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
