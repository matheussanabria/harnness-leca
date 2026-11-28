---
feature: flow-chat
story: EP-21.10
route: completa
updated: 2026-11-27
---
# flow-chat: chat creates and edits flows, the person reviews (EP-21.10)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.10-chat-flow.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 (CP-09 manual) |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-27 (review panel with the list of changes, before and after drawing, reorganize option, repair); decision: reorganize is OFF by default |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-flow-chat.md` | wiring: the flow editor publishes its state and listens to the apply event; accepting places only unplaced nodes unless reorganize is on |
| Development (dev) | done | | `ui/web/src/islands/canvas-diagram/flow/`, `ui/web/src/features/flow/`, `tools/lib/canvas-probe/` | legacy kind, pure logic, review UI, island hook, probe scenarios; none of the new files above 182 lines |
| Tests (tests) | done | | `tests/flow-chat-*.test.js`, `tests/flow-probe.test.js` | 8 kind and pure logic, 9 island logic (real ELK), 3 in Chrome, 8 probe; the older flow case of `tests/diagram-chat-browser.test.js` now expects the flow rules; CP-09 stays manual |
| Review (review) | done | | | self-review of the diff: no emojis, files under 250 lines, the chat never writes to the flow (accept is explicit), reorganize off by default, repair bounded to one automatic request per answer with a 2-minute window, a manual edit during the review drops the proposal, undo only while the document is what the chat produced |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-27 (53b43bf); CP-09 accepted by the user on 2026-11-28; Flow probe on opencode/deepseek-v4.1-flash-free passed 6 of 6 on 2026-11-28 (one repetition) |
