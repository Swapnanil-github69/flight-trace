export type ImageryLayerId = 'ion-world' | 'satellite' | 'dark' | 'street' | 'offline';

export type TerrainMode = 'ellipsoid' | 'world';

export type CameraFollowMode = 'free' | 'behind' | 'side' | 'top' | '';

export interface CameraTelemetry {
  latitude: number;
  longitude: number;
  altitudeMeters: number;
  headingDegrees: number;
  pitchDegrees: number;
}
