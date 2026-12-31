import type { ImageryLayerId } from '@flight-trace/shared';

export interface ImageryLayerDefinition {
  id: ImageryLayerId;
  label: string;
  description: string;
  attribution: string;
  requiresNetwork: boolean;
  requiresIonToken?: boolean;
}

export interface CameraPreset {
  id: string;
  label: string;
  region: string;
  longitude: number;
  latitude: number;
  altitudeMeters: number;
  headingDegrees: number;
  pitchDegrees: number;
}
