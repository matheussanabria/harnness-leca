#!/usr/bin/env node
// @ts-check
"use strict";
// Who should execute this task? Prints tier, executor, limit and fallback from the routing matrix.
//   node tools/route.js "run npm test"        human-readable answer
//   node tools/route.js "..." --json          machine-readable
//   node tools/route.js --table               the whole matrix
//   node tools/route.js --check               validate the matrix (exit 1 on problems)
const { flag, CliError, runAsScript } = require("./lib/cli");
const { loadMatrix, route, validate } = require("./lib/routing/matrix");

/** @param {string[]} argv @param {Console} io */
function main(argv, io) {
  const matrix = loadMatrix();
  if (flag("check", argv)) {
    const errors = validate(matrix);
    if (errors.length) throw new CliError(errors.join("\n"));
    return io.log("routing matrix ok");
  }
  if (flag("table", argv)) {
    for (const [name, t] of Object.entries(matrix.tasks)) io.log(`${name.padEnd(12)} ${t.tier}  ${t.executor}`);
    return;
  }
  const prompt = argv.filter((a) => !a.startsWith("--")).join(" ").trim();
  if (!prompt) throw new CliError('Usage: node tools/route.js "<task description>" [--json] | --table | --check');
  const r = route(prompt, { matrix });
  if (flag("json", argv)) return io.log(JSON.stringify(r));
  io.log(`${r.type} -> ${r.tier} (${r.label}) | executor: ${r.executor}${r.claude ? ` | model: ${r.claude}` : ""}`);
  io.log(`limit: ${r.limit}`);
  if (r.fallback) io.log(`fallback: ${r.fallback.tier}${r.fallback.claude ? ` (${r.fallback.claude})` : ""}`);
}

module.exports = { main };
if (require.main === module) runAsScript(main);
