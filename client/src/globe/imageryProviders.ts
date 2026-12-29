import {
  ArcGisMapServerImageryProvider,
  Credit,
  OpenStreetMapImageryProvider,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  buildModuleUrl,
  type ImageryProvider,
} from 'cesium';
import type { ImageryLayerId } from '@flight-trace/shared';
import type { ImageryLayerDefinition } from '@/types/globe';

/**
 * Free / open-access imagery providers with explicit attribution.
 * No paid keys are assumed; commercial production deployments should verify
 * each provider's license and usage policy.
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
    description: 'CARTO Dark Matter',
    attribution: '© OpenStreetMap contributors © CARTO',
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
  return IMAGERY_LAYERS.find((layer) => layer.id === id) ?? IMAGERY_LAYERS[0]!;
}

export async function createImageryProvider(id: ImageryLayerId): Promise<ImageryProvider> {
  switch (id) {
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
      return new UrlTemplateImageryProvider({
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        subdomains: ['a', 'b', 'c', 'd'],
        minimumLevel: 0,
        maximumLevel: 19,
        credit: new Credit(
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
        ),
      });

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
