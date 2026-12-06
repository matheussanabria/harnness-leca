#!/usr/bin/env node
// @ts-check
"use strict";
// Converts a DC prototype (imported from .dc.html) into a native Atelier prototype.
// Usage: node tools/dc-to-native.js <project> <source-proto-id> <target-proto-id> [--title "..."] [--force] [--drop "<css selector>"]
const path = require("path");
const { importDcAsNative } = require("../ui/server/services/dc-native/dc-native-import.service");

async function main(argv) {
  const args = argv.filter((a) => !a.startsWith("--"));
  const flag = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const [project, sourceId, targetId] = args;
  if (!project || !sourceId || !targetId) { console.error('usage: node tools/dc-to-native.js <project> <source-proto-id> <target-proto-id> [--title "..."] [--force] [--drop "<selector>"]'); return 2; }
  const repoRoot = path.resolve(__dirname, "..");
  const projectDir = path.join(process.env.HARNESS_PROJECTS_DIR || path.join(repoRoot, "projects"), project);
  const result = await importDcAsNative({
    projectDir, repoRoot, sourceId, targetId,
    title: flag("--title"), force: argv.includes("--force"),
    dropSelectors: flag("--drop") ? [flag("--drop")] : undefined,
  });
  console.log(JSON.stringify({ target: result.targetDir, files: result.files.length, report: result.report }, null, 2));
  return 0;
}

main(process.argv.slice(2)).then((code) => process.exit(code), (err) => { console.error(`dc-to-native: ${err.message}`); process.exit(1); });
