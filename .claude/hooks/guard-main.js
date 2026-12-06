#!/usr/bin/env node
"use strict";
// Claude Code PreToolUse hook (Edit, Write, NotebookEdit): refuses edits to code in the main checkout of this
// repository (EP-36.07). Exit 2 blocks the tool and shows stderr to the agent. If the hook itself fails, it warns
// and lets the edit through. Shell writes and other engines are covered only by the pre-commit hook.
const path = require("path");
const { editRefusal } = require("../../tools/lib/main-guard/rules");
const { inspect } = require("../../tools/lib/main-guard/checkout");

/** @param {any} event @param {Record<string, string | undefined>} env @param {string} repoDir folder of this repository */
function decide(event, env = process.env, repoDir = path.resolve(__dirname, "../..")) {
  const file = event?.tool_input?.file_path || event?.tool_input?.notebook_path;
  if (!file) return null;
  const target = inspect(path.resolve(event.cwd || process.cwd(), file));
  if (!target || target.commonDir !== inspect(repoDir)?.commonDir) return null;
  return editRefusal({ ...target, env });
}

if (require.main === module) {
  let input = "";
  process.stdin.on("data", (chunk) => { input += chunk; });
  process.stdin.on("end", () => {
    try {
      const refusal = decide(JSON.parse(input));
      if (refusal) { process.stderr.write(`${refusal}\n`); process.exitCode = 2; }
    } catch (error) {
      process.stderr.write(`guard-main skipped: ${error.message}\n`);
    }
  });
}

module.exports = { decide };
