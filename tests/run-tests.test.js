const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { SERIAL, PARALLEL, phases, runTests } = require("../scripts/run-tests");

test("timing files run alone, after the parallel files", () => {
  const got = phases(["tests/project-meta-http.test.js", path.resolve("tests/a.test.js"), "tests\\b.test.js"]);
  assert.deepEqual(got, [
    { concurrency: PARALLEL, files: ["tests/a.test.js", "tests/b.test.js"] },
    { concurrency: 1, files: ["tests/project-meta-http.test.js"] },
  ]);
});

test("every serial file exists", () => {
  for (const file of SERIAL) assert.ok(fs.existsSync(path.join(__dirname, "..", file)), file);
});

test("a failing phase fails the run and the next phase still runs", () => {
  const calls = [];
  const code = runTests(["tests/a.test.js", SERIAL[0]], (args) => (calls.push(args), calls.length === 1 ? 1 : 0));
  assert.equal(code, 1);
  assert.equal(calls.length, 2);
});

test("a phase killed without an exit code fails the run", () => {
  assert.equal(runTests(["tests/a.test.js"], () => null), 1);
});
