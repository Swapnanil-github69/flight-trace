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
 * Imagery provider catalog exposed in the layer switcher:
 * - `satellite` (Esri World Imagery)
 * - `dark` (Esri Dark Gray Canvas + borders reference overlay)
 * - `street` (OpenStreetMap)
 *
 * `ion-world` and `offline` remain supported internally by `createImageryProvider`
 * for error fallback only.
 */
export const IMAGERY_LAYERS: ImageryLayerDefinition[] = [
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
    description: 'Dark map with country borders',
    attribution: 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors',
    requiresNetwork: true,
  },
  {
    id: 'street',
    label: 'Street',
    description: 'OpenStreetMap',
    attribution: '© OpenStreetMap contributors',
    requiresNetwork: true,
  },
];

export function getImageryLayerDefinition(id: ImageryLayerId): ImageryLayerDefinition {
  return IMAGERY_LAYERS.find((layer) => layer.id === id) ?? IMAGERY_LAYERS[0]!;
}

export async function createDarkRadarReferenceProvider(): Promise<ImageryProvider> {
  return ArcGisMapServerImageryProvider.fromUrl(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer',
    {
      credit: new Credit(
        'Borders & Labels © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a>',
      ),
    },
  );
}

export async function createImageryProvider(
  id: ImageryLayerId,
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
      return ArcGisMapServerImageryProvider.fromUrl(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer',
        {
          credit: new Credit(
            'Tiles © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> — Esri, HERE, Garmin, © OpenStreetMap contributors',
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
