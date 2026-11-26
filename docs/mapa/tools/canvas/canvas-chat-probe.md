---
domain: tools
module: canvas
feature: canvas-chat-probe
summary: Probe of real models for the canvas chat formats (<mindmap>, <board>) and Mermaid diagrams (P-109, EP-21.06).
paths: [tools/canvas-chat-probe.js, tools/lib/canvas-probe/*.js, tests/canvas-chat-probe.test.js, tests/diagram-probe.test.js, tests/diagram-probe-browser.test.js, docs/features/diagram-probe/*]
keywords: [diagram, diagrama, sonda, modelos, repair, reparo, tokens, 21.06, canvas, probe, mindmap, board, mermaid, chat bridge, P-109, opencode, validation]
updated: 2026-11-26
---
# Canvas chat probe

Runs a battery of scenarios against a real engine and judges each answer with the app's own code: the legacy bridge (`ui/public/js/modules/canvas-chat-bridge.js`) builds the prompt and extracts blocks; the island parsers (`parseOutline`, `normalizeBoardBlock`) check them. Node 24 imports the `.ts` sources directly. Default engine is the free opencode; `claude` needs `--allow-claude`.

| File | Responsibility |
|---|---|
| `tools/canvas-chat-probe.js` | CLI: `--list`, `--dry` (prompts only), `--engine`, `--model a,b`, `--only`, `--repeat`, `--allow-paid` (9Router combos, OpenRouter), `--out` (Markdown), `--raw` (answers JSON). |
| `tools/lib/canvas-probe/scenarios.js` | 14 scenarios (7 mind map, 7 board): create, expand, replace, depth, chat-only, resumed session, recovery after an ignored first reply, unsupported Mermaid type. |
| `tools/lib/canvas-probe/bridge-env.js` | Loads the bridge and the TS parsers under plain Node with a window stub. |
| `tools/lib/canvas-probe/prompts.js` | Builds the exact app prompt; approximates a resumed session with a transcript (rules not repeated). |
| `tools/lib/canvas-probe/judge.js` | Verdict and codes per answer (NO_BLOCK, WRONG_MODE, TOO_FEW_NODES, OVER_DEPTH_LIMIT, UNSUPPORTED_TYPE, NO_EDGES...). |
| `tools/lib/canvas-probe/report.js` | Markdown table per scenario and model, plus pass rate. |
| `tests/canvas-chat-probe.test.js` | Judge, prompt builder and report with canned answers (no model). |

## EP-21.06: diagrams

`--kind diagram` adds 25 Mermaid scenarios: six types at three sizes, edits with `append`, accents, an unsupported type and a chat-only question. The judge is the app itself: the real bridge extracts the block, the island's `applyBlocks` applies it (append rules included) and the real `validateDiagram` checks it in headless Chrome, because `mermaid.parse` in plain Node fails for flowchart, state, class and gantt. An answer that does not parse is sent back once with the island's own repair message; the report gives the first-try and the after-repair rate, latency, tokens (read from the `step_finish` events of `opencode run`) and the verdict against the threshold fixed before the run. Runs for several models can go in parallel processes (`--rows`) and be merged later (`--from`). Only `opencode/...-free` models run without `--allow-paid`.

| File | Responsibility |
|---|---|
| `tools/lib/canvas-probe/scenarios-diagram.js` | The 25 diagram scenarios and the open-diagram state each one starts from. |
| `tools/lib/canvas-probe/diagram-judge.js` | `judgeDiagram` (PARSE_ERROR, WRONG_TYPE, UNSUPPORTED_TYPE, TOO_FEW_NODES, LOST_CONTENT, MISSING_ADDITION, NO_BLOCK) and `countElements` per type. |
| `tools/lib/canvas-probe/mermaid-validator.js` | The app's `validateDiagram` in headless Chrome, with the `.ts` sources served type-stripped. |
| `tools/lib/canvas-probe/run.js` | One scenario against one model: first answer, judge, at most one repair, tokens and latency. |
| `tools/lib/canvas-probe/diagram-report.js` | Markdown report with the pass rates, the threshold verdict, latency and failure codes. |
| `tests/diagram-probe.test.js`, `tests/diagram-probe-browser.test.js` | Judge, run, report and token reader with canned answers; the real validator in Chrome. |
| `docs/features/diagram-probe/` | Dossier of story 21.06. |
