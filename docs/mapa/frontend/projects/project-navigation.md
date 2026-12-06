---
domain: frontend
module: projects
feature: project-navigation
summary: Pure project-list model, the Ctrl+K project picker and the Projetos tab (/projetos): table, cards, filters.
paths: [ui/public/projetos.html, ui/public/js/projetos.js, ui/public/js/projetos-view.js, ui/public/js/projetos-filters.js, ui/public/js/projetos-data.js, ui/public/js/projetos-classify.js, ui/public/js/projetos-classify-view.js, ui/public/js/projetos-classify-ui.js, ui/public/css/projetos.css, tests/projetos-classify.test.js, tools/project-meta.js, tools/lib/project-meta-seed-plan.js, tools/lib/project-meta-seed.json, tests/project-meta-cli.test.js, tests/projetos-page.test.js, ui/public/js/shared/projetos-model.js, tests/projetos-model.test.js, ui/public/js/shared/project-picker.js, ui/public/js/shared/project-picker-data.js, ui/public/js/shared/project-picker-view.js, ui/public/js/shared/project-picker-keys.js, ui/public/css/project-picker.css, ui/public/css/unsaved-dialog.css, tests/project-picker.test.js, tests/project-picker-browser.test.js]
keywords: [classificar, classify dialog, seed, project-meta, EP-22.06, projetos, aba projetos, table, cards, drawer, EP-22.05, project list, search, filter, facets, picker, recent, pinned, screen-state, EP-22]
updated: 2026-12-02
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

# Projetos tab (EP-22.05)

Page `/projetos` (side menu item "Projetos", `NAV_ITEMS` id `projetos`). One call to `GET /api/projects`; everything is filtered in the browser with the model above. Screen state under the `projetos` key (server registry and the client list in `screen-state-migrate.js`).

| File | Responsibility |
|---|---|
| `ui/public/projetos.html` | Page shell: header with side menu, toolbar (search, sort, Tabela/Cards, Filtros), filter region, live counter, list, filter drawer (`<dialog>`). |
| `ui/public/js/projetos.js` | Wiring: state, load, events, repaint with focus kept; `/` shortcut (capture phase, before the picker's). |
| `ui/public/js/projetos-view.js` | Markup of table (`aria-sort`), cards, 3 tags plus "+N", skeleton, empty and error states, counter text; the "..." menu comes from `projetos-classify-view.js`. |
| `ui/public/js/projetos-filters.js` | Markup of the category radiogroup, tag chips with counts (dimmed, not hidden), archived switch and active filters. |
| `ui/public/js/projetos-data.js` | `loadProjects`, `restoreState` and `persistState` (screen state), `openProject` (select, then Home on `/?p=slug`). |
| `ui/public/css/projetos.css` | Styles; table from 1024 px, filters in a drawer below 640 px, 44 px targets on touch. |
| `tests/projetos-page.test.js` | CP-01 to CP-10 of `docs/features/projects-tab/02-bdd.feature`; CP-10 runs in Chrome on a temporary root and saves screenshots with `HARNESS_CAPTURE_DIR`. |

# Classify from the tab (EP-22.06)

"..." menu per project (Classificar, Fixar/Desafixar, Arquivar/Desarquivar) and a native `<dialog>`; saves with `POST /api/project/:slug/meta` and repaints list and facet counts without a reload (the header picker asks the API again each time it opens).

| File | Responsibility |
|---|---|
| `ui/public/js/projetos-classify.js` | No DOM: `addTag`, `validateDraft`, `suggestionsFor`, `saveMeta` (errors come back as data), `applyMeta`, `menuActions`, and `createSession` (draft, field errors, retry). |
| `ui/public/js/projetos-classify-view.js` | Markup of the "..." menu (`renderMenu`) and of the dialog shell, category radios, tag chips and suggestions. |
| `ui/public/js/projetos-classify-ui.js` | `mountClassify`: creates the `<dialog>`, paints the session, quick Fixar/Arquivar, returns focus to the "..." button. |
| `tools/project-meta.js` | `seed [--dry-run] [--yes]`: fills the category only where there is none; never touches tags; prints only without `--yes`. |
| `tools/lib/project-meta-seed.json`, `tools/lib/project-meta-seed-plan.js` | Validated category table (data) and the pure plan (`readTable`, `planSeed`, `formatPlan`). |
| `tests/projetos-classify.test.js`, `tests/project-meta-cli.test.js` | CP-12 to CP-16 and CP-20 (Chrome, temporary root); CP-17 and CP-18 (CLI on a temporary folder). CP-19 is in `tests/overview.test.js`. |
