---
domain: backend
module: projects
feature: project-meta
summary: Per-project category, tags, pinned and archived in project-meta.json, plus the global category taxonomy.
paths: [ui/server/services/project-meta.service.js, ui/server/services/project-meta-normalize.js, global/project-taxonomy.json, tests/project-meta.test.js]
keywords: [project-meta, metadata, category, tags, pinned, archived, taxonomy, EP-22]
updated: 2026-11-26
---
# Project metadata and taxonomy (EP-22.01)

Contract `projects/<slug>/project-meta.json`: `{ schema: 1, category: id|null, tags, pinned, archived, updatedAt }`. It is separate from `project.json`, which ADR-017 reserves for machine-specific values. `projects/*` is git-ignored, so the file is personal and not versioned. Reads never throw for content problems (they return the defaults with `invalid: true` and a `reason`); a bad slug throws `INVALID_PROJECT` before any path is built.

| File | Responsibility |
|---|---|
| `ui/server/services/project-meta-normalize.js` | Pure rules, no I/O: `defaultMeta`, `normalizeTag(s)` (lowercase, trimmed, 24 chars, max 8, no duplicates, structured errors), `validateCategory`, `validateMeta`. |
| `ui/server/services/project-meta.service.js` | `readTaxonomy`, `readMeta`, `listMeta`, `writeMeta` (merge, atomic, server-set `updatedAt`); slug checked against the real project list; `ProjectMetaError` with `code`, `field`, `status`. |
| `global/project-taxonomy.json` | Versioned list of categories with stable ids: `trabalho`, `negocios`, `pessoal`, `plataforma-ia`. |
| `tests/project-meta.test.js` | CP-01 to CP-10 of `docs/features/project-meta/02-bdd.feature`, on a temporary root. |
