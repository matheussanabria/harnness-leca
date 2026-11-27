---
domain: frontend
module: chat
feature: chat-performance
summary: Chat stays light while an answer streams: one redraw per frame, markdown cache, project switch guard.
paths: [ui/public/js/modules/chat-render-scheduler.js, ui/public/js/modules/chat-md-cache.js, ui/public/js/modules/chat-streaming-marker.js, tests/chat-stream-performance.test.js, docs/features/chat-stream-performance/*]
keywords: [chat, performance, render, raf, hidden, tab, markdown, cache, reattach, stale, project, switch]
updated: 2026-11-27
---
# Chat performance while streaming

Chunks of an answer used to rebuild the whole history, and returning to a tab always dropped a healthy reader. Now chunks only mark the chat dirty; the redraw runs once per frame and not at all in a hidden tab.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/chat-render-scheduler.js` | `createRenderScheduler` (one redraw per animation frame, none while hidden, one when the tab returns, `cancel`) and the shared `scheduleChatRender` / `cancelChatRender` used by `chat-send.js` and `chat-send-compare.js`. |
| `ui/public/js/modules/chat-md-cache.js` | `createMarkdownCache` (LRU, never caches the streaming turn) and `cachedMd`, used by `chat-render.js` instead of `md()`. |
| `ui/public/js/modules/chat-streaming-marker.js` | `markChatStreaming`: registers the answer in flight as an unsaved change of its project, so the project switch asks first (shared unsaved dialog). |
| `tests/chat-stream-performance.test.js` | Tests CP-01..CP-08: scheduler, hidden tab, cancel, markdown cache, stale check, fast reattach, hidden-tab reattach, project switch guard. |
| `docs/features/chat-stream-performance/02-bdd.feature` | BDD scenarios CP-01..CP-09; CP-09 (background tab in a real browser) is `@manual`. |
