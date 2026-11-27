---
feature: diagram-actions
story: EP-21.14
route: completa
updated: 2026-11-26
---
# diagram-actions: action panel of the Mermaid diagram (EP-21.14)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.14-painel-acoes-mermaid.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-11 (CP-11 manual) |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-26; built from the real action modules |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-diagram-actions.md` | the panel in DiagramEditor; own undo history instead of the native one (shared across page fields) |
| Development (dev) | done | | `ui/web/src/islands/canvas-diagram/panel/` | none of the new files above 230 lines |
| Tests (tests) | done | | `tests/diagram-actions*.test.js` | 20 tests: 12 pure, 3 with the real Mermaid, 5 of the panel in Chrome; CP-11 stays manual |
| Review (review) | done | | | self-review of the diff: no emojis, files under 250 lines; native undo replaced after a browser test showed the page-wide stack; light-theme contrast bug of 21.04 fixed; full suite 3408 of 3416, the 3 failures predate this story |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-26 with the user's authorization; CP-11 (manual acceptance) stays with the person |