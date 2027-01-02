export type LonLat = readonly [number, number];

export interface AirportHub {
  icao: string;
  iata: string;
  city: string;
  lat: number;
  lon: number;
  region: string;
  accent: 'cyan' | 'amber' | 'slate';
}

export interface GreatCircleCorridor {
  from: string;
  to: string;
  color: 'cyan' | 'blue' | 'amber';
  phase: number;
  speed: number;
}

/** Real-world WGS-84 coordinates for major international aviation hubs. */
export const AIRPORT_HUBS: readonly AirportHub[] = [
  { icao: 'EGLL', iata: 'LHR', city: 'London', lat: 51.47, lon: -0.4543, region: 'Europe', accent: 'cyan' },
  { icao: 'LFPG', iata: 'CDG', city: 'Paris', lat: 49.0097, lon: 2.5479, region: 'Europe', accent: 'cyan' },
  { icao: 'EDDF', iata: 'FRA', city: 'Frankfurt', lat: 50.0379, lon: 8.5622, region: 'Europe', accent: 'cyan' },
  { icao: 'OMDB', iata: 'DXB', city: 'Dubai', lat: 25.2532, lon: 55.3657, region: 'Middle East', accent: 'amber' },
  { icao: 'VIDP', iata: 'DEL', city: 'New Delhi', lat: 28.5562, lon: 77.1, region: 'South Asia', accent: 'slate' },
  { icao: 'WSSS', iata: 'SIN', city: 'Singapore', lat: 1.3644, lon: 103.9915, region: 'SE Asia', accent: 'cyan' },
  { icao: 'RJTT', iata: 'HND', city: 'Tokyo', lat: 35.5494, lon: 139.7798, region: 'East Asia', accent: 'cyan' },
  { icao: 'YSSY', iata: 'SYD', city: 'Sydney', lat: -33.9399, lon: 151.1753, region: 'Oceania', accent: 'amber' },
  { icao: 'KJFK', iata: 'JFK', city: 'New York', lat: 40.6413, lon: -73.7781, region: 'N. America', accent: 'cyan' },
  { icao: 'KLAX', iata: 'LAX', city: 'Los Angeles', lat: 33.9416, lon: -118.4085, region: 'N. America', accent: 'amber' },
  { icao: 'SBGR', iata: 'GRU', city: 'São Paulo', lat: -23.4356, lon: -46.4731, region: 'S. America', accent: 'slate' },
  { icao: 'FAOR', iata: 'JNB', city: 'Johannesburg', lat: -26.1392, lon: 28.246, region: 'Africa', accent: 'amber' },
] as const;

/** Illustrative long-haul corridors connecting real hub coordinates on the hero globe. */
export const HERO_CORRIDORS: readonly GreatCircleCorridor[] = [
  { from: 'LHR', to: 'JFK', color: 'cyan', phase: 0.12, speed: 0.045 },
  { from: 'LHR', to: 'DXB', color: 'amber', phase: 0.44, speed: 0.052 },
  { from: 'DXB', to: 'SIN', color: 'cyan', phase: 0.72, speed: 0.048 },
  { from: 'DXB', to: 'DEL', color: 'blue', phase: 0.25, speed: 0.075 },
  { from: 'DEL', to: 'SIN', color: 'cyan', phase: 0.85, speed: 0.055 },
  { from: 'DEL', to: 'HND', color: 'amber', phase: 0.31, speed: 0.042 },
  { from: 'FRA', to: 'DEL', color: 'cyan', phase: 0.61, speed: 0.046 },
  { from: 'FRA', to: 'JNB', color: 'blue', phase: 0.05, speed: 0.036 },
  { from: 'CDG', to: 'GRU', color: 'amber', phase: 0.52, speed: 0.038 },
  { from: 'SIN', to: 'SYD', color: 'cyan', phase: 0.18, speed: 0.049 },
  { from: 'SIN', to: 'HND', color: 'blue', phase: 0.66, speed: 0.053 },
  { from: 'JFK', to: 'LAX', color: 'cyan', phase: 0.39, speed: 0.068 },
  { from: 'JFK', to: 'FRA', color: 'blue', phase: 0.79, speed: 0.044 },
  { from: 'JNB', to: 'DXB', color: 'cyan', phase: 0.14, speed: 0.051 },
  { from: 'LAX', to: 'HND', color: 'amber', phase: 0.58, speed: 0.037 },
  { from: 'GRU', to: 'JFK', color: 'cyan', phase: 0.88, speed: 0.041 },
] as const;

