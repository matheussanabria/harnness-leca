#!/usr/bin/env node
// @ts-check
// Runs every browser test with the islands built and fails when any of them is skipped
// (docs/features/testes-navegador/02-bdd.feature). A skipped browser test proves nothing about the screen.
//   npm run test:browser
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const MARK = /no (Chrome or Edge|browser) available/;

/** Test files that skip themselves without a browser or a built island. */
function browserTests(dir = path.join(ROOT, "tests")) {
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".test.js") && (f.endsWith("-browser.test.js") || MARK.test(fs.readFileSync(path.join(dir, f), "utf8"))))
    .filter((f) => f !== "browser-suite.test.js")
    .sort().map((f) => path.join(dir, f));
}

/** Reads a TAP report: names of skipped tests and the number of failures. */
function readTap(tap) {
  const skipped = tap.split(/\r?\n/).filter((l) => /^\s*(not )?ok \d+ .*# SKIP/i.test(l)).map((l) => l.trim().replace(/^(not )?ok \d+ - /, ""));
  const failed = Number(/^# fail (\d+)/m.exec(tap)?.[1] ?? NaN);
  return { skipped, failed };
}

/** Green only with a complete report, zero failures and zero skips. */
function verdict(status, { skipped, failed }) {
  return status === 0 && failed === 0 && skipped.length === 0 ? 0 : 1;
}

function main() {
  const build = spawnSync("npm", ["run", "build:web"], { cwd: ROOT, stdio: "inherit", shell: true });
  if (build.status !== 0) return 1;
  const files = browserTests();
  const run = spawnSync(process.execPath, ["--test", "--test-concurrency=2", "--test-reporter=tap", ...files], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const report = readTap(run.stdout || "");
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  console.log(`\nbrowser tests: ${files.length} files, ${report.failed} failed, ${report.skipped.length} skipped`);
  for (const name of report.skipped) console.log(`  skipped: ${name}`);
  return verdict(run.status ?? 1, report);
}

module.exports = { browserTests, readTap, verdict };
if (require.main === module) process.exitCode = main();
