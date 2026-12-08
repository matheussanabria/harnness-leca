#!/usr/bin/env node
"use strict";
// Claude Code PostToolUse hook (Edit, Write): after a prototype screen or head.html is edited on disk, audits the
// prototype shell. Exit 2 shows stderr to the agent so it fixes the divergence in the same turn. Never blocks on failure.
const path = require("path");
const { auditPrototype, shellMessage } = require("../../ui/server/services/proto-shell-check.service");

const SCREEN = /^(.*[\\/]prototypes[\\/][^\\/]+)[\\/]screens[\\/][^\\/]+\.html$/;

/** @param {any} event @returns {string|null} message for the agent */
function decide(event) {
  const file = String(event?.tool_input?.file_path || "");
  const m = SCREEN.exec(file);
  if (!m) return null;
  const protoDir = path.resolve(event.cwd || process.cwd(), m[1]);
  const { reference, results } = auditPrototype(protoDir);
  const bad = results.filter((r) => r.findings.length);
  return reference && bad.length ? bad.map((r) => shellMessage(r.screenId, reference, r.findings)).join("\n\n") : null;
}

if (require.main === module) {
  let input = "";
  process.stdin.on("data", (c) => { input += c; });
  process.stdin.on("end", () => {
    try {
      const message = decide(JSON.parse(input));
      if (message) { process.stderr.write(`${message}\n`); process.exitCode = 2; }
    } catch (error) { process.stderr.write(`proto-shell skipped: ${error.message}\n`); }
  });
}
module.exports = { decide };
