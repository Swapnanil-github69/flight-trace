export interface AircraftModelDefinition {
  key: string;
  url: string;
  displayName: string;
  /** Exact runtime scale derived from inspecting GLB vertex bounds vs real wingspan. */
  scale: number;
  /**
   * Local glTF axis convention of the asset (verified from binary vertex bounds).
   * Cesium's `Model.fromGltfAsync` defaults to `forwardAxis: Axis.Z`, which
   * silently rotates `+X`-forward models 90° sideways unless passed explicitly.
   */
  upAxis: 'Y' | 'Z';
  forwardAxis: 'X' | 'Z';
  /**
   * Offset added to aviation heading (clockwise from North) to align the GLB's
   * forward axis with Cesium's ENU frame (+X = East at heading 0 -> -90° offset).
   */
  headingOffsetDegrees: number;
  minimumPixelSize: number;
  maximumScale: number;
  /** True when the asset is a generic fallback rather than an exact airframe match. */
  isFallback: boolean;
  /** License identifier for transparency and redistribution compliance. */
  license: string;
}

const MODELS: Record<string, AircraftModelDefinition> = {
  'airbus-a380': {
    key: 'airbus-a380',
    url: '/models/aircraft/airbus-a380.glb',
    displayName: 'Airbus A380',
    // Raw GLB wingspan is ~191.5 units; real A380 wingspan is 79.8 m -> scale 0.417.
    scale: 0.417,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 56,
    maximumScale: 4500,
    isFallback: false,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
  'airbus-a350': {
    key: 'airbus-a350',
    url: '/models/aircraft/airbus-a350.glb',
    displayName: 'Airbus A350',
    // Raw GLB wingspan is ~67.5 units; real A350 wingspan is 64.8 m -> scale 0.96.
    scale: 0.96,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 52,
    maximumScale: 4200,
    isFallback: false,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
  'airbus-a320': {
    key: 'airbus-a320',
    url: '/models/aircraft/airbus-a320.glb',
    displayName: 'Airbus A320 family',
    // Raw GLB wingspan is ~35.5 units; real A320 wingspan is 35.8 m -> scale 1.0.
    scale: 1.0,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 44,
    maximumScale: 3500,
    isFallback: false,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
  'boeing-737': {
    key: 'boeing-737',
    url: '/models/aircraft/boeing-737.glb',
    displayName: 'Boeing 737 family',
    // Raw GLB wingspan is ~35.7 units; real B737 NG/MAX wingspan is 35.8 m -> scale 1.0.
    scale: 1.0,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 44,
    maximumScale: 3500,
    isFallback: false,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
  'boeing-787': {
    key: 'boeing-787',
    url: '/models/aircraft/boeing-787.glb',
    displayName: 'Boeing 787 Dreamliner',
    // Raw GLB wingspan is ~58.0 units; real B787 wingspan is 60.1 m -> scale 1.036.
    scale: 1.036,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 50,
    maximumScale: 4000,
    isFallback: false,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
  generic: {
    key: 'generic',
    url: '/models/aircraft/generic-aircraft.glb',
    displayName: 'Generic jet (fallback)',
    scale: 1.0,
    upAxis: 'Y',
    forwardAxis: 'X',
    headingOffsetDegrees: -90,
    minimumPixelSize: 42,
    maximumScale: 3200,
    isFallback: true,
    license: 'CC BY 4.0 (amvlab/aircraft-models)',
  },
};

/**
 * Maps official ICAO aircraft type designators (Doc 8643) to registered GLB assets.
 * Types without a dedicated licensed model (e.g. B777, B747) honestly resolve to
 * the generic fallback (`isFallback: true`) rather than misrepresenting the airframe.
 */
const ICAO_TYPE_TO_MODEL_KEY: Record<string, string> = {
  // Airbus A380
  A388: 'airbus-a380',
  A380: 'airbus-a380',

  // Airbus A350 family
  A359: 'airbus-a350',
  A35K: 'airbus-a350',
  A350: 'airbus-a350',

  // Airbus A320ceo / A320neo family
  A318: 'airbus-a320',
  A319: 'airbus-a320',
  A320: 'airbus-a320',
  A321: 'airbus-a320',
  A19N: 'airbus-a320',
  A20N: 'airbus-a320',
  A21N: 'airbus-a320',

  // Boeing 737 Classic / NG / MAX family
  B733: 'boeing-737',
  B734: 'boeing-737',
  B735: 'boeing-737',
  B736: 'boeing-737',
  B737: 'boeing-737',
  B738: 'boeing-737',
  B739: 'boeing-737',
  B37M: 'boeing-737',
  B38M: 'boeing-737',
  B39M: 'boeing-737',
  B3XM: 'boeing-737',

  // Boeing 787 Dreamliner family
  B788: 'boeing-787',
  B789: 'boeing-787',
  B78X: 'boeing-787',
};

export function resolveAircraftModel(icaoTypeCode: string | null | undefined): AircraftModelDefinition {
  if (!icaoTypeCode) {
    return MODELS.generic!;
  }
  const normalized = icaoTypeCode.trim().toUpperCase();
  const key = ICAO_TYPE_TO_MODEL_KEY[normalized];
  if (key && MODELS[key]) {
    return MODELS[key]!;
  }
  return MODELS.generic!;
}

export function getRegisteredModels(): AircraftModelDefinition[] {
  return Object.values(MODELS);
}
