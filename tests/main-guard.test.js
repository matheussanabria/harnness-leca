// Main stays free for merges (EP-36.07), on throwaway repositories.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const store = require("../tools/lib/exec-log/store");
const { decide } = require("../.claude/hooks/guard-main");
const { mainProblems } = require("../scripts/lib/main-gate");
const { sandboxGit, initSandboxRepo } = require("./helpers/git-sandbox");

// The pre-commit hook exports GIT_*; the code under test must see only the throwaway repository.
for (const key of Object.keys(process.env)) if (key.startsWith("GIT_")) delete process.env[key];
const base = { kind: "pending", title: "Fazer X", summary: "Algo." };

function run(cwd, ...args) {
  const r = sandboxGit(cwd, args);
  assert.equal(r.status, 0, `${args.join(" ")}: ${r.stderr}`);
}
function put(root, rel, text) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "main-guard-"));
  initSandboxRepo(root, { branch: "main" });
  put(root, ".gitignore", "local/\n.worktrees/\n");
  put(root, "src/a.js", "1\n");
  put(root, "docs/executive/log.jsonl", `${JSON.stringify({ id: "L-0001", ts: "2026-01-01T00:00:00Z", ...base, evidence: [] })}\n`);
  run(root, "add", "-A");
  run(root, "commit", "-qm", "base");
  return root;
}
const logOf = (root) => store.logFile(root);

test("CP-01: two branches add log entries and merge without conflict", () => {
  const root = repo();
  for (const branch of ["a", "b"]) {
    run(root, "checkout", "-q", "-b", branch, "main");
    store.appendEntry(logOf(root), { ...base, title: branch });
    run(root, "add", "-A");
    run(root, "commit", "-qm", branch);
  }
  run(root, "checkout", "-q", "main");
  run(root, "merge", "-q", "--no-ff", "a");
  run(root, "merge", "-q", "--no-ff", "b");
  assert.deepEqual(store.readEntries(logOf(root)).map((e) => e.title).sort(), ["Fazer X", "a", "b"]);
});

test("CP-02: legacy lines and new files are read together, legacy first", () => {
  const root = repo();
  const { entry } = store.appendEntry(logOf(root), base);
  assert.deepEqual(store.readEntries(logOf(root)).map((e) => e.id), ["L-0001", entry.id]);
});

test("CP-03: resolves points to a legacy id and to a new id", () => {
  const root = repo();
  const { entry } = store.appendEntry(logOf(root), base);
  for (const resolves of ["L-0001", entry.id]) store.appendEntry(logOf(root), { ...base, kind: "delivery", resolves });
  assert.deepEqual(store.openItems(store.readEntries(logOf(root))), []);
});

test("CP-04: a new line in the frozen log is refused, except in a merge", () => {
  const root = repo();
  run(root, "checkout", "-q", "-b", "feat");
  fs.appendFileSync(logOf(root), "{}\n");
  run(root, "add", "-A");
  assert.match(mainProblems(root, {}).join(), /log\.jsonl: frozen file.*exec-log\.js add/);
  put(root, ".git/MERGE_HEAD", "0".repeat(40));
  assert.deepEqual(mainProblems(root, {}), []);
});

test("CP-05: editing code is refused in the main checkout and accepted in a worktree", () => {
  const root = repo();
  const edit = (file) => decide({ tool_input: { file_path: path.join(root, file) } }, {}, root);
  assert.match(edit("src/a.js"), /src\/a\.js is in the main checkout.*git worktree add/);
  assert.match(edit("src/new/b.js"), /main checkout/);
  assert.equal(edit("docs/x.md"), null);
  assert.equal(edit("local/data.json"), null);
  run(root, "worktree", "add", "-q", ".worktrees/w", "-b", "w");
  assert.equal(edit(".worktrees/w/src/a.js"), null);
  assert.equal(decide({ tool_input: { file_path: path.join(repo(), "src/a.js") } }, {}, root), null, "another repository");
});

test("CP-06: a code commit on main is refused; docs and merges pass", () => {
  const root = repo();
  put(root, "docs/x.md", "x\n");
  run(root, "add", "-A");
  assert.deepEqual(mainProblems(root, {}), []);
  fs.rmSync(path.join(root, "src/a.js"));
  run(root, "add", "-A");
  assert.match(mainProblems(root, {}).join(), /^src\/a\.js: code is not committed directly on main/);
  put(root, ".git/MERGE_HEAD", "0".repeat(40));
  assert.deepEqual(mainProblems(root, {}), []);
});

test("CP-07: HARNESS_ALLOW_MAIN=1 lets the edit and the commit through", () => {
  const root = repo();
  const env = { HARNESS_ALLOW_MAIN: "1" };
  put(root, "src/a.js", "2\n");
  run(root, "add", "-A");
  assert.deepEqual(mainProblems(root, env), []);
  assert.equal(decide({ tool_input: { file_path: path.join(root, "src/a.js") } }, env, root), null);
});
