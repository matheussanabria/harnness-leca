// @ts-check
// Codex detection in the agent activity poll: fresh rollout files today and the day before, nothing else.
const os = require("os");
const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");

const { countCodexActive } = require("../ui/server/services/agent-activity-codex");

const NOW = new Date(2026, 10, 30, 12, 0, 0).getTime();
const MIN = 60 * 1000;
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "leca-codex-activity-"));
test.after(() => fs.rmSync(ROOT, { recursive: true, force: true }));

/** @param {string} day "YYYY/MM/DD" @param {string} name @param {number} mtimeMs */
function rollout(day, name, mtimeMs) {
  const dir = path.join(ROOT, ...day.split("/"));
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, "{}\n");
  fs.utimesSync(file, mtimeMs / 1000, mtimeMs / 1000);
}

test("counts only fresh rollout files of today and yesterday", () => {
  rollout("2026/11/30", "rollout-a.jsonl", NOW - 5 * MIN);
  rollout("2026/11/30", "rollout-b.jsonl", NOW - 90 * MIN);
  rollout("2026/11/30", "notes.txt", NOW - 1 * MIN);
  rollout("2026/11/29", "rollout-c.jsonl", NOW - 20 * MIN);
  rollout("2026/11/20", "rollout-d.jsonl", NOW - 1 * MIN);
  assert.equal(countCodexActive(ROOT, NOW), 2);
});

test("a missing sessions folder counts zero", () => {
  assert.equal(countCodexActive(path.join(ROOT, "nope"), NOW), 0);
});
