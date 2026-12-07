---
domain: frontend
module: canvas
feature: scrum-board-ux
summary: Studio Scrum board UX: sprint picker, collapsible lanes, compact cards, density, filters, resizable panel.
paths: [ui/public/js/modules/design-scrum-sprint-model.js, ui/public/js/modules/design-scrum-sprint-picker.js, ui/public/js/modules/design-scrum-prefs-model.js, ui/public/js/modules/design-scrum-lane-column.js, ui/public/js/modules/design-scrum-board-toolbar.js, ui/public/js/modules/design-scrum-view-actions.js, ui/public/js/modules/design-scrum-drawer-layout.js, ui/public/css/design/45-scrum-board-ux.css, tests/design-scrum-sprint-picker.test.js, tests/design-scrum-view-prefs.test.js]
keywords: [scrum, kanban, sprint, picker, lane, collapse, card, compact, density, drawer, resize, preferences, filters, DIS-443]
updated: 2026-12-07
---
# Studio Scrum board UX

View preferences only: they never touch stories, lanes or `transitionHistory`. They persist through the `scrum` screen state (`prefs`, `priorityFilter`, `laneFilter` in `ui/server/services/screen-state/registry.js`) and log no audit action.

Sprint picker: groups Ativas, Planejadas, Concluídas (any other status counts as concluída); sorted by start date, then sprint number, then natural name (never lexicographic); desc by default with an asc toggle; search by exact number or part of the name; "Ocultar concluídas" keeps the selected sprint visible and is bypassed while searching.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/design-scrum-sprint-model.js` | Pure rules: number, group, sort, search, grouping. |
| `ui/public/js/modules/design-scrum-sprint-picker.js` | Picker button and panel markup. |
| `ui/public/js/modules/design-scrum-prefs-model.js` | Defaults, validation and transforms of lanes, cards, density and drawer prefs. |
| `ui/public/js/modules/design-scrum-lane-column.js` | Lane column with collapsible header; count and points always visible. |
| `ui/public/js/modules/design-scrum-board-toolbar.js` | Expand/collapse all lanes, card mode and density controls. |
| `ui/public/js/modules/design-scrum-view-actions.js` | `window` handlers for picker, lanes, cards, density and the priority and lane filters. |
| `ui/public/js/modules/design-scrum-drawer-layout.js` | Collapse and drag-resize of the story drawer. |
| `ui/public/css/design/45-scrum-board-ux.css` | Styles for all of the above; imported by `design.css`. |
| `tests/design-scrum-sprint-picker.test.js` | Numeric sort, grouping, completed filter, search. |
| `tests/design-scrum-view-prefs.test.js` | Lane and card collapse, filters combined, preference persistence without audit actions. |

Also changed: `design-scrum-story-card.js` (compact/expanded), `design-scrum-sprint.js` (uses picker, columns, toolbar), `design-scrum-filters.js` and `design-scrum-filter-bar.js` (priority and lane filters), `design-scrum-state.js` and `design-scrum-store.js` (prefs state).
