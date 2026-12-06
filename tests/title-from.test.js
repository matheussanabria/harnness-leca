const test = require("node:test");
const assert = require("node:assert");
const { titleFrom } = require("../tools/lib/text");

test("drops the injected project context and keeps the user question", () => {
  const raw = "# Instrucoes\nlongo contexto...\nPergunta do usuário:\npreciso de ajuda. efetuei a baixa da empresa X no sistema";
  assert.strictEqual(titleFrom(raw), "preciso de ajuda.");
});

test("cuts long text at a word boundary with an ellipsis", () => {
  const t = titleFrom("efetuei a baixa da empresa e agora preciso conferir todos os lancamentos contabeis do periodo");
  assert.ok(t.length <= 61 && t.endsWith("…") && !t.includes("  "));
});

test("strips pasted_content and system-reminder blocks", () => {
  const t = titleFrom("<system-reminder>ruido</system-reminder> Corrigir o botao <pasted_content id=\"a\">xxx</pasted_content>");
  assert.ok(!/ruido|pasted/.test(t));
  assert.ok(t.startsWith("Corrigir o botao"));
});

test("empty input gives an empty title", () => assert.strictEqual(titleFrom(""), ""));
