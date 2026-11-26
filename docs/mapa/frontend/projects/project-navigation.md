---
domain: frontend
module: projects
feature: project-navigation
summary: Pure model of the project list and the searchable project picker (Ctrl+K) of Home and Office.
paths: [ui/public/js/shared/projetos-model.js, tests/projetos-model.test.js, ui/public/js/shared/project-picker.js, ui/public/js/shared/project-picker-data.js, ui/public/js/shared/project-picker-view.js, ui/public/js/shared/project-picker-keys.js, ui/public/css/project-picker.css, ui/public/css/unsaved-dialog.css, tests/project-picker.test.js, tests/project-picker-browser.test.js]
keywords: [projetos, project list, search, filter, facets, picker, recent, pinned, screen-state, EP-22]
updated: 2026-11-26
---
# Project list model (EP-22.03)

One ES module with every rule of the project list, so the header picker and the Projetos tab never diverge. No `document`, `window`, `fetch` or clock; it never mutates its input. Input is the list contract of `GET /api/projects` (22.02) plus the taxonomy (22.01).

| File | Responsibility |
|---|---|
| `ui/public/js/shared/projetos-model.js` | `normalizeText`, `matchesQuery`, `filterProjects` (tags AND, one category, `none` = no category, archived only on request), `sortProjects` (stable, undated last), `facetCounts` (per category and tag, tag `empty` flag), `groupForPicker` (`pinned`, `recent`, `all`), `highlightRange`, `normalizeTagInput`, `toScreenState` and `fromScreenState`. |
| `tests/projetos-model.test.js` | CP-01 to CP-11 of `docs/features/project-navigation/02-bdd.feature`, including 100 projects under 100 ms. |
| `ui/public/js/shared/project-picker.js` | `mountProjectPicker(select)`: button plus modal dialog, load of `/api/projects`, keyboard and clicks; hides the select and keeps it as the source of the active project and fallback list. |
| `ui/public/js/shared/project-picker-data.js` | `fetchProjects`, reduced list, `buildSections` (Fixados, Recentes, Todos or Resultados) and `chooseProject` (sets the select and fires `change`, so page rules apply). |
| `ui/public/js/shared/project-picker-view.js` | Escaped markup: button, panel, chips, options, loading, error and empty states. |
| `ui/public/js/shared/project-picker-keys.js` | Pure rules: `nextIndex`, `shortcutAction`, selectors where the shortcuts are ignored. |
| `ui/public/css/project-picker.css` | Styles; full screen below 640 px; compact header. Pages opt in with `<select data-project-picker>`, mounted by `app-header.js`. |
| `tests/project-picker.test.js`, `tests/project-picker-browser.test.js` | CP-01 to CP-19 of `docs/features/project-picker/02-bdd.feature`; the browser file runs on a temporary root and saves screenshots with `HARNESS_CAPTURE_DIR`. |
| `ui/public/css/unsaved-dialog.css` | Style of the unsaved-changes dialog on Home and Office. |
