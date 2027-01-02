import {
  ArcGisMapServerImageryProvider,
  Credit,
  IonWorldImageryStyle,
  OpenStreetMapImageryProvider,
  TileMapServiceImageryProvider,
  buildModuleUrl,
  createWorldImageryAsync,
  type ImageryProvider,
} from 'cesium';
import type { ImageryLayerId } from '@flight-trace/shared';
import type { ImageryLayerDefinition } from '@/types/globe';

/**
 * Imagery provider catalog.
 * - `ion-world` (Cesium World Imagery, Asset 2) requires `VITE_CESIUM_ION_TOKEN`.
 * - Esri, CARTO, OpenStreetMap, and Offline NaturalEarthII do not require a Cesium ion token.
 */
export const IMAGERY_LAYERS: ImageryLayerDefinition[] = [
  {
    id: 'ion-world',
    label: 'Cesium World',
    description: 'Cesium ion Aerial',
    attribution: 'Cesium ion World Imagery (Bing Maps Aerial) — attribution rendered by CesiumJS',
    requiresNetwork: true,
    requiresIonToken: true,
  },
  {
    id: 'satellite',
    label: 'Satellite',
    description: 'Esri World Imagery',
    attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    requiresNetwork: true,
  },
  {
    id: 'dark',
    label: 'Dark Radar',
    description: 'Dark-graded satellite imagery',
    attribution: 'Tiles © Esri / Cesium ion — Source: Esri, Maxar, Earthstar Geographics',
    requiresNetwork: true,
  },
  {
    id: 'street',
    label: 'Street',
    description: 'OpenStreetMap',
    attribution: '© OpenStreetMap contributors',
    requiresNetwork: true,
  },
  {
    id: 'offline',
    label: 'Offline Atlas',
    description: 'Bundled NaturalEarthII',
    attribution: 'Natural Earth II (bundled locally with CesiumJS)',
    requiresNetwork: false,
  },
];

export function getImageryLayerDefinition(id: ImageryLayerId): ImageryLayerDefinition {
  return IMAGERY_LAYERS.find((layer) => layer.id === id) ?? IMAGERY_LAYERS[1]!;
}

export async function createImageryProvider(
  id: ImageryLayerId,
  hasIonToken = false,
): Promise<ImageryProvider> {
  switch (id) {
    case 'ion-world':
      return createWorldImageryAsync({
        style: IonWorldImageryStyle.AERIAL,
      });

    case 'satellite':
      return ArcGisMapServerImageryProvider.fromUrl(
        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
        {
          credit: new Credit(
            'Tiles © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> — Source: Esri, Maxar, Earthstar Geographics',
          ),
        },
      );

    case 'dark':
      // Use real photorealistic satellite imagery (color-graded darker by GlobeController)
      // instead of the flat stylized Dark Gray Canvas map.
      if (hasIonToken) {
        return createWorldImageryAsync({
          style: IonWorldImageryStyle.AERIAL,
        });
      }
      return ArcGisMapServerImageryProvider.fromUrl(
        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
        {
          credit: new Credit(
            'Tiles © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> — Source: Esri, Maxar, Earthstar Geographics',
          ),
        },
      );

    case 'street':
      return new OpenStreetMapImageryProvider({
        url: 'https://tile.openstreetmap.org/',
        credit: new Credit(
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        ),
      });

    case 'offline':
      return TileMapServiceImageryProvider.fromUrl(
        buildModuleUrl('Assets/Textures/NaturalEarthII'),
        {
          credit: new Credit('Natural Earth II (bundled offline basemap)'),
        },
      );
  }
}
