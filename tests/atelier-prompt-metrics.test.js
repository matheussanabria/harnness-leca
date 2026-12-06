const test = require("node:test");
const assert = require("node:assert");
const { measurePrompt, formatPromptMetrics } = require("../ui/server/services/atelier-prompt-metrics.service");

const context = [
  "## Design System (OBRIGATORIO)", "### form", "## Prototype map \"p\"", "## Estado ATUAL do protótipo",
  "### styles/proto.css (vivo)", ".a{}", "### screens/home.html", "<main></main>", "## Regras para continuar este protótipo", "- x",
].join("\n");

test("CP-01: each block is measured and the total adds up to what was sent", () => {
  const s = measurePrompt({ context, instruction: "abc", request: "muda a cor" });
  for (const k of ["guia", "mapa", "css", "telas", "regras"]) assert.ok(s[k] > 0, k);
  assert.strictEqual(s.outros, 0);
  assert.strictEqual(s.total, context.length + 3 + 10);
});

test("CP-02: an empty prototype or an engine without text instruction gives zeros, not an error", () => {
  const s = measurePrompt({ context: "", request: "oi" });
  assert.strictEqual(s.instrucoes, 0);
  assert.strictEqual(s.total, 2);
});

test("CP-03: the log line has sizes and session state, never the content", () => {
  const line = formatPromptMetrics(measurePrompt({ context, request: "segredo-do-pedido" }), { resumed: true });
  assert.match(line, /sessao=retomada .*css=\d+ .*total=\d+ tokens_estimados=\d+/);
  assert.ok(!line.includes("segredo-do-pedido") && !line.includes("<main>"));
});
