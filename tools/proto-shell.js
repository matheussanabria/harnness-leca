#!/usr/bin/env node
"use strict";
// Audits header, side navigation and footer of every screen of a prototype against its reference screen.
// Usage: node tools/proto-shell.js check <prototype-folder>   (exit 1 when any screen diverges)
const { auditPrototype, shellMessage } = require("../ui/server/services/proto-shell-check.service");

/** @param {string[]} argv @returns {number} exit code */
function main(argv) {
  const [cmd, dir] = argv;
  if (cmd !== "check" || !dir) { process.stderr.write("Usage: node tools/proto-shell.js check <prototype-folder>\n"); return 2; }
  const { reference, results } = auditPrototype(dir);
  if (!reference) { process.stdout.write("Shell rule off: add metadata.shell.reference to proto.json to enable it.\n"); return 0; }
  const bad = results.filter((r) => r.findings.length);
  for (const r of bad) process.stderr.write(`${shellMessage(r.screenId, reference, r.findings)}\n\n`);
  process.stdout.write(`${results.length - bad.length}/${results.length} screens follow the shell of "${reference}".\n`);
  return bad.length ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main };
