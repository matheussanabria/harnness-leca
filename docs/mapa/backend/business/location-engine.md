---
domain: backend
module: business
feature: location-engine
summary: Location engine (EP-38): contracts, SQLite, scan runner, Overpass adapter, duplicates, HTTP API.
paths: [ui/server/services/business/**, ui/server/db/migrations/031-business-scan.js, ui/server/db/repos/business-scan.repo.js, ui/server/controllers/business.controller.js, ui/server/routes/business.routes.js, tests/business-contracts.test.js, tests/business-scan-runner.test.js, tests/business-duplicates.test.js, tests/business-overpass.test.js, tests/business-api.test.js, tests/business-categories.test.js, tests/business-overture.test.js, tests/business-tiles.test.js, tests/business-census.test.js, tools/census.js]
keywords: [business, location, scanner, overture, overpass, openstreetmap, scan, duplicates, ep-38]
updated: 2026-12-07
---
# Location engine (EP-38)

Decisions: `docs/harness-evolution/03-decisions/ADR-028-harness-business-self-hosted-location-engine.md`. Self-hosted, one workspace (`workspace_id` kept), SQLite, free providers only. Dossier: `docs/features/business-localizacao/`.

| File | Responsibility |
|---|---|
| `ui/server/services/business/scan-contracts.js` | Scan request validation, place-record@1 validation (provenance required, absent fields are null and listed in `missing`), `ProviderError`, provider port check. |
| `ui/server/services/business/categories.js` | Category catalog and `classify(tags)`: applied after the area search; unmatched places are "other". Also the non-business amenities left out of the query. |
| `ui/server/services/business/scan-state.js` | Scan lifecycle states and allowed moves. |
| `ui/server/services/business/geo.js` | Haversine distance and bounding box (SQLite has no spatial index). |
| `ui/server/services/business/normalize.js` | Name, phone and website normalization and bigram similarity. |
| `ui/server/services/business/duplicates.js` | Duplicate suggestions with evidence; merge, reject and undo recorded with who and when. |
| `ui/server/services/business/scan-runner.service.js` | In-process async runner: retry with backoff, caps (results, requests, cost), cancel, partial failure, boot recovery, cost estimate. |
| `ui/server/services/business/providers/overpass.provider.js` | Overpass adapter: every named business in the radius (no category filter), typed errors, failover across public servers, HTML error pages treated as outages. |
| `ui/server/services/business/providers/overture.provider.js` | Overture Maps adapter: runs the optional `overturemaps` CLI (`HARNESS_OVERTURE_CLI` or the venv in `~/.harness/overture`), cuts to the radius, keeps confidence >= 0.5 and drops temples, monuments and parks. Preferred source when installed. |
| `ui/server/services/business/tiles.service.js` | Street map tiles for the results map: disk cache in `~/.harness/tiles` (14 days, stale served when the provider is down), identified requests, only valid z/x/y. Needed because the page policy loads images only from this server. |
| `ui/server/services/business/census/gpkg.js` | Minimal GeoPackage geometry reader (envelope and polygon rings from WKB) for the IBGE census files. |
| `ui/server/services/business/census/census.service.js` | Residents and households inside a circle from the Census 2022 sectors, each sector by its share of area inside (sampled); municipalities and neighbourhoods touched. In-memory box index per file. |
| `ui/server/services/business/census/files.js` | Census folder (`~/.harness/census`), state file listing and download from the IBGE server (to `.part` first). |
| `tools/census.js` | `fetch <UF>` downloads one state (about 55 MB for RS); `list`. A deliberate step, never automatic. |
| `ui/server/db/migrations/031-business-scan.js` | Tables `business_areas`, `business_scans`, `business_provider_records`, `business_establishments`, `business_establishment_sources`, `business_duplicate_suggestions`. |
| `ui/server/db/repos/business-scan.repo.js` | Scan repository: guarded status, idempotent `saveRecord`, radius query, retention expiry, boot recovery. |
| `ui/server/controllers/business.controller.js` | HTTP handlers; same-origin guard; paid estimate needs the person's confirmation (409 otherwise). |
| `ui/server/routes/business.routes.js` | `/api/business/*` routes (GET and POST only). |
| `tests/business-categories.test.js` | 38.09: classification by tags and the "other" fallback. |
| `tests/business-overture.test.js` | 38.10 with a fake CLI: filters, cap, temp cleanup, typed errors, taxonomy. |
| `tests/business-tiles.test.js` | 38.11: tile cache, expiry, stale on outage, validation. |
| `tests/business-census.test.js` | 38.12 with a GeoPackage built in the test: reader, holes, whole and partial sectors, missing file, download. |
| `tests/business-contracts.test.js` | 38.02 CP-01 to CP-03. |
| `tests/business-scan-runner.test.js` | 38.03 and 38.04: partial failure, retry, caps, idempotence, radius, retention, recovery. |
| `tests/business-duplicates.test.js` | 38.06 CP-01 and CP-02, rejection and normalization. |
| `tests/business-overpass.test.js` | 38.05 with recorded responses and failover. |
| `tests/business-api.test.js` | 38.08 API: create, cost confirmation, validation, duplicates decision. |
