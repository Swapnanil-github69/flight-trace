# Aircraft Visualization Layer (Phases 3–5)

This directory is reserved for the CesiumJS aircraft rendering and interaction subsystem:

- **Phase 3**: Efficient distant-zoom marker collection (`BillboardCollection` / `PointPrimitiveCollection`) consuming normalized `@flight-trace/shared` `AircraftState` updates via Socket.IO.
- **Phase 4**: Smooth dead-reckoning / timestamp interpolation, aircraft picking, highlight state, and camera-follow perspectives (behind, side, top-down, orbit).
- **Phase 5**: Distance-based LOD switching to GLB/glTF 3D aircraft models oriented by heading and vertical rate, with a generic fallback model for unknown ICAO types.

Not yet implemented in Phase 1–2.
