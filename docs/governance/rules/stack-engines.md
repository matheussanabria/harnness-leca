# Rules: stack, engines and coordination (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-48 Frontend stack
- Rule: The frontend moves incrementally to React 19 + TypeScript + Vite + Biome (ADR-011); the Canvas is the first island. Legacy ES modules in `ui/public/` stay until their area is migrated.
- Scope: harness-leca. Reason: ADR-011. Checked: Biome and tsc gates for the islands in scripts/pre-commit.js (scripts/lib/web-gates.js).
- Sources: PI:26.

### R-49 Backend shape and the 405 gate
- Rule: The backend is Node (`ui/server/`: router, controllers, services). `ui/server.js` answers 405 to PUT/DELETE unless the route is allowlisted; a new PUT/DELETE route must be added to the allowlist.
- Scope: harness-leca. Reason: router-only tests miss the gate (reference memory http-method-gate-put-delete). Checked: tests/canvas-server-methods.test.js.
- Sources: PI:27.

### R-50 Test runner
- Rule: Tests run with `npm test` (`node:test`).
- Scope: harness-leca. Reason: not stated. Checked: package.json:35; pre-commit runs affected tests, pre-push the full suite. Note: React islands are typed and linted (R-48) but have no component test runner (C6).
- Sources: PI:14.

### R-51 Multi-agent coordination protocol
- Rule: At start read the provider inbox (`projects/<active>/coordination/inbox/<provider>.md` or `node tools/coordination.js inbox --provider <p>`). Before editing a story register ownership with `claim` then `start` (`heartbeat` on long work); finish with `complete --evidence <file-or-command>`; transfer with `handoff`, warn with `notify`. `state.json` is canonical; `STATUS.md`, `context/coordination.md` and `inbox/*.md` are generated projections, never edited by hand. Do not assume which providers are enabled: read `providers.<id>.enabled`.
- Scope: harness-leca. Reason: avoid file conflicts between parallel agents (M-p project memory scrum-multiagent-flow). Checked: tools/coordination.js (scope-checked claims).
- Sources: AG:43-48.

### R-52 No automatic AI dispatch
- Rule: `autoDispatch` stays off: no AI process starts without authorization.
- Scope: harness-leca. Reason: not stated. Checked: tools/lib/coordination/config.js:8,15 (default false).
- Sources: AG:46.

### R-53 New skills follow the DAI skill architecture
- Rule: New skills follow the DAI skill architecture (`../dai/skills/00-skill-architecture/`), are created with `skill-architect` and synced to `../dai/skills/<domain>/<skill-id>/`.
- Scope: harness-leca. Reason: not stated. Checked: manual.
- Sources: AG:47.

### R-54 Engines without the hook load context by hand
- Rule: At the start of each task an engine without the hook reads `projects/.active`, then `global/instructions.md`, `global/memory.md`, `projects/<active>/instructions.md`, `projects/<active>/memory.md` (if they exist), lists `projects/<active>/context/` and opens files only when relevant. Codex and OpenCode instead receive the generated block in `projects/<slug>/AGENTS.md`.
- Scope: repo. Reason: only Claude Code has the injection hook (AG:3). Checked: tools/export-context.js; see RF4 finding in the working extraction (the block does not carry `global/instructions.md` or `CLAUDE.md`).
- Sources: AG:3-9; EC:30-49.
