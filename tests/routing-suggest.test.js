// @ts-check
const test = require("node:test");
const assert = require("node:assert");
const { suggestRouted } = require("../tools/lib/routing/suggest");
const { GENERAL_COMBO } = require("../tools/lib/hia/combo-map");
const { resolveComboModel, resetComboMemory } = require("../tools/lib/hia/combo-routing");

const env = { HIA_COMBO_ROUTING: "true" };
const TRIGGER = "9router/harness-implementacao";

test("a task whose executor is a combo routes to that combo with its tier", () => {
  const s = suggestRouted("escreva o README do modulo");
  assert.strictEqual(s.combo, "harness-documentacao");
  assert.strictEqual(s.modelRef, "9router/harness-documentacao");
  assert.strictEqual(s.tier, "T1");
});

test("planning goes to the planning combo at T3", () => {
  const s = suggestRouted("planeje a arquitetura do novo modulo");
  assert.deepStrictEqual([s.combo, s.tier], ["harness-planejamento", "T3"]);
});

test("session-only tasks fall to the general combo, so the picked model is kept", () => {
  resetComboMemory();
  for (const prompt of ["renomeie essa variavel, correcao pontual", "rode npm test", "algo sem palavra-chave"]) {
    const s = suggestRouted(prompt);
    assert.strictEqual(s.combo, GENERAL_COMBO, prompt);
    assert.strictEqual(resolveComboModel({ engine: "opencode", model: TRIGGER, suggestion: s, env }), "", prompt);
  }
});

const RULES = "Você está no editor de Carrosséis de Instagram do harness. Regras: layout, testes, português correto, review. Para apenas conversar, responda sem o bloco.";

test("the carousel editor preamble does not decide the class", () => {
  assert.strictEqual(suggestRouted(RULES).combo, GENERAL_COMBO);
  assert.strictEqual(suggestRouted(`${RULES}\nescreva o README do modulo`).combo, "harness-documentacao");
  assert.strictEqual(suggestRouted("Lembrete do editor de Carrosséis: layout e testes.").combo, GENERAL_COMBO);
});

test("a combo task is applied end to end when the flag is on", () => {
  resetComboMemory();
  const s = suggestRouted("escreva o README do modulo");
  assert.strictEqual(resolveComboModel({ engine: "opencode", model: TRIGGER, suggestion: s, env }), "9router/harness-documentacao");
});
