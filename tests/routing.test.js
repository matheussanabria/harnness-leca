// @ts-check
const test = require("node:test");
const assert = require("node:assert");
const { route, validate, loadMatrix } = require("../tools/lib/routing/matrix");

test("matrix is valid", () => assert.deepStrictEqual(validate(loadMatrix()), []));

for (const [prompt, type, tier] of [
  ["rode npm test", "script", "T0"],
  ["onde fica o controller de chat", "lookup", "T0"],
  ["renomeie essa variavel, correcao pontual", "surgical", "T2"],
  ["escreva o README do modulo", "docs", "T1"],
  ["planeje a arquitetura do novo modulo", "plan", "T3"],
  ["implemente o endpoint de login", "implement", "T2"],
  ["algo sem palavra-chave conhecida", "general", "T2"],
]) {
  test(`routes "${prompt}" to ${type}/${tier}`, () => {
    const r = route(prompt);
    assert.strictEqual(r.type, type);
    assert.strictEqual(r.tier, tier);
  });
}

test("validate flags a broken fallback", () => {
  const m = { tiers: { T1: {} }, tasks: { general: { tier: "T1", executor: "x", limit: "y", fallback: "T9" } } };
  assert.match(validate(m).join(), /unknown fallback T9/);
});
