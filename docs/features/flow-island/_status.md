---
feature: flow-island
story: EP-21.08
route: completa
updated: 2026-11-26
---
# flow-island: Flow editor island with React Flow in the Diagramas tab (EP-21.08)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.08-ilha-flow.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 (CP-10 manual) |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-25; plain DOM and SVG, no React Flow |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-flow-island.md` | wiring: DiagramIsland picks the editor by board kind; catalog menu and list in the legacy shell; editor kept inside the diagram island folder (build rule) |
| Development (dev) | done | | `ui/web/src/islands/canvas-diagram/flow/` | 15 files, none above 157 lines; model additions in `ui/web/src/features/flow/` |
| Tests (tests) | done | | `tests/flow-island-*.test.js` | 9 logic tests and 7 real-browser tests; CP-10 stays manual |
| Review (review) | done | | | self-review of the diff: no emojis, files under the 300-line ceiling, SVG text escaped (tested), no static import of React Flow; full suite 3260 of 3268, the 3 failures predate this story (HTTP 401 message, two `--watch` tests) |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-26 with the user's authorization; CP-10 (manual, 10-node flow) stays with the person |
