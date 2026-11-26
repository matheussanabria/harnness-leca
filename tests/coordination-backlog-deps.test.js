// @ts-check
// Backlog importer: an explicit `dependencias: []` means "no dependency"; only an absent line falls back to the previous story.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeTempDir } = require("./helpers/temp-dir");
const { readBacklog } = require("../tools/lib/coordination/backlog");

/** @param {Record<string, string | null>} docs story number -> frontmatter line (null = document without the line, undefined = no link) */
function backlog(docs) {
  const root = makeTempDir("harness-backlog-deps-", test);
  const dir = path.join(root, "docs", "harness-evolution");
  fs.mkdirSync(path.join(dir, "02-epics"), { recursive: true });
  const lines = [];
  for (const [number, front] of Object.entries(docs)) {
    if (front === undefined) { lines.push(`- [ ] ${number} Historia ${number}`); continue; }
    fs.writeFileSync(path.join(dir, "02-epics", `${number}.md`), `---\nid: EP-${number}\n${front ? `${front}\n` : ""}---\n# ${number}\n`);
    lines.push(`- [ ] [${number}](02-epics/${number}.md) Historia ${number}`);
  }
  fs.writeFileSync(path.join(dir, "00-index.md"), lines.join("\n"));
  return readBacklog(root);
}

test("CP-01: an explicit empty dependencias keeps the story free of dependencies", () => {
  const stories = backlog({ "22.01": "dependencias: []", "22.02": "dependencias: [EP-22.01]", "22.03": "dependencias: []" });
  assert.deepEqual(stories["EP-22.03"].dependencies, []);
});

test("CP-02: a declared dependency is kept", () => {
  const stories = backlog({ "22.01": "dependencias: []", "22.02": "dependencias: [EP-22.01]", "22.04": "dependencias: [EP-22.02, EP-22.03]" });
  assert.deepEqual(stories["EP-22.02"].dependencies, ["EP-22.01"]);
  assert.deepEqual(stories["EP-22.04"].dependencies, ["EP-22.02", "EP-22.03"]);
});

test("CP-03: a story with no dependencias line still depends on the previous one", () => {
  const stories = backlog({ "22.01": "dependencias: []", "22.02": "", "22.03": "titulo: sem a linha" });
  assert.deepEqual(stories["EP-22.02"].dependencies, ["EP-22.01"]);
  assert.deepEqual(stories["EP-22.03"].dependencies, ["EP-22.02"]);
});

test("CP-04: a story without a document keeps the sequential fallback", () => {
  const stories = backlog({ "22.01": "dependencias: []", "22.02": undefined });
  assert.deepEqual(stories["EP-22.02"].dependencies, ["EP-22.01"]);
});

test("CP-05: the first story of an epic has no dependency either way", () => {
  const stories = backlog({ "22.01": "dependencias: []", "23.01": "" });
  assert.deepEqual(stories["EP-22.01"].dependencies, []);
  assert.deepEqual(stories["EP-23.01"].dependencies, []);
});

test("CP-06: an explicit empty list as a block or with spaces also counts", () => {
  const stories = backlog({ "22.01": "dependencias: []", "22.02": "dependencias:   [ ]", "22.03": "dependencias:" });
  assert.deepEqual(stories["EP-22.02"].dependencies, []);
  assert.deepEqual(stories["EP-22.03"].dependencies, ["EP-22.02"], "a bare key with no value is not an explicit empty list");
});
