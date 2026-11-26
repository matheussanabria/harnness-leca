---
domain: frontend
module: projects
feature: project-navigation
summary: Pure model of the project list (search, filters, sort, facets, picker groups, screen state), no DOM.
paths: [ui/public/js/shared/projetos-model.js, tests/projetos-model.test.js]
keywords: [projetos, project list, search, filter, facets, picker, recent, pinned, screen-state, EP-22]
updated: 2026-11-26
---
# Project list model (EP-22.03)

One ES module with every rule of the project list, so the header picker and the Projetos tab never diverge. No `document`, `window`, `fetch` or clock; it never mutates its input. Input is the list contract of `GET /api/projects` (22.02) plus the taxonomy (22.01).

| File | Responsibility |
|---|---|
| `ui/public/js/shared/projetos-model.js` | `normalizeText`, `matchesQuery`, `filterProjects` (tags AND, one category, `none` = no category, archived only on request), `sortProjects` (stable, undated last), `facetCounts` (per category and tag, tag `empty` flag), `groupForPicker` (`pinned`, `recent`, `all`), `highlightRange`, `normalizeTagInput`, `toScreenState` and `fromScreenState`. |
| `tests/projetos-model.test.js` | CP-01 to CP-11 of `docs/features/project-navigation/02-bdd.feature`, including 100 projects under 100 ms. |
