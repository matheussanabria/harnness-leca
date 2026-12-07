# ADR-028: Harness Business starts as a self-hosted location engine

- Status: approved by the user on 2026-12-06.
- Date: 2026-12-06
- Related: EP-38, ADR-011, ADR-025, ADR-026, EP-17, EP-31

## Context
A business-context package (v1.0, kept in `02-epics/EP-38-harness-business/contexto/`) describes Harness Business: geographic discovery, market intelligence, digital audit, scoring, CRM and a sales copilot. It assumes SaaS, multi-tenancy, PostgreSQL with PostGIS and an agent runtime with approvals. The Harness is distributed as an open, self-hosted repository with SQLite and bring-your-own keys (memory `distribution-model-open-self-hosted`).

## Decision
1. **Self-hosted, one installation, no SaaS.** No tenants, plans or billing. Every Business table carries `workspace_id` so a later change stays possible, but nothing enforces more than one workspace.
2. **SQLite** is the store. Spatial queries use a bounding box on indexed latitude and longitude plus exact distance in code. PostGIS or SpatiaLite only if a pilot proves this insufficient.
3. **Scope of the first epic (EP-38): the location engine only.** Area (point and radius), segment, one approved provider behind a port, asynchronous scan, normalization, duplicate suggestions, map, list and detail. Enrichment, site audit, scoring, CRM and agents are separate future epics.
4. **Reuse before build:** scan jobs run on the existing job queue and worker (EP-31, EP-23); UI is a React island after an approved prototype (ADR-011).
5. **Provider is chosen by research (38.01)**, not by default. The domain depends on the port, never on a provider SDK.
6. **Provenance on every external field** (source, date, method, licence, retention). Absent data is unknown, never false. Search results are never presented as a census.
7. **No external contact or paid call in volume without the user's confirmation.**
8. **Sequence:** work on EP-35, EP-36 and EP-22 finishes first. Only 38.00 and 38.01 (no code) may start earlier.

## Consequences
- Simpler than the package's phase 1 and 7, and consistent with the learning-oriented, open distribution.
- Polygons and large-scale spatial analytics are out of the first slice.
- The package's ADR-003 and ADR-004 are superseded for this project by points 1 and 2.

## Open
- First provider and fallback (38.01).
- Pilot segment, region and success metrics (38.00).
- Map library and tile source licence (38.08).
