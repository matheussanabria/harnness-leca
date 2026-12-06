const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { browserTests, readTap, verdict } = require("../scripts/test-browser");

const GREEN = "ok 1 - opens the screen\n# fail 0\n";

test("CP-01: a report with every browser test run and passing is green", () => {
  assert.strictEqual(verdict(0, readTap(GREEN)), 0);
});

test("CP-02: a skipped browser test turns the run red and is named", () => {
  const report = readTap("ok 1 - saves the slide # SKIP no browser available\n# fail 0\n");
  assert.deepStrictEqual(report.skipped, ["saves the slide # SKIP no browser available"]);
  assert.strictEqual(verdict(0, report), 1);
});

test("CP-03: a failure or an incomplete report is red", () => {
  assert.strictEqual(verdict(1, readTap("not ok 1 - x\n# fail 1\n")), 1);
  assert.strictEqual(verdict(0, readTap("")), 1);
});

test("CP-04: the suite picks up the browser test files", () => {
  const names = browserTests().map((f) => path.basename(f));
  assert.ok(names.includes("carousel-browser.test.js"));
  assert.ok(!names.includes("browser-suite.test.js"));
});
