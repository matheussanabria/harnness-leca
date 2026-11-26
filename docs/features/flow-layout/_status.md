---
feature: flow-layout
story: EP-21.09
route: completa
updated: 2026-11-26
---
# flow-layout: automatic layout of the flow with ELK.js (EP-21.09)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.09-layout-elk.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 (CP-09 manual) |
| Prototype (prototype) | skipped | Sem tela nova: um botão com menu de duas opções na barra aprovada na 21.08 | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-flow-model.md` | ELK behind an injected engine; worker from elkjs itself; the provider moved up so the bar can frame the view |
| Development (dev) | done | | `ui/web/src/features/flow/layout.ts` | plus elkLoader, setPositions, the Organizar menu and its hook |
| Tests (tests) | done | | `tests/flow-layout*.test.js` | 7 logic tests with the real ELK and 2 real-browser tests; CP-09 stays manual |
| Review (review) | done | | | self-review of the diff: no emojis, files under the 300-line ceiling, no static import of elkjs (tested), the layout applies to the newest document, the lock gained only elkjs; full suite 3274 of 3282, the 3 failures predate this story; one CP-07 timeout under load in a run that also had a selector regression (fixed), not seen again in 4 repeats and a clean full suite |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-26 with the user's authorization; CP-09 (manual) stays with the person; elkjs licence (EPL-2.0 OR GPL-3.0-or-later) to confirm before distributing |