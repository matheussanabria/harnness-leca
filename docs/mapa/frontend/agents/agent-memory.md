---
domain: frontend
module: agents
feature: agent-memory
summary: Per-agent memory, craft lesson queue, their API and the Agents page Memory tab (EP-33.04/05).
paths: [tools/lib/memory/agent-*.js, tools/lib/memory/lessons.js, tools/lib/memory/search.js, tools/lib/memory/search-cli.js, tools/lib/memory/essential.js, ui/server/db/memory-index.js, tests/memory-search.test.js, ui/server/controllers/agent-memory.controller.js, ui/server/routes/agent-memory.routes.js, ui/public/agentes.html, ui/public/js/agentes/*.js, ui/public/css/agentes.css, tests/memory-agent.test.js, tests/agent-memory-http.test.js]
keywords: [search, essential, sqlite, fts, agent, memory, craft, lesson, approval, agentes, ep-33]
updated: 2026-12-04
---
# Agent memory

| File | Responsibility |
|---|---|
| `tools/lib/memory/agent-scope.js` | Agent lookup, project and craft memory folders, save and recall with refusals. |
| `tools/lib/memory/lessons.js` | Lesson queue: propose, list, approve or reject one at a time. |
| `tools/lib/memory/agent-cli.js` | `memory.js save/recall/propose --agent`; no approve command. |
| `ui/server/controllers/agent-memory.controller.js` | Agents list with manifest name and skills, memory view, lesson proposal and decision. |
| `ui/server/routes/agent-memory.routes.js` | Routes under `/api/project/:slug/agents`. |
| `ui/public/agentes.html` | Agents page at `/agentes`. |
| `ui/public/js/agentes/agentes-page.js` | Selection, loading, decisions and errors. |
| `ui/public/js/agentes/agentes-view.js` | Escaped markup of the Memory tab. |
| `ui/public/css/agentes.css` | Page styles over the consumo tokens. |
| `tests/memory-agent.test.js` | Isolation, secrets, lesson queue and CLI. |
| `tests/agent-memory-http.test.js` | API, origin protection and page address. |
| `tools/lib/memory/search.js` | Search over global, project, agent and craft memory; rebuild (EP-33.19). |
| `ui/server/db/memory-index.js` | Disposable FTS5 index in `data/memory-index.sqlite`. |
| `tools/lib/memory/essential.js` | Essential mark in the item file and its cap of 10. |
| `tools/lib/memory/search-cli.js` | `memory.js search`. |
| `ui/public/js/agentes/agentes-search.js` | Search box, filters, mark button and reindex. |
| `tests/memory-search.test.js` | CP-17 to CP-21, cap and broken index. |
