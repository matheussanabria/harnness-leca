---
domain: office
module: hq
feature: scrum-board
summary: Interactive Scrum board in the office: move stories between lanes, open details, switch sprint, start and close it.
paths: [ui/public/js/office/scrum-board/*.js, ui/public/css/office/21-scrum-board.css, ui/public/css/office/22-scrum-board-ux.css, tests/office-scrum-board.test.js, tests/office-scrum-board-ux.test.js, ui/public/js/shared/jira-markup.js, tests/office-scrum-story-detail.test.js]
keywords: [office, scrum, kanban, sprint, drawer, window, war-screen, drag, interactive]
updated: 2026-12-07
---
# Office Scrum board

Opened by the war screen on the `kanban` preset (descriptor `moduleByPreset: { kanban: "scrum" }` in `facilities.data.js`, resolved in `office-action-dispatcher.js`) and rendered by the `scrum` case of `office-drawer-views.js`. It reuses the existing Scrum routes; the office user is recorded as `human:office`.

| File | Responsibility |
|---|---|
| `ui/public/js/office/scrum-board/scrum-board-model.js` | Pure rules: visible lanes, sprint view, adjacent-lane targets, progress, days left, which sprint actions are available, close preview. |
| `ui/public/js/office/scrum-board/scrum-board-api.js` | Wrappers over transition, impediment, sprint start/close, DoR and commits routes; never throws. |
| `ui/public/js/office/scrum-board/scrum-board-controller.js` | State and actions: load, select view and story, move, start, confirm and close, impediment; publishes the new Scrum after each success. |
| `ui/public/js/office/scrum-board/scrum-board-view.js` | Markup of lanes and cards (escaped, FontAwesome, move buttons only toward allowed lanes). |
| `ui/public/js/office/scrum-board/scrum-board-sprint-view.js` | Markup of the sprint bar (selector, progress, start, close confirmation) and the story detail with DoR and commits. |
| `ui/public/js/office/scrum-board/scrum-board.js` | DOM glue: click, keyboard and drag handlers assigned as properties, so remounting never stacks listeners; listens to `dai:scrumChanged`. |
| `ui/public/css/office/21-scrum-board.css` | Board styles; imported by `ui/public/css/office.css`. |
| `tests/office-scrum-board.test.js` | Model, views, API and controller flows (conflict, busy, late answers). |
| `ui/public/js/office/scrum-board/scrum-board-card-view.js` | One card, compact or expanded (epic, source status, assignee, priority, criteria, links only when present). |
| `ui/public/js/office/scrum-board/scrum-board-picker-view.js` | Sprint picker: groups, numeric order, search, completed toggle (rules from `modules/design-scrum-sprint-model.js`). |
| `ui/public/js/office/scrum-board/scrum-board-toolbar-view.js` | Search by ID or title, filters (assignee, priority, lane, impeded), lane, card and density controls. |
| `ui/public/js/office/scrum-board/scrum-board-view-controls.js` | View-only state: picker, filters and display preferences; never calls story or sprint routes. |
| `ui/public/js/office/scrum-board/scrum-board-view-events.js` | Click, change and input routing of those controls. |
| `ui/public/css/office/22-scrum-board-ux.css` | Styles of the above, including the stacked Studio column. |
| `tests/office-scrum-board-ux.test.js` | Hidden lane and carry-over (DIS-443), lane and card collapse, picker, filters, persistence. |
| `ui/public/js/office/scrum-board/scrum-board-comments-view.js` | Story comments in the detail panel: latest open, earlier folded; author and date only (no e-mail). |
| `ui/public/js/shared/jira-markup.js` | Jira wiki markup to Markdown (bold, rules, code, mentions, attachments, images) and `mdJira`. |
| `tests/office-scrum-story-detail.test.js` | Markup conversion and the detail panel with comments. |

Display preferences (collapsed lanes, card mode, density, picker order) are shared with the Scrum tab through `ds.viewPrefs` and the persisted `scrum` screen state; they log no audit action. The active sprint view also lists open stories of other still-active sprints ("veio da Sprint N") and draws hidden lanes that hold stories (tag "Oculta"); progress and close preview count only the sprint's own stories.
