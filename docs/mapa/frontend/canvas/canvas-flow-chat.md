---
domain: frontend
module: canvas
feature: canvas-flow-chat
summary: Flow chat (EP-21.10): the flow kind of the canvas chat, compact JSON blocks, merge and replace, review plan.
paths: [ui/public/js/modules/canvas-chat-kinds/flow.js, ui/web/src/features/flow/chatBlocks.ts, ui/web/src/features/flow/chatReview.ts, tests/flow-chat-bridge.test.js, docs/features/flow-chat/*]
keywords: [chat, flow, fluxo, merge, replace, remove, json, revisao, reparo, repair, 21.10]
updated: 2026-11-27
---
# Flow chat (story 21.10)

The model sends only the semantic graph: `<flow mode="merge|replace">{"nodes":[{"id","type","label"}],"edges":[["from","to","sim|não?"]],"remove":[id | ["from","to"]]}</flow>`. Positions never travel. `merge` (the default) deletes nothing that is not in `remove`. The bridge answers a flow board with these rules even inside the Diagramas tab (`GUESTS` in `canvas-chat-bridge.js`). The editor side (state, review panel, layout on accept) is not built yet: the prototype awaits approval.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/canvas-chat-kinds/flow.js` | Rules, reminder, block extraction and the explanation around the blocks. |
| `ui/web/src/features/flow/chatBlocks.ts` | `parseFlowBlock` (errors in Portuguese) and `applyFlowBlocks` (merge, replace, remove, ports of a decision, params and positions kept by id). |
| `ui/web/src/features/flow/chatReview.ts` | `flowOutline` (what the chat sees), `flowChanges`, `planFlowReview` (validated with `validate.ts`), `flowRepairMessage`. |
| `tests/flow-chat-bridge.test.js` | CP-01 to CP-08. |
| `docs/features/flow-chat/` | Dossier: status, BDD, `03-prototype.html`. |
