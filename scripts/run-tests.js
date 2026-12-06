#!/usr/bin/env node
// @ts-check
// Test runner used by `npm test` and the pre-commit hook: ordinary files run in parallel, then the
// files that measure time or render real video run one at a time, so machine load does not fail them.
//
//   node scripts/run-tests.js [test files...]   (no arguments: every tests/*.test.js)
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PARALLEL = 4;
const SERIAL = ["tests/motion-export-capture.test.js", "tests/project-meta-http.test.js"];

/** @param {string} file */
const relative = (file) => path.relative(ROOT, path.resolve(ROOT, file)).replace(/\\/g, "/");

const allTests = () => fs.readdirSync(path.join(ROOT, "tests")).filter((f) => f.endsWith(".test.js")).sort().map((f) => `tests/${f}`);

/** @param {string[]} files */
function phases(files) {
  const list = files.map(relative);
  return [
    { concurrency: PARALLEL, files: list.filter((f) => !SERIAL.includes(f)) },
    { concurrency: 1, files: list.filter((f) => SERIAL.includes(f)) },
  ].filter((phase) => phase.files.length);
}

/**
 * Runs every phase even after a failure, so one run reports all broken files.
 * @param {string[]} files
 * @param {(args: string[]) => number | null} [spawn]
 * @returns {number} exit code
 */
function runTests(files, spawn = (args) => spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" }).status) {
  let code = 0;
  for (const phase of phases(files)) {
    if (spawn(["--test", `--test-concurrency=${phase.concurrency}`, ...phase.files]) !== 0) code = 1;
  }
  return code;
}

module.exports = { SERIAL, PARALLEL, phases, runTests };
if (require.main === module) {
  const args = process.argv.slice(2);
  process.exitCode = runTests(args.length ? args : allTests());
}
