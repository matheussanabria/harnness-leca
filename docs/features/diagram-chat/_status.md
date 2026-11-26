---
feature: diagram-chat
story: EP-21.05
route: completa
updated: 2026-11-26
---
# diagram-chat: chat creates and edits Mermaid diagrams, the person reviews (EP-21.05)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.05-chat-diagram.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 (CP-10 manual) |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-26 (review panel: before/after, explanation, accept or discard, automatic repair) |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-diagram-chat.md` | wiring: workspace gives every kind a chat context, the island hook, `harness:chat-send` for the automatic repair |
| Development (dev) | done | | `ui/public/js/modules/canvas-chat-kinds/`, `ui/web/src/islands/canvas-diagram/` | bridge 203 to 99 lines; none of the new files above 191 lines |
| Tests (tests) | done | | `tests/diagram-chat-*.test.js` | 7 legacy, 8 pure island logic (with a diff fuzz), 6 in Chrome; the 65 older bridge tests unchanged; CP-10 stays manual |
| Review (review) | done | | | self-review of the diff: no emojis, new files under 250 lines, the chat never writes to the diagram (accept is explicit), repair is bounded to one automatic request per answer with a 2-minute window, undo only while the text is the one the chat produced; full suite 3295 of 3303, the 3 failures predate this story |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-26 with the user's authorization; CP-10 (manual, with a real model) stays with the person |