---
domain: tools
module: browser-spike
feature: ep-31-browser-spike
summary: Spike EP-31.00 comparing own playwright-core layer (A) with the agent-browser CLI (B) on fixture tasks.
paths: [docs/features/ep-31-browser-spike/*, docs/features/ep-31-browser-spike/fixtures/*, docs/features/ep-31-browser-spike/results/*]
keywords: [browser, spike, EP-31.00, playwright-core, agent-browser, ariaSnapshot, snapshot, refs, mcp, harness-browser, prompt injection]
updated: 2026-11-30
---
# EP-31.00 browser interface spike

Local only; own `package.json` and gitignored `node_modules/`. Run with `node run.mjs [task...]` from the folder after `npm install`.

| File | Responsibility |
|---|---|
| `docs/features/ep-31-browser-spike/report.md` | Method, results, injection findings, Windows gotchas and the recommendation. |
| `docs/features/ep-31-browser-spike/run.mjs` | Runs every task 3 times for A and B, writes `results/results.json`, prints the markdown table. |
| `docs/features/ep-31-browser-spike/tasks.mjs` | The six scripted tasks plus a real-network one, written once against a common interface. |
| `docs/features/ep-31-browser-spike/iface-a.mjs` | Approach A: playwright-core, `ariaSnapshot({mode:'ai'})`, refs by `aria-ref`. |
| `docs/features/ep-31-browser-spike/iface-b.mjs` | Approach B: wrapper around the `agent-browser` native CLI, one session per daemon. |
| `docs/features/ep-31-browser-spike/recorder.mjs` | Records each tool call with wall time and snapshot size. |
| `docs/features/ep-31-browser-spike/server.mjs` | Fixture server on 127.0.0.1 (table pages, CSV download, login cookie, register API). |
| `docs/features/ep-31-browser-spike/fixtures/*.html` | Static pages: form, dynamic modal, download, prompt injection, login. |
| `docs/features/ep-31-browser-spike/results/results.json` | Raw per-run numbers behind the report. |
