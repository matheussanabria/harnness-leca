#!/usr/bin/env node
// @ts-check
"use strict";
// P-109 and EP-21.06: checks whether real models obey the chat formats of the Canvas bridges (<mindmap>, <board>, <diagram>).
// Builds the real prompt, asks the engine, and judges the answer with the app's own extractors, parsers and validation.
const fs = require("node:fs");
const { opt, flag, CliError, runAsScript } = require("./lib/cli");
const { SCENARIOS } = require("./lib/canvas-probe/scenarios");
const { DIAGRAM_SCENARIOS, stateOf } = require("./lib/canvas-probe/scenarios-diagram");
const { FLOW_SCENARIOS, stateOf: flowStateOf } = require("./lib/canvas-probe/scenarios-flow");
const { loadBridgeEnv } = require("./lib/canvas-probe/bridge-env");
const { buildPrompt } = require("./lib/canvas-probe/prompts");
const { toMarkdown } = require("./lib/canvas-probe/report");
const { toDiagramReport } = require("./lib/canvas-probe/diagram-report");
const { runDiagram, runLegacy, createErrorBreaker } = require("./lib/canvas-probe/run");
const { runFlow } = require("./lib/canvas-probe/run-flow");

const USAGE = `Usage: node tools/canvas-chat-probe.js [--kind legacy|diagram|flow|all] [--list] [--dry] [--engine opencode|claude --allow-claude] [--allow-paid]
  [--model a,b] [--only id,id] [--repeat n] [--no-repair] [--max-errors n] [--rows file.json] [--from a.json,b.json] [--date AAAA-MM-DD] [--note text] [--out file.md] [--raw file.json]
  --max-errors  stop after this many call errors in a row (default 5): a usage limit or an outage, not the model
  --kind    legacy (default): the 14 mind-map and board scenarios; diagram: the Mermaid diagram scenarios (with one automatic repair); flow: the <flow> scenarios of the Flow editor (EP-21.10, also one repair); all
  --dry     print the prompts without calling any model
  --rows    write the result rows as JSON (one process per model can run in parallel; merge them later with --from)
  --from    build the report from rows files, without calling any model
  --allow-paid  lets opencode use non-free models (9router combos, openrouter); they may cost
  claude    only runs with --allow-claude (it spends quota); the default engine is the free opencode`;

/** @param {string} kind */
function pick(kind) {
  if (!["legacy", "diagram", "flow", "all"].includes(kind)) throw new CliError(USAGE);
  return [
    ...(kind === "legacy" || kind === "all" ? SCENARIOS : []),
    ...(kind === "diagram" || kind === "all" ? DIAGRAM_SCENARIOS : []),
    ...(kind === "flow" || kind === "all" ? FLOW_SCENARIOS : []),
  ];
}

/** @param {any[]} rows @param {string[]} argv */
function report(rows, argv) {
  const hasDiagram = rows.some((r) => /^(?:dg|fl)-/.test(String(r.scenario)));
  return hasDiagram ? toDiagramReport(rows, { date: opt("date", argv) || undefined, note: opt("note", argv) || undefined }) : toMarkdown(rows);
}

/** @param {string[]} argv */
async function main(argv, io = console) {
  if (opt("from", argv)) {
    const rows = /** @type {string} */ (opt("from", argv)).split(",").flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
    const markdown = report(rows, argv);
    io.log(markdown);
    if (opt("out", argv)) fs.writeFileSync(/** @type {string} */ (opt("out", argv)), `${markdown}\n`);
    return;
  }
  const kind = opt("kind", argv) || "legacy";
  if (flag("list", argv)) return pick(kind).forEach((s) => io.log(`${s.id}\t${s.kind}\t${s.request}`));
  const engine = opt("engine", argv) || "opencode";
  if (engine === "claude" && !flag("allow-claude", argv)) throw new CliError("Refused: the claude engine spends quota; pass --allow-claude to confirm.");
  if (!["opencode", "claude"].includes(engine)) throw new CliError(USAGE);
  const only = (opt("only", argv) || "").split(",").filter(Boolean);
  const scenarios = pick(kind).filter((s) => !only.length || only.includes(s.id));
  if (!scenarios.length) throw new CliError(`No scenario matches --only. ${USAGE}`);
  const env = await loadBridgeEnv();

  if (flag("dry", argv)) {
    for (const s of scenarios) io.log(`===== ${s.id} =====\n${buildPrompt(env, s.kind === "diagram" ? { ...s, state: stateOf(s) } : s.kind === "flow" ? { ...s, state: flowStateOf(env, s) } : s)}\n`);
    return;
  }
  const { askDetailed, DEFAULT_OPENCODE_MODEL } = require("./lib/llm");
  const models = (opt("model", argv) || (engine === "opencode" ? DEFAULT_OPENCODE_MODEL : "")).split(",");
  const repeat = Math.max(1, Number(opt("repeat", argv)) || 1);
  const allowPaid = flag("allow-paid", argv);
  const repair = !flag("no-repair", argv);
  /** @type {{ validate: Function, close: () => Promise<void> } | null} */
  let validator = null;
  if (scenarios.some((s) => s.kind === "diagram")) validator = await require("./lib/canvas-probe/mermaid-validator").createMermaidValidator();
  const runEnv = { ...env, validate: (/** @type {string} */ source) => /** @type {any} */ (validator).validate(source) };
  /** @type {any[]} */ const rows = [];
  const breaker = createErrorBreaker(Math.max(1, Number(opt("max-errors", argv)) || 5));
  let aborted = "";
  try {
    probing: for (const model of models) {
      for (const scenario of scenarios) {
        for (let run = 1; run <= repeat; run += 1) {
          const args = { env: runEnv, ask: askDetailed, model: model || engine, scenario, run, allowPaid, engine };
          const withModel = { ...args, model: model || undefined };
          const row = scenario.kind === "diagram" ? await runDiagram({ ...withModel, repair }) : scenario.kind === "flow" ? await runFlow({ ...withModel, repair }) : await runLegacy(withModel);
          rows.push({ ...row, model: model || engine });
          io.log(`${model || engine} ${scenario.id} #${run}: ${row.verdict}${row.repaired ? " (after repair)" : ""} ${(row.codes || []).filter((/** @type {string} */ c) => !c.startsWith("note:")).join(",") || row.error || ""}`);
          if (breaker.record(row)) {
            aborted = String(row.error);
            break probing;
          }
        }
      }
    }
  } finally {
    if (validator) await validator.close();
  }
  const markdown = report(rows, argv);
  io.log(`\n${markdown}`);
  if (opt("out", argv)) fs.writeFileSync(/** @type {string} */ (opt("out", argv)), `${markdown}\n`);
  if (opt("rows", argv)) fs.writeFileSync(/** @type {string} */ (opt("rows", argv)), JSON.stringify(rows, null, 2));
  if (opt("raw", argv)) fs.writeFileSync(/** @type {string} */ (opt("raw", argv)), JSON.stringify(rows.map((r) => ({ model: r.model, scenario: r.scenario, run: r.run, source: r.details && r.details.source })), null, 2));
  // The rows and the report were already written: what was measured is kept.
  if (aborted) throw new CliError(`Stopped: too many call errors in a row. Last error: ${aborted}`);
}

module.exports = { main };
if (require.main === module) runAsScript(main);