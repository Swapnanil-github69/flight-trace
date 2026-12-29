# OpenSky Network Provider (Phase 3)

This directory will house the OpenSky Network implementation of `AviationDataProvider`:

- OAuth2 Client Credentials token manager (with ~30 min token refresh).
- State vector fetcher supporting optional bounding boxes.
- Strict normalizer mapping OpenSky tuples to `@flight-trace/shared` `AircraftState` (preserving `null` for missing fields).
- Credit quota tracker (`X-Rate-Limit-Remaining`) and HTTP `429` backoff (`X-Rate-Limit-Retry-After-Seconds`).

Not yet activated in Phase 1–2.
