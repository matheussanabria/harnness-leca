---
domain: frontend
module: canvas
feature: canvas-flow-chat
summary: Flow chat (EP-21.10): chat kind, merge/replace, review panel, placement on accept, repair, probe scenarios.
paths: [ui/public/js/modules/canvas-chat-kinds/flow.js, ui/web/src/features/flow/chatBlocks.ts, ui/web/src/features/flow/chatReview.ts, ui/web/src/features/flow/chatBridge.ts, ui/web/src/features/flow/chatPlace.ts, ui/web/src/islands/canvas-diagram/flow/useFlowChatBridge.ts, ui/web/src/islands/canvas-diagram/flow/FlowChatReview.tsx, ui/web/src/islands/canvas-diagram/flow/FlowReviewStage.tsx, ui/web/src/islands/canvas-diagram/flow/flow-review.css, tools/lib/canvas-probe/scenarios-flow.js, tools/lib/canvas-probe/flow-judge.js, tools/lib/canvas-probe/run-flow.js, tests/flow-chat-*.test.js, tests/flow-probe.test.js, docs/features/flow-chat/*]
keywords: [chat, flow, fluxo, merge, replace, remove, json, revisao, reparo, repair, reorganizar, sonda, probe, 21.10]
updated: 2026-11-27
---
# Flow chat (story 21.10)

The model sends only the semantic graph: `<flow mode="merge|replace">{"nodes":[{"id","type","label"}],"edges":[["from","to","sim|não?"]],"remove":[id | ["from","to"]]}</flow>`. Positions never travel. `merge` (the default) deletes nothing that is not in `remove`. The bridge answers a flow board with these rules even inside the Diagramas tab (`GUESTS` in `canvas-chat-bridge.js`). The island never writes the answer by itself (`useFlowChatBridge.ts` listens to the apply event): it plans the review, shows the changes with an Atual / Como ficaria drawing, and waits for accept or discard. "Reorganizar o desenho ao aceitar" is OFF by default: accepting only places nodes that have no position, next to the ones that stay. An answer that cannot be applied is sent back once, automatically (`harness:chat-send`, 2-minute window); the second failure shows a give-up note. Undo is one history step of the editor (Ctrl+Z, also with the focus outside the canvas), offered only while the document is what the chat produced; a manual edit during the review drops the proposal.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/canvas-chat-kinds/flow.js` | Rules, reminder, block extraction and the explanation around the blocks. |
| `ui/web/src/features/flow/chatBlocks.ts` | `parseFlowBlock` (errors in Portuguese) and `applyFlowBlocks` (merge, replace, remove, ports of a decision, params and positions kept by id). |
| `ui/web/src/features/flow/chatReview.ts` | `flowOutline` (what the chat sees), `flowChanges`, `planFlowReview` (validated with `validate.ts`), `flowRepairMessage`. |
| `ui/web/src/features/flow/chatBridge.ts` | Event names, defensive reader of the apply event, one-repair-per-answer policy, give-up note. |
| `ui/web/src/features/flow/chatPlace.ts` | `placeReviewed`: positions for the accepted flow (new nodes only, or a full ELK layout; a row below the drawing when the engine fails). |
| `ui/web/src/islands/canvas-diagram/flow/useFlowChatBridge.ts` | Publishes the graph (debounced), listens to the apply event, plans the review, repair request, accept, discard, undo. |
| `ui/web/src/islands/canvas-diagram/flow/FlowChatReview.tsx` | Review panel (explanation, notes, changes, reorganize option, accept, discard), repairing and give-up strips, undo banner. |
| `ui/web/src/islands/canvas-diagram/flow/FlowReviewStage.tsx`, `flow-review.css` | Atual / Como ficaria tabs (opens on the proposal); the after drawing is the export SVG over the canvas, with new and changed elements highlighted (`flowMarks`). |
| `tools/lib/canvas-probe/scenarios-flow.js`, `flow-judge.js`, `run-flow.js` | Probe scenarios (linear, decision, executable with a forbidden cycle, large, merge, chat-only), judge by the real review plan, run with one repair. `node tools/canvas-chat-probe.js --kind flow`. |
| `tests/flow-chat-bridge.test.js` | CP-01 to CP-08, legacy kind and pure logic. |
| `tests/flow-chat-island.test.js` | Event reader, repair policy, placement (real ELK). |
| `tests/flow-chat-browser.test.js` | Chrome and server with the real bridge: review, discard, accept without moving nodes, undo, repair once, give up. |
| `tests/flow-probe.test.js` | Probe catalog, judge, one-repair run, shared report. |
| `docs/features/flow-chat/` | Dossier: status, BDD, `03-prototype.html`. |
