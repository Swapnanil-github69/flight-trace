# Flight Trace — Architecture & Implementation Plan

## 1. Architecture Overview

Flight Trace uses a modular **npm workspaces monorepo** designed for clarity, strict end-to-end TypeScript typing, and minimal operational overhead (no microservices, Kafka, or Kubernetes).

```text
flight-trace/
├── client/                  # React + TypeScript + Vite + Tailwind CSS + CesiumJS
│   └── src/
│       ├── aircraft/        # (Phase 3–5) Rendering, interpolation, GLB model registry
│       ├── components/      # Presentational UI (layout, sidebar, controls, HUD)
│       │   ├── globe/       # Globe mount wrapper, navigation controls, telemetry HUD
│       │   └── layout/      # TopBar, Sidebar
│       ├── globe/           # Pure CesiumJS logic (GlobeController, imagery, presets)
│       ├── hooks/           # React hooks (health polling, future socket/selection)
│       ├── pages/           # Top-level page composition
│       ├── services/        # REST API client (future Socket.IO client)
│       ├── types/           # Client-only types
│       └── utils/           # Formatting and geospatial helpers
├── server/                  # Node.js + Express + TypeScript + Socket.IO
│   └── src/
│       ├── config/          # Typed dotenv loader and environment validation
│       ├── controllers/     # HTTP route handlers
│       ├── middleware/      # Error handling, 404, future rate-limiting/validation
│       ├── routes/          # Express route modules
│       ├── services/
│       │   ├── aviation/    # Provider-independent AviationDataProvider interface
│       │   └── opensky/     # (Phase 3) OpenSky OAuth2 client, normalizer, cache
│       ├── sockets/         # Socket.IO server setup and event broadcasting
│       ├── types/           # Server-only types
│       └── utils/           # Structured logger
├── shared/                  # Shared TypeScript contracts (types imported by both)
│   └── src/
│       ├── aircraft.ts      # Normalized AircraftState & telemetry model
│       ├── api.ts           # REST response shapes (HealthResponse, etc.)
│       ├── globe.ts         # Imagery layer, terrain, and camera types
│       └── socket.ts        # Strongly typed Socket.IO event maps
└── docs/
    └── architecture.md      # This document
```

## 2. Key Technical Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Monorepo layout | npm workspaces (`shared`, `server`, `client`) | Zero extra tool dependency (no Turborepo/Nx needed yet); single `npm install`; strict shared contracts. |
| 3D engine | CesiumJS + `vite-plugin-static-copy` | Official Cesium static asset strategy without risking third-party plugin breakage on new Vite/Cesium versions. Keeps bundle fast and transparent. |
| Visualization separation | Pure `GlobeController` class in `client/src/globe/` | Keeps imperative Cesium lifecycle, camera math, and future aircraft entity rendering cleanly decoupled from React state/re-renders. |
| Default imagery | Esri World Imagery (with CARTO Dark, OSM, and bundled NaturalEarthII offline fallback) | Renders realistic 3D Earth immediately without mandatory API keys; proper attribution shown; Cesium ion World Terrain activates automatically when `VITE_CESIUM_ION_TOKEN` is set. |
| Backend aviation layer | `AviationDataProvider` interface | Decouples normalization, caching, and Socket.IO broadcast from OpenSky specifics so ADS-B Exchange, Airplanes.live, or AviationStack can be plugged in later. |
| Real-time transport | Socket.IO (server → client push) | Clients never query OpenSky directly. One server poller shares a single cached state across all connected browsers. |
| Database readiness | PostgreSQL + PostGIS (introduced in Phase 6) | Normalized `AircraftState` includes UTC epoch timestamps (`lastContact`, `positionUpdatedAt`), ICAO24 key, WGS84 lon/lat, and baro/geo altitude — ready for `POINTZ` / `GEOGRAPHY(Point, 4326)` time-series storage. |
| Styling | Tailwind CSS v4 + Lucide React | Restrained dark aviation aesthetic with minimal CSS bundle and crisp vector icons. |
| Code quality | ESLint 9 flat config + Prettier + strict `tsconfig` | Consistent style, no implicit `any`, clean module boundaries across all workspaces. |

## 3. External Services, API Keys, and Usage Limits

### A. OpenSky Network API (Required for Phase 3 Live Data)
- **Authentication**: OpenSky deprecated legacy HTTP Basic Auth and now uses **OAuth2 Client Credentials**.
  - Token URL: `https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token`
  - Env vars (server-only): `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`
  - Tokens expire after ~30 minutes and must be refreshed automatically by the server.
