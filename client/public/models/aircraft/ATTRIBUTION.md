# 3D Aircraft Model Attribution & Licensing

All aircraft `.glb` models in this directory originate from **[amvlab/aircraft-models](https://github.com/amvlab/aircraft-models)**, copyright (c) 2026 **amvlab**, licensed under the **[Creative Commons Attribution 4.0 International License (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)**.

## Redistribution Permissions
Under CC BY 4.0, these assets may be shared, redistributed, and adapted for any purpose (including commercial use) provided appropriate credit is given, a link to the license is included, and changes are indicated.

## Asset Mapping & Modifications
Logo-free (`_nologo.glb`) variants were renamed for clarity and scaled dynamically at runtime in `client/src/aircraft/AircraftModelRegistry.ts` to match real-world wingspan proportions:

| Local Asset | Source File | Modifications |
| --- | --- | --- |
| `airbus-a380.glb` | `models/A380_nologo.glb` | Renamed; scaled `0.417` at runtime (~79.8 m wingspan) |
| `airbus-a350.glb` | `models/A350_nologo.glb` | Renamed; scaled `0.96` at runtime (~64.8 m wingspan) |
| `airbus-a320.glb` | `models/A320_nologo.glb` | Renamed; scaled `1.0` at runtime (~35.8 m wingspan) |
| `boeing-737.glb` | `models/B737_nologo.glb` | Renamed; scaled `1.0` at runtime (~35.8 m wingspan) |
| `boeing-787.glb` | `models/B787_nologo.glb` | Renamed; scaled `1.036` at runtime (~60.1 m wingspan) |
| `generic-aircraft.glb` | `models/A320_nologo.glb` | Renamed and explicitly flagged `isFallback: true` in the UI/registry for unknown or unsupported aircraft types (including B777 and B747 until dedicated CC BY / CC0 models are added) |
