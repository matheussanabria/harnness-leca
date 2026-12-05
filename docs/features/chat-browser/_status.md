---
feature: chat-browser
story: EP-31.11
route: completa
updated: 2026-12-05
---
# chat-browser: harness-browser in the Claude chat

Approved by the user on 2026-12-04: D1, D3 and D4 of the story; D2 replaced by "confirm only what can send data". The separate visible window is story 31.12; here the browser is still headless.

Rule applied for D2: `click`, `press` and any step declaring `submits` ask; the step's own `submits: false` is not trusted. `goto` is free and a GET URL can carry data, limited by the job allow list (chosen by the agent) and the operator policy. An "always allow" answer on the card would cover every later `browser_step`.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | branch `docs/ep-31-11-chat-browser` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.11-navegador-no-chat.md` | approved |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-06 automatic, CP-07 and CP-08 manual |
| Prototype (prototype) | skipped | One switch in the existing settings popover | | |
| Dev (dev) | done | | `tools/lib/engines/claude-browser.js` | Claude only |
| Tests (tests) | done | CP-07 and CP-08 run by the user on 2026-12-05 | `tests/chat-browser.test.js` | |
| Review (review) | done | user accepted and asked for the merge on 2026-12-05 | | follow-ups: 31.14, 31.15 |