- **Credit Quotas** (independent buckets per endpoint group):
  - **Anonymous (unauthenticated)**: 400 credits/day (live only, no historical lookback).
  - **Registered Account**: 4,000 credits/day (up to 1 hour lookback).
  - **Active Feeder (≥30% uptime)**: 8,000 credits/day.
- **Request Costs for `/states/all`**:
  - Area ≤ 25 sq° or serial query: 1 credit
  - 25–100 sq°: 2 credits
  - 100–400 sq°: 3 credits
  - > 400 sq° or Global: 4 credits
- **Practical Polling Impact**:
  - A global query costs 4 credits. With 4,000 credits/day, polling globally every 90 seconds uses ~3,840 credits/day; polling a regional bounding box (≤100 sq°, 2 credits) every 45 seconds uses ~3,840 credits/day.
  - Response headers `X-Rate-Limit-Remaining` and `X-Rate-Limit-Retry-After-Seconds` (on HTTP `429`) will govern adaptive backoff in Phase 3.
- **Data Limitations**:
  - State vectors provide ICAO24, callsign, origin country, position, barometric/geometric altitude, velocity, true track, vertical rate, squawk, and on-ground flag.
  - They do **not** provide airline name, aircraft type/ICAO code, registration, origin/destination airports, or route. Flight Trace will never fabricate missing fields.

### B. CesiumJS Imagery & Terrain Providers
- **Esri World Imagery** (default satellite layer): Free for development/low-volume viewing with Esri attribution. High-traffic commercial deployments require an ArcGIS license.
- **CARTO Dark Matter** (dark aviation basemap): Free for non-commercial/low-volume use with OpenStreetMap + CARTO attribution.
- **OpenStreetMap**: Respect OSM tile usage policy (no heavy scraping, proper attribution).
- **NaturalEarthII (bundled offline)**: Included directly in `cesium` package assets; zero network requests, ideal offline fallback.
- **Cesium ion (optional, free tier available)**: Provides **Cesium World Terrain** (high-resolution elevation + water mask) and Bing/Sentinel-2 imagery. Configure `VITE_CESIUM_ION_TOKEN` in `client/.env` to enable 3D terrain. Without it, the app uses `EllipsoidTerrainProvider` with no errors.

### C. PostgreSQL + PostGIS (Phase 6)
- Not required in Phases 1–5.
- Planned env var: `DATABASE_URL` (server-only).

## 4. Phased Implementation Plan

- **Phase 1 — Project Foundation** *(implemented now)*
  - npm workspaces monorepo (`shared`, `server`, `client`).
  - Express + TypeScript backend with dotenv config, error middleware, Socket.IO host, and `GET /api/health`.
  - React + TypeScript + Vite + Tailwind CSS v4 frontend.
  - ESLint 9, Prettier, strict TypeScript configs, `.env.example`, `.gitignore`, `README.md`.
- **Phase 2 — 3D Earth** *(implemented now)*
  - CesiumJS integration via `vite-plugin-static-copy`.
  - `GlobeController` decoupled from React with 4 imagery layers, optional Cesium World Terrain, smooth `flyTo` transitions, and throttled camera telemetry.
  - Responsive dark-themed dashboard shell (TopBar, collapsible Sidebar, NavigationControls, TelemetryBar).
  - Live backend health polling and explicit Phase 3 aviation feed status.
- **Phase 3 — Live Aviation Data** *(next — awaiting review)*
  - Implement `OpenSkyProvider` (OAuth2 token refresh, credit tracking, HTTP 429 backoff, adaptive polling).
  - Normalize OpenSky state vectors into `shared` `AircraftState`.
  - In-memory state cache + stale-aircraft expiration + Socket.IO delta/snapshot broadcasts.
  - Clearly labelled development fixture mode (never labelled live) if API access is unavailable.
  - Efficient distant-zoom marker rendering (`BillboardCollection` / `PointPrimitiveCollection`) on the Cesium globe.
- **Phase 4 — Aircraft Interaction**
  - Entity picking, selection highlight, detailed telemetry sidebar panel, and live callsign/ICAO24 search.
  - Smooth dead-reckoning / timestamped position interpolation between polls.
  - Camera follow engine with Behind, Side, Top-Down, and Orbit perspectives without resetting camera on data updates.
- **Phase 5 — 3D Aircraft Models**
  - Distance-based LOD switching (2D marker far away → GLB/glTF model close up).
  - Heading/pitch/roll orientation aligned to track and vertical speed.
  - Model asset registry organized by ICAO type code with clear generic fallback model.
- **Phase 6 — Persistence & Advanced Functionality**
  - PostgreSQL + PostGIS schema for historical tracks.
  - Flight trails, replay, airport search, and optional metadata enrichment from secondary providers.