/** Simplified accurate lon/lat outlines for the orthographic Canvas Earth. */
export const WORLD_LANDMASSES: readonly (readonly LonLat[])[] = [
  // North America
  [
    [-168, 65], [-162, 70], [-140, 70], [-126, 70], [-110, 68], [-95, 69],
    [-82, 66], [-78, 60], [-65, 59], [-55, 52], [-64, 45], [-70, 42],
    [-75, 36], [-80, 32], [-81, 25], [-84, 30], [-90, 29], [-97, 26],
    [-96, 19], [-90, 21], [-87, 18], [-83, 10], [-79, 8], [-82, 9],
    [-87, 13], [-93, 15], [-100, 17], [-106, 20], [-110, 24], [-114, 31],
    [-117, 33], [-122, 37], [-124, 43], [-124, 49], [-131, 55], [-139, 59],
    [-150, 60], [-156, 56], [-164, 55], [-166, 61],
  ],
  // Greenland
  [
    [-44, 60], [-36, 66], [-22, 70], [-18, 76], [-22, 81], [-35, 83],
    [-55, 82], [-68, 78], [-60, 75], [-52, 68], [-50, 62],
  ],
  // South America
  [
    [-79, 9], [-72, 11], [-62, 10], [-52, 4], [-48, -1], [-38, -4],
    [-35, -8], [-39, -15], [-41, -22], [-48, -26], [-53, -34], [-58, -38],
    [-65, -42], [-67, -50], [-69, -55], [-74, -52], [-73, -40], [-71, -30],
    [-71, -18], [-81, -5], [-79, 2],
  ],
  // Eurasia (Europe + Asia)
  [
    [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54],
    [10, 58], [5, 61], [10, 64], [18, 70], [28, 71], [40, 67],
    [48, 69], [60, 70], [72, 72], [90, 74], [108, 76], [128, 73],
    [148, 71], [168, 69], [178, 66], [165, 60], [160, 54], [142, 55],
    [140, 48], [134, 42], [129, 35], [126, 38], [122, 40], [120, 34],
    [122, 30], [118, 24], [112, 22], [108, 19], [109, 12], [104, 10],
    [100, 13], [101, 2], [98, 9], [95, 16], [90, 22], [86, 20],
    [80, 13], [77, 8], [73, 15], [70, 22], [65, 25], [56, 26],
    [59, 22], [52, 16], [44, 13], [40, 18], [35, 29], [36, 36],
    [27, 37], [26, 41], [20, 39], [16, 40], [18, 43], [13, 45],
    [16, 39], [10, 44], [5, 43], [2, 41], [-2, 37], [-6, 36],
  ],
  // UK & Ireland
  [
    [-6, 50], [-1, 51], [1, 53], [-2, 56], [-4, 58], [-6, 56], [-5, 53],
  ],
  // Japan
  [
    [131, 32], [135, 34], [140, 36], [142, 40], [145, 44], [142, 44],
    [139, 39], [135, 35], [131, 34],
  ],
  // Africa
  [
    [-17, 15], [-16, 21], [-12, 28], [-6, 35], [2, 36], [10, 37],
    [14, 33], [20, 32], [26, 31], [32, 31], [37, 22], [41, 14],
    [51, 11], [48, 4], [41, -4], [40, -13], [35, -20], [31, -30],
    [25, -34], [18, -34], [15, -26], [12, -17], [11, -5], [9, 3],
    [2, 6], [-8, 5], [-14, 10],
  ],
  // Madagascar
  [
    [44, -25], [47, -25], [50, -15], [49, -12], [46, -16], [44, -21],
  ],
  // Sri Lanka
  [
    [80, 6], [82, 7], [81, 10], [80, 8],
  ],
  // Indonesia (Sumatra + Java + Borneo simplified)
  [
    [95, 5], [99, 2], [104, -3], [105, -6], [102, -4], [97, 1],
  ],
  [
    [106, -6], [114, -8], [114, -9], [106, -7],
  ],
  [
    [109, 1], [115, 5], [119, 1], [116, -3], [111, -3],
  ],
  // Australia
  [
    [114, -22], [122, -18], [130, -12], [136, -12], [141, -16], [143, -11],
    [147, -18], [153, -27], [151, -34], [147, -38], [139, -36], [131, -32],
    [122, -34], [115, -34], [113, -27],
  ],
  // New Zealand
  [
    [172, -35], [176, -37], [178, -38], [175, -41], [171, -43], [167, -46],
    [169, -45], [173, -40],
  ],
] as const;
