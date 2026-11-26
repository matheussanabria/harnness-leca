---
domain: frontend
module: canvas
feature: canvas-diagram-chat
summary: Canvas chat bridge split per kind, plus the Mermaid diagram chat (EP-21.05): blocks, append rule, diff, review, repair.
paths: [ui/public/js/modules/canvas-chat-bridge.js, ui/public/js/modules/canvas-chat-send.js, ui/web/src/islands/canvas-diagram/useDiagramChat.ts, ui/web/src/islands/canvas-diagram/ChatReview.tsx, ui/web/src/islands/canvas-diagram/ReviewPreview.tsx, ui/web/src/islands/canvas-diagram/chat-review.css, ui/public/js/modules/canvas-chat-kinds/*.js, ui/web/src/features/diagram/chatBlocks.ts, ui/web/src/features/diagram/chatReview.ts, ui/web/src/features/diagram/lineDiff.ts, tests/diagram-chat-*.test.js, docs/features/diagram-chat/*]
keywords: [chat, canvas, bridge, diagram, mermaid, diagram block, append, replace, review, diff, antes depois, reparo, repair, 21.05]
updated: 2026-11-26
---
# Canvas chat: kinds and the diagram chat (story 21.05)

`canvas-chat-bridge.js` is the generic part (context, prompt wrapping, the `harness:canvas-apply` event). Everything specific to a kind lives in `canvas-chat-kinds/<kind>.js`: its rules, its one-line reminder, its block parser and its toast. An unknown kind is answered like a mind map, as before. The island of each kind talks to the bridge only through the window events `harness:canvas-state` and `harness:canvas-apply`.

For `diagram` the apply event also carries `explanation`, the words the model wrote around the blocks. The island never applies the blocks by itself (`useDiagramChat.ts` listens to the event): it validates the result, shows the person the before/after and waits for accept or discard (an invalid result is sent back to the model once, automatically).

| File | Responsibility |
|---|---|
| `ui/public/js/modules/canvas-chat-bridge.js` | Generic bridge: context, state event, prompt wrapping (rules once, reminder after), apply event, toast. Under 150 lines. |
| `ui/public/js/modules/canvas-chat-kinds/shared.js` | Inline-only notice, block limits, fence stripping, `extractTagged`, `dropSupersededBlocks`, the `ChatKind` type. |
| `ui/public/js/modules/canvas-chat-kinds/mindmap.js`, `board.js`, `carousel.js` | The three older kinds, moved out of the bridge without changing behaviour. |
| `ui/public/js/modules/canvas-chat-kinds/diagram.js` | `<diagram mode="replace\|append">`: rules (types, quotes, replace is complete, append only for some types), extraction (no mode means replace), `explainDiagramReply`. |
| `ui/web/src/features/diagram/chatBlocks.ts` | Island side: defensive reader of the apply event, `APPEND_TYPES`, `applyBlocks` (append grows flowchart, sequence, class, ER; state and gantt fall back to replace with a note; repeated header ignored). |
| `ui/web/src/features/diagram/lineDiff.ts` | Line diff (Myers, minimal, cost follows the number of edits; coarse block past 2000 edits). |
| `ui/web/src/features/diagram/chatReview.ts` | `planReview` (validate, diff, notes), one-repair-per-answer policy, the automatic repair message and the give-up note. |
| `tests/diagram-chat-bridge.test.js` | Legacy side: extraction, supersede, prompt, apply event, other kinds unchanged, bridge size. |
| `tests/diagram-chat-island.test.js` | Island side: event reading, append rule, diff (with a fuzz against a plain LCS), review plan, repair policy. |
| `docs/features/diagram-chat/` | Dossier of story 21.05: `_status.md`, `02-bdd.feature`, `03-prototype.html`. |
| `ui/public/js/modules/canvas-chat-send.js` | `harness:chat-send`: lets an island send a message through the Studio chat pipeline (fills `#studioChatInput` and calls `sendChatMessage(\"studio\", { displayText })`); only the open board may use it. |
| `ui/web/src/islands/canvas-diagram/useDiagramChat.ts` | Publishes the diagram to the chat (debounced), listens to the apply event, plans the review, sends the automatic repair request once, keeps one undo step (valid while the text is what the chat produced, Ctrl+Z outside inputs). |
| `ui/web/src/islands/canvas-diagram/ChatReview.tsx` | The review panel (explanation, notes, before/after with collapsed unchanged runs, accept, discard), the repairing strip, the give-up note, the undo banner. |
| `ui/web/src/islands/canvas-diagram/ReviewPreview.tsx`, `chat-review.css` | Right pane with the Atual / Como ficaria tabs (the after drawing has its own engine) and the review styles. |
| `tests/diagram-chat-browser.test.js` | Chrome and server, with the real legacy bridge: prompt, review, discard, accept, undo, repair once, give up, flow untouched (CP-03 and CP-05 to CP-09). |
