---
domain: frontend
module: chat
feature: chat-isolation
summary: Chat context isolation while an answer streams: swap guard and origin check (chat-context-isolation).
paths: [ui/public/js/modules/chat-origin-guard.js, tests/chat-origin-guard.test.js, docs/features/chat-context-isolation/*]
keywords: [chat, isolation, context, swap, origin, streaming, guard]
updated: 2026-11-27
---
# Chat context isolation

The chat state (`state.chatTurns`, `cs.currentChatFile`) is global. While an answer streams, the screen must not be swapped, and the stream finish steps run only if the screen still shows the chat that asked.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/chat-origin-guard.js` | `chatSwapBlocked` (called by `resumeExistingChat`, `resetChatSession` and the Central session actions) and `isChatOrigin` (called by the finish step of `sendChatMessage` and `runComparison`). |
| `tests/chat-origin-guard.test.js` | Tests CP-01..CP-04: blocked swap, free swap, origin check, new chat without file. |
| `docs/features/chat-context-isolation/02-bdd.feature` | BDD scenarios CP-01..CP-05; CP-05 (engine switch mid-answer) is `@manual`. |
