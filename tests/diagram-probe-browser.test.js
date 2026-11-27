// @ts-check
// EP-21.06: the probe's validator is the app's real validation in headless Chrome. It must accept what plain Node's
// mermaid.parse wrongly refuses (flowchart, state, class, gantt need a DOM) and the judge must work end to end with it.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createMermaidValidator } = require("../tools/lib/canvas-probe/mermaid-validator");
const { loadBridgeEnv } = require("../tools/lib/canvas-probe/bridge-env");
const { judgeDiagram } = require("../tools/lib/canvas-probe/diagram-judge");
const { DIAGRAM_SCENARIOS, STARTERS } = require("../tools/lib/canvas-probe/scenarios-diagram");

let validator;
let env;
test.before(async () => {
  try {
    validator = await createMermaidValidator();
    env = { ...(await loadBridgeEnv()), validate: validator.validate };
  } catch { /* no browser: every test skips */ }
});
test.after(async () => { try { await validator?.close(); } catch { /* already gone */ } });

test("CP-01: a validator whose setup fails closes the browser it opened, so the test run cannot hang", async () => {
  for (const broken of ["goto", "waitForFunction"]) {
    let closed = 0;
    const page = { route: async () => {}, goto: async () => {}, waitForFunction: async () => {}, [broken]: async () => { throw new Error(`${broken} failed`); } };
    const launch = async () => ({ browser: { newPage: async () => page, close: async () => { closed += 1; } } });
    await assert.rejects(createMermaidValidator({ launch }), new RegExp(`${broken} failed`));
    assert.equal(closed, 1, `${broken}: the browser was closed`);
  }
});

test("the real validator accepts every starter of the six types and refuses what the editor refuses", async (t) => {
  if (!validator) return t.skip("no browser available");
  for (const [family, source] of Object.entries(STARTERS)) assert.equal((await validator.validate(source)).ok, true, family);
  const bad = await validator.validate("erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ??? ITEM\n");
  assert.equal(bad.ok, false);
  assert.equal(bad.line, 3);
  assert.match(bad.message, /^Linha 3: trecho inesperado/);
  assert.match((await validator.validate('pie title X\n  "a": 1\n')).message, /não é aceito neste editor/);
});

test("the judge with the real validator: labels with accents and parentheses pass when quoted and fail when not", async (t) => {
  if (!validator) return t.skip("no browser available");
  const scenario = DIAGRAM_SCENARIOS.find((s) => s.id === "dg-accents");
  const quoted = '<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ ENDEREÇO : "possui (principal)"\n  CLIENTE ||--|| SITUAÇÃO : "está em"\n  ENDEREÇO ||--o{ SITUAÇÃO : "tem"\n</diagram>';
  const unquoted = quoted.replace('"possui (principal)"', "possui (principal)");
  const good = await judgeDiagram(env, scenario, quoted);
  assert.equal(good.verdict, "PASS", JSON.stringify(good));
  const bad = await judgeDiagram(env, scenario, unquoted);
  assert.deepEqual(bad.codes, ["PARSE_ERROR"]);
  assert.ok(bad.details.line >= 2 && bad.details.message, "the line and the message come from the real validation");
});