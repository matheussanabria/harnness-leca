---
domain: frontend
module: design
feature: video-atelier-layout
summary: Video Atelier layout: bottom drawer, reliable element selection, 12-column grid and the Inspector/Cenas edit split.
paths: [ui/public/js/modules/video-offset.js, tests/video-offset.test.js, ui/public/js/modules/prototype-atelier-drawer.js, ui/public/js/modules/prototype-bridge-pick.js, ui/public/js/modules/prototype-bridge-grid.js, ui/public/js/modules/video-grid-model.js, ui/public/js/modules/video-grid-toggle.js, ui/public/js/modules/video-edit-split.js, ui/public/css/design/46-atelier-drawer.css, tests/prototype-bridge-pick.test.js, tests/video-grid-model.test.js]
keywords: [video, atelier, drawer, grid, grade, selection, inspector, cenas, snap, reel]
updated: 2026-12-07
---
# Video Atelier layout

| File | Responsibility |
|---|---|
| `ui/public/js/modules/prototype-atelier-drawer.js` | Collapse/open handle of the bottom drawer (timeline, scenes, audio) under the preview; the preview keeps a height floor. |
| `ui/public/css/design/46-atelier-drawer.css` | Drawer cap (42vh), preview floor, edit-split hints. |
| `ui/public/js/modules/prototype-bridge-pick.js` | Iframe bridge script: picks the visible, non-backdrop element under a click (skips opacity 0 and full-frame empty layers) and draws the selection box that follows it. |
| `ui/public/js/modules/video-grid-model.js` | Pure grid of the 1080x1920 stage: 12 columns, 64 px margins, 24 px gutter, 8 px baseline, safe bands, snap. |
| `ui/public/js/modules/video-grid-toggle.js` | "Grade" button state, grid message to the iframe, Inspector X/Y snap while on. |
| `ui/public/js/modules/prototype-bridge-grid.js` | Iframe bridge script: draws columns, safe bands and baseline on `HARNESS_PROTO_GRID`. |
| `ui/public/js/modules/video-edit-split.js` | Rule: Cenas edits content, Inspector edits shape; Inspector note and "Abrir Cenas". |
| `tests/prototype-bridge-pick.test.js` | CP-pick: transparent full-frame layer, empty backdrop, fallback. |
| `tests/video-grid-model.test.js` | CP-grid-01 to CP-grid-03. |
| `ui/public/js/modules/video-offset.js` | Vertical shift of a block: stored in px (-200..200), shown and edited in % of the 1920 frame height. |
| `tests/video-offset.test.js` | CP-offset-01 to CP-offset-03. |
