---
domain: backend
module: chat
feature: chat-manager
summary: Chat manager: list chats per project, suggest a better project, move chats between projects (CLI and /conversas).
paths: [tools/chats.js, tools/lib/chat-manager/inventory.js, tools/lib/chat-manager/move.js, tools/lib/chat-manager/moved.js, tools/lib/chat-manager/suggest.js, ui/server/controllers/chat-manager.controller.js, ui/public/conversas.html, ui/public/css/conversas.css, ui/public/js/conversas/conversas-api.js, ui/public/js/conversas/conversas-view.js, ui/public/js/conversas/conversas-page.js, tests/chat-manager.test.js, tests/chat-manager-api.test.js]
keywords: [chat, conversas, mover, projeto errado, gestor, suggest, tombstone, moved]
updated: 2026-11-27
---
# Chat manager

Fixes chats filed in the wrong project. A chat is the `projects/<slug>/chats/*.md` file plus its row in `chat_conversations` (messages and engine sessions follow the conversation id), so a move touches both. The importers rebuild a chat from its source folder into the project that folder points at, so each move leaves a tombstone (`chats/.moved.json`, keyed by the session short id) that `writeChat` follows to the destination, so new turns keep arriving there (a broken trail writes nothing); moving a chat back clears it.

| File | Responsibility |
|---|---|
| `tools/chats.js` | CLI: `list`, `suggest --project`, `move --from --to --file [--dry-run] [--no-db]`; `HARNESS_PROJECTS_DIR` overrides the projects folder. |
| `tools/lib/chat-manager/inventory.js` | Lists projects and chats (header read only), reads the opening excerpt, derives the session short id. |
| `tools/lib/chat-manager/move.js` | Moves the file (numeric suffix on a name clash, never overwrites), updates the database row first and rolls it back if the rename fails. |
| `tools/lib/chat-manager/moved.js` | Tombstone file read/write/clear (`chats/.moved.json`) and `destinationOf`, which follows chained moves. |
| `tools/lib/chat-manager/suggest.js` | No-model suggestion: TF-IDF and cosine against each project profile (slug, instructions, memory, context names, chat titles); only suggests on a clear margin and with enough text. |
| `ui/server/controllers/chat-manager.controller.js` | `GET /api/chat-manager/projects|chats|suggestions`, `POST /api/chat-manager/move` (up to 200 files, per-file result). |
| `ui/public/conversas.html`, `ui/public/css/conversas.css` | The `/conversas` page and its styles. |
| `ui/public/js/conversas/conversas-api.js` | Browser calls to the API; every call fails soft. |
| `ui/public/js/conversas/conversas-view.js` | Escaped table and option rendering. |
| `ui/public/js/conversas/conversas-page.js` | Page controller: source project, all or suggestions tab, selection, move. |
| `tests/chat-manager.test.js` | Move, tombstone vs importer, name clash, refusals, database follow, suggestion, CLI dry-run. |
| `tests/chat-manager-api.test.js` | API over a real server: list, filter, move with database row, refusals, page served. |

Also touched: `tools/lib/chat-store.js` (tombstone check in `writeChat`), `ui/server/db/repos/chat.repo.js` (`moveConversation`), `ui/server/routes/chat.routes.js`, `ui/server/controllers/static.controller.js` (`/conversas`), `ui/public/js/shared/app-header.js` (nav item).
