// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { errorItems, newErrors } = require("../tools/types-baseline");
const { isTyped } = require("../scripts/pre-commit");

const line = (file, n, msg) => `${file}(${n},3): error TS2339: ${msg}`;
const root = path.join(path.sep, "repo");
const base = errorItems(line("tools/a.js", 1, 'Module "/repo/tools/b" has no x'), root);

test("CP-01 the same error on another line or worktree is not new", () => {
  const other = errorItems(line("tools/a.js", 40, 'Module "/other/tools/b" has no x'), path.join(path.sep, "other"));
  assert.deepEqual(newErrors(base, other), []);
});

test("CP-02 a new error is reported even when the total stays the same", () => {
  assert.deepEqual(newErrors(base, errorItems(line("tools/c.js", 1, "no y"), root)), ["tools/c.js TS2339 no y"]);
});

test("CP-03 only files covered by the type check trigger it", () => {
  for (const f of ["tools/a.js", "ui/server.js", "ui/public/js/types/w.d.ts", "scripts/check.js"]) assert.equal(isTyped(f), true, f);
  for (const f of ["tests/a.test.js", "docs/a.md", "ui/web/src/a.tsx", "scripts/lib/a.js"]) assert.equal(isTyped(f), false, f);
});

test("the order of string-literal union members does not make an error new", () => {
  const a = errorItems(line("ui/x.js", 1, "Property 'field' does not exist on type '{ field: \"category\" | \"tags\" | \"form\" }'"), root);
  const b = errorItems(line("ui/x.js", 9, "Property 'field' does not exist on type '{ field: \"category\" | \"form\" | \"tags\" }'"), root);
  assert.deepEqual(newErrors(a, b), []);
  const c = errorItems(line("ui/x.js", 9, "Property 'field' does not exist on type '{ field: \"category\" | \"other\" }'"), root);
  assert.equal(newErrors(a, c).length, 1);
});
