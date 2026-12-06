---
domain: tools
module: browser-mcp
feature: browser-mcp
summary: harness-browser stdio MCP server (EP-31.05): browser tools for any agent, host client and per-engine config snippets.
paths: [tools/browser-mcp.js, tools/lib/browser-mcp/*.js, tests/browser-mcp.test.js, tests/browser-interactive.test.js, tests/helpers/browser-mcp-harness.js, tools/lib/engines/claude-browser.js, tools/lib/engines/claude-browser-card.js, ui/server/controllers/chat-browser.controller.js, ui/public/js/modules/chat-browser-switch.js, tests/chat-browser.test.js]
keywords: [mcp, browser, harness-browser, agent, openbot, codex, gemini, opencode, claude, navegador, ep-31]
updated: 2026-12-01
---
# harness-browser MCP server (EP-31.05)

Rules: `docs/harness-evolution/03-decisions/ADR-022-browser-runtime.md` (decision 4). Dossier: `docs/features/browser-mcp/`. Register it in an engine with the snippet from `node tools/browser-mcp.js --config <claude|codex|gemini|opencode>`; nothing is written automatically.

| File | Responsibility |
|---|---|
| `tools/browser-mcp.js` | Stdio JSON-RPC server (initialize, ping, tools/list, tools/call) with no dependencies; `--config <engine>` prints the registration snippet. |
| `tools/lib/browser-mcp/tools.js` | The 9 tools (`browser_start`, `browser_step`, `browser_snapshot`, `browser_status`, `browser_events`, `browser_finish`, `browser_evidence`, `browser_cancel`, `browser_list`), requester from `HARNESS_BROWSER_ENGINE`/`HARNESS_BROWSER_AGENT_ID`, snapshot returned as a second text block. |
| `tools/lib/browser-mcp/fence-results.js` | EP-31.06: fences extracted values and error messages in steps, status, list and journal before they reach the agent, and evidence text (EP-31.04). |
| `tools/lib/browser-mcp/host-client.js` | Loopback calls to the engine host with its token; host down or token refused become `host_unavailable` / `host_token_refused`, never a throw. |
| `tools/lib/browser-mcp/engine-config.js` | Registration snippets for Claude (`.mcp.json` / project `mcp.json`), Gemini (`settings.json`), OpenCode (`opencode.json`) and Codex (`config.toml`). |
| `tests/browser-mcp.test.js` | CP-01, CP-07 to CP-09: tool list, invalid steps, engine configs, host down. |
| `tests/browser-interactive.test.js` | CP-02 to CP-06 and CP-10 against a real Chrome or Edge through the MCP child process. |
| `tests/helpers/browser-mcp-harness.js` | In-process test host on a free port with a temp token file, and a stdio MCP client. |
| `tools/lib/engines/claude-browser.js` | EP-31.11: adds `harness-browser` to the Claude chat (opt-in `navegador` in mcp.json) and decides which `browser_step` skips the permission card. |
| `tools/lib/engines/claude-browser-card.js` | EP-31.11: permission card text of a `browser_step`: action, element and page. |
| `ui/server/controllers/chat-browser.controller.js` | EP-31.11: GET and POST `/api/project/:slug/chat-browser`, the per-project switch and host status. |
| `ui/public/js/modules/chat-browser-switch.js` | EP-31.11: the Navegador switch in the chat settings popover. |
| `tests/chat-browser.test.js` | EP-31.11: CP-01 to CP-06. |
