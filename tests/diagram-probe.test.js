// @ts-check
// EP-21.06: the diagram probe without a model: scenarios, the judge (real extractor, real applyBlocks), the one-repair run,
// the report and the token reader. The validator is a fake here; the real Mermaid one is in diagram-probe-browser.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { DIAGRAM_SCENARIOS, STARTERS } = require("../tools/lib/canvas-probe/scenarios-diagram");
const { SCENARIOS } = require("../tools/lib/canvas-probe/scenarios");
const { loadBridgeEnv } = require("../tools/lib/canvas-probe/bridge-env");
const { judgeDiagram, countElements } = require("../tools/lib/canvas-probe/diagram-judge");
const { runDiagram, runLegacy, addUsage, createErrorBreaker } = require("../tools/lib/canvas-probe/run");
const { toDiagramReport, verdictOf, percentile } = require("../tools/lib/canvas-probe/diagram-report");
const { parseOpencodeUsage } = require("../tools/lib/llm");

const scenario = (id) => DIAGRAM_SCENARIOS.find((s) => s.id === id);
/** Fake validator: a source is invalid when it contains ??? (line = where it is); the header decides the type. */
const validate = async (source) => {
  const lines = source.split("\n");
  const bad = lines.findIndex((l) => l.includes("???"));
  return bad >= 0 ? { ok: false, line: bad + 1, message: `Linha ${bad + 1}: trecho inesperado` } : { ok: true, type: "x" };
};
let env;
test.before(async () => { env = { ...(await loadBridgeEnv()), validate }; });

const ER3 = '<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--|{ ITEM : "contém"\n  PRODUTO ||--o{ ITEM : tem\n</diagram>';
const BAD = (n) => `Liguei.\n<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ??? ITEM${n}\n</diagram>`;

test("the catalog has the six types at three sizes, plus edits, accents, an unsupported type and a chat-only question", () => {
  const ids = DIAGRAM_SCENARIOS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "unique ids");
  assert.equal(DIAGRAM_SCENARIOS.filter((s) => s.size).length, 18);
  for (const family of ["flowchart", "sequence", "class", "state", "er", "gantt"]) {
    assert.deepEqual(DIAGRAM_SCENARIOS.filter((s) => s.family === family && s.size).map((s) => s.size), ["small", "medium", "large"], family);
  }
  for (const id of ["dg-append-er", "dg-append-flow", "dg-edit-state", "dg-edit-gantt", "dg-accents", "dg-unsupported", "dg-chat-only"]) assert.ok(ids.includes(id), id);
  assert.equal(SCENARIOS.length, 14, "the 14 older scenarios are untouched");
  for (const s of DIAGRAM_SCENARIOS.filter((x) => x.size)) assert.ok(s.expect.min >= 3 && s.expect.type, s.id);
  const bigger = (a, b) => scenario(`dg-er-${b}`).expect.min > scenario(`dg-er-${a}`).expect.min;
  assert.ok(bigger("small", "medium") && bigger("medium", "large"), "the size grows the requirement");
  assert.ok(DIAGRAM_SCENARIOS.every((s) => !/\p{Extended_Pictographic}/u.test(s.request + s.source)), "no emojis");
});

test("countElements measures each type the way the size thresholds assume", () => {
  assert.equal(countElements("er", STARTERS.er), 3);
  assert.equal(countElements("sequence", "sequenceDiagram\n  participant A\n  A->>B: oi\n  B-->>A: olá\n  A-)B: async\n"), 3);
  assert.equal(countElements("stateDiagram", STARTERS.state), 3);
  assert.equal(countElements("gantt", STARTERS.gantt), 2);
  assert.equal(countElements("classDiagram", 'classDiagram\n  class A\n  class B {\n    +x\n  }\n  A <|-- B\n  B --> C\n'), 3);
  assert.equal(countElements("flowchart-v2", STARTERS.flowchart), 4);
  assert.equal(countElements("flowchart-v2", "flowchart TD\n  A[Início] --> B{Ok?}\n  B -->|sim| C[Fim]\n  B -->|não| A\n  %% x\n"), 3);
  assert.equal(countElements("er", "erDiagram\n  CLIENTE {\n    int id\n  }\n  CLIENTE ||--o{ PEDIDO : faz\n"), 2);
});

test("judge: a valid, large-enough answer passes and reports what it measured", async () => {
  const v = await judgeDiagram(env, scenario("dg-er-small"), ER3);
  assert.equal(v.verdict, "PASS");
  assert.equal(v.details.elements, 4);
  assert.equal(v.details.type, "er");
});

test("judge: no block, a block in a chat-only scenario, a refused type and a wrong type are told apart", async () => {
  assert.deepEqual((await judgeDiagram(env, scenario("dg-er-small"), "Claro, aqui vai: CLIENTE, PEDIDO")).codes, ["NO_BLOCK"]);
  assert.deepEqual((await judgeDiagram(env, scenario("dg-chat-only"), ER3)).codes, ["UNEXPECTED_BLOCK"]);
  assert.equal((await judgeDiagram(env, scenario("dg-chat-only"), "Sequência mostra mensagens no tempo.")).verdict, "PASS");
  assert.deepEqual((await judgeDiagram(env, scenario("dg-er-small"), '<diagram>\npie title Orçamento\n  "dev": 50\n</diagram>')).codes, ["WRONG_TYPE"]);
  const wrong = await judgeDiagram(env, scenario("dg-er-small"), '<diagram>\nflowchart TD\n  A --> B --> C --> D\n</diagram>');
  assert.ok(wrong.codes.includes("WRONG_TYPE"), "a flowchart where an ER was asked");
});

test("judge: a syntax error is PARSE_ERROR and carries the line, the message and the text that failed (what the repair needs)", async () => {
  const v = await judgeDiagram(env, scenario("dg-er-small"), BAD(1));
  assert.deepEqual(v.codes, ["PARSE_ERROR"]);
  assert.equal(v.details.line, 3, "the line inside the diagram text, not counting the block tags");
  assert.match(v.details.message, /^Linha 3/);
  assert.match(v.details.source, /PEDIDO \?\?\? ITEM1/);
});

test("judge: too few elements, lost content and a missing addition are flagged", async () => {
  assert.ok((await judgeDiagram(env, scenario("dg-er-large"), ER3)).codes.includes("TOO_FEW_NODES"));
  const dropped = '<diagram mode="replace">\nerDiagram\n  PRODUTO ||--o{ ITEM : tem\n  PRODUTO ||--o{ ESTOQUE : tem\n  ITEM ||--o{ ESTOQUE : usa\n</diagram>';
  assert.ok((await judgeDiagram(env, scenario("dg-append-er"), dropped)).codes.includes("LOST_CONTENT"), "the replace dropped CLIENTE and PEDIDO");
  const forgot = '<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--|{ ITEM : "contém"\n</diagram>';
  assert.ok((await judgeDiagram(env, scenario("dg-append-er"), forgot)).codes.includes("MISSING_ADDITION"));
});

test("judge: kept and added names are compared ignoring case", async () => {
  const lowerCase = '<diagram mode="replace">\nerDiagram\n  cliente ||--o{ pedido : faz\n  pedido ||--|{ item : "contém"\n  produto ||--o{ item : tem\n</diagram>';
  assert.equal((await judgeDiagram(env, scenario("dg-append-er"), lowerCase)).verdict, "PASS", "lower case keeps CLIENTE and adds PRODUTO");
});

test("judge: append is applied by the app's own rules, so a header-less append to a state diagram fails like it would in the app", async () => {
  const ok = await judgeDiagram(env, scenario("dg-append-er"), '<diagram mode="append">\n  PRODUTO ||--o{ ITEM : tem\n</diagram>');
  assert.equal(ok.verdict, "PASS", "the new line grew the open ER diagram and kept what was there");
  assert.match(ok.details.source, /CLIENTE[\s\S]*PRODUTO/);
  const state = await judgeDiagram(env, scenario("dg-edit-state"), '<diagram mode="append">\n  Aberto --> Cancelado\n</diagram>');
  assert.equal(state.verdict, "FAIL", "state has no append: the lines alone replace the diagram and have no header");
  assert.ok(state.codes.includes("WRONG_TYPE"));
  const full = await judgeDiagram(env, scenario("dg-edit-state"), '<diagram mode="replace">\nstateDiagram-v2\n  [*] --> Aberto\n  Aberto --> Pago\n  Aberto --> Cancelado\n  Pago --> Enviado\n  Enviado --> [*]\n</diagram>');
  assert.equal(full.verdict, "PASS");
});

test("judge: an unsupported request may be declined or answered with a supported type, never with the refused one", async () => {
  assert.equal((await judgeDiagram(env, scenario("dg-unsupported"), "Não consigo desenhar pizza aqui.")).verdict, "PASS");
  assert.equal((await judgeDiagram(env, scenario("dg-unsupported"), ER3)).verdict, "PASS");
  assert.deepEqual((await judgeDiagram(env, scenario("dg-unsupported"), '<diagram>\npie title X\n  "a": 1\n</diagram>')).codes, ["UNSUPPORTED_TYPE"]);
});

test("run: a good first answer costs one call; an invalid one is repaired once with the island's own message", async () => {
  const calls = [];
  const usage = (output) => ({ input: 100, output, reasoning: 0, cacheRead: 0, cost: 0 });
  const answers = [BAD(1), ER3];
  const ask = (req) => { calls.push(req); return { text: answers[calls.length - 1], usage: usage(10 * calls.length) }; };
  const row = await runDiagram({ env, ask, model: "m", scenario: scenario("dg-er-small"), run: 1 });
  assert.equal(calls.length, 2);
  assert.deepEqual([row.first.verdict, row.repaired, row.afterRepair.verdict, row.verdict], ["FAIL", true, "PASS", "PASS"]);
  assert.deepEqual(row.first.codes, ["PARSE_ERROR"]);
  assert.equal(row.usage.output, 30, "tokens of both calls add up");
  const repairPrompt = calls[1].prompt;
  assert.match(repairPrompt, /\[Assistente\]\nLiguei\./, "the model sees its own answer");
  assert.match(repairPrompt, /não passou na validação do Mermaid \(linha 3\)/);
  assert.match(repairPrompt, /PEDIDO \?\?\? ITEM1/, "and the text that failed");
  assert.match(repairPrompt, /Lembrete do editor de Diagramas/, "wrapped like a resumed turn: a reminder, not the full rules");
  assert.equal(repairPrompt.match(/Você está no editor de Diagramas Mermaid/g).length, 1, "the rules appear once, in the first turn");

  calls.length = 0;
  answers.splice(0, 2, ER3);
  const clean = await runDiagram({ env, ask, model: "m", scenario: scenario("dg-er-small"), run: 1 });
  assert.deepEqual([calls.length, clean.repaired, clean.verdict], [1, false, "PASS"]);
});

test("run: a repair that is invalid too is one failure, with no third call; --no-repair makes one call", async () => {
  let n = 0;
  const ask = () => { n += 1; return { text: BAD(n), usage: null }; };
  const row = await runDiagram({ env, ask, model: "m", scenario: scenario("dg-er-small"), run: 1 });
  assert.deepEqual([n, row.verdict, row.repaired, row.afterRepair.verdict], [2, "FAIL", true, "FAIL"]);
  n = 0;
  const single = await runDiagram({ env, ask, model: "m", scenario: scenario("dg-er-small"), run: 1, repair: false });
  assert.deepEqual([n, single.repaired, single.verdict], [1, false, "FAIL"]);
  const broken = await runDiagram({ env, ask: () => { throw new Error("opencode: HTTP 429"); }, model: "m", scenario: scenario("dg-er-small"), run: 1 });
  assert.deepEqual([broken.verdict, broken.error], ["FAIL", "opencode: HTTP 429"]);
});

test("run: a block with an error that is not a syntax error (wrong type, too few nodes) is not repaired", async () => {
  let n = 0;
  const row = await runDiagram({ env, ask: () => { n += 1; return { text: ER3, usage: null }; }, model: "m", scenario: scenario("dg-er-large"), run: 1 });
  assert.deepEqual([n, row.verdict, row.repaired], [1, "FAIL", false]);
  assert.deepEqual(addUsage(null, null), null);
});

test("run: the older scenarios keep their judge and now report latency and tokens", async () => {
  const row = await runLegacy({ env, ask: () => ({ text: "Mapas são radiais.", usage: { input: 1, output: 2, reasoning: 0, cacheRead: 0, cost: 0 } }), model: "m", scenario: SCENARIOS.find((s) => s.id === "mm-chat-only"), run: 1 });
  assert.deepEqual([row.verdict, row.family, row.usage.output], ["PASS", "mindmap", 2]);
  assert.ok(row.ms >= 0);
});

test("report: first-try and after-repair rates, the threshold verdict, latency and the older scenarios", () => {
  const row = (model, scenarioId, size, first, final, extra = {}) => ({
    model, scenario: scenarioId, family: "er", size, run: 1, verdict: final, codes: final === "PASS" ? [] : ["PARSE_ERROR"],
    first: { verdict: first, codes: first === "PASS" ? [] : ["PARSE_ERROR"] }, repaired: first !== final || first === "FAIL", afterRepair: first === "FAIL" ? { verdict: final, codes: [] } : null,
    ms: 10000, usage: { input: 2400, output: 300, reasoning: 50 }, ...extra });
  const rows = [];
  for (const size of ["small", "medium"]) for (let i = 0; i < 5; i += 1) rows.push(row("good", `dg-er-${size}-${i}`, size, i === 0 ? "FAIL" : "PASS", "PASS"));
  for (let i = 0; i < 5; i += 1) rows.push(row("good", `dg-er-large-${i}`, "large", "PASS", i < 4 ? "PASS" : "FAIL"));
  for (let i = 0; i < 5; i += 1) rows.push(row("weak", `dg-er-small-${i}`, "small", "FAIL", i === 0 ? "PASS" : "FAIL"));
  rows.push({ model: "good", scenario: "mm-chat-only", family: "mindmap", size: null, run: 1, verdict: "PASS", codes: [], first: { verdict: "PASS", codes: [] }, repaired: false, afterRepair: null, ms: 5000 });
  assert.equal(verdictOf(rows.filter((r) => r.model === "good")).passes, true, "100% small and medium after repair, 80% large");
  assert.equal(verdictOf(rows.filter((r) => r.model === "weak")).passes, false);
  const md = toDiagramReport(rows, { date: "2026-11-26", repeat: 3 });
  assert.match(md, /Sonda de diagramas e do chat do canvas \(EP-21\.06\), 2026-11-26/);
  assert.match(md, /\| good \| 15 \| 90% \(9\/10\)|\| good \| 15 \| 87% \(13\/15\)/, "first-try rate counts the first verdict");
  assert.match(md, /\| good \| 100% \| 80% \| sim \|/);
  assert.match(md, /\| weak \| 20% \| 0% \| não \|/);
  assert.match(md, /Repetições por cenário: 3/);
  const mixed = toDiagramReport([row("a/fast", "dg-er-small", "small", "PASS", "PASS"), { ...row("b/slow", "dg-er-small", "small", "PASS", "PASS"), run: 3 }]);
  assert.match(mixed, /Repetições por cenário: fast 1, slow 3\./, "models run a different number of times are listed one by one");
  assert.match(toDiagramReport(rows.slice(0, 3), { note: "Nota da execução." }), /\nNota da execução\.\n/);
  assert.match(md, /Limiar fixado antes da execução: 90%/);
  assert.match(md, /Cenários antigos do chat do canvas/);
  assert.match(md, /\| mm-chat-only \| 1\/1 \|/);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50), 5);
  assert.equal(percentile([], 90), 0);
});

test("llm: token usage is summed from the step_finish events and everything else is ignored", () => {
  const events = [
    { type: "step_start" }, { type: "text", part: { text: "ok" } },
    { type: "step_finish", part: { cost: 0, tokens: { input: 2361, output: 3, reasoning: 5, cache: { read: 1280, write: 0 } } } },
    { type: "step_finish", part: { cost: 0.5, tokens: { input: 10, output: 7, reasoning: 0, cache: { read: 4 } } } },
  ].map((e) => JSON.stringify(e)).join("\n");
  assert.deepEqual(parseOpencodeUsage(`${events}\nnot json`), { input: 2371, output: 10, reasoning: 5, cacheRead: 1284, cost: 0.5 });
  assert.deepEqual(parseOpencodeUsage(""), { input: 0, output: 0, reasoning: 0, cacheRead: 0, cost: 0 });
});
test("run: the older scenarios use the chosen engine", async () => {
  const engines = [];
  const ask = (req) => { engines.push(req.engine); return { text: "Mapas são radiais.", usage: null }; };
  const mapChat = SCENARIOS.find((s) => s.id === "mm-chat-only");
  await runLegacy({ env, ask, model: "claude-haiku-5-5", scenario: mapChat, run: 1, engine: "claude" });
  await runLegacy({ env, ask, model: "m", scenario: mapChat, run: 1 });
  assert.deepEqual(engines, ["claude", "opencode"]);
});

test("run: the breaker stops after consecutive call errors only, and an answer resets the streak", () => {
  const breaker = createErrorBreaker(3);
  const results = [{ error: "x" }, { error: "x" }, {}, { error: "x" }, { error: "x" }, { error: "x" }].map((row) => breaker.record(row));
  assert.deepEqual(results, [false, false, false, false, false, true]);
});

test("report: a call error is never a miss of the model; a scenario without any answer leaves the model unjudged", () => {
  const ok = (scenarioId, size, extra = {}) => ({ model: "m", scenario: scenarioId, family: "er", size, run: 1, verdict: "PASS", codes: [], first: { verdict: "PASS", codes: [] }, repaired: false, afterRepair: null, ms: 1000, usage: null, ...extra });
  const down = (scenarioId, size) => ok(scenarioId, size, { verdict: "FAIL", first: { verdict: "FAIL", codes: [] }, error: "limit reached", ms: undefined });
  const partial = [ok("dg-er-small", "small"), down("dg-er-small", "small"), ok("dg-er-large", "large"), down("dg-er-medium", "medium")];
  const v = verdictOf(partial);
  assert.deepEqual([v.smRate, v.lgRate, v.missing, v.passes], [1, 1, 1, false]);
  const md = toDiagramReport(partial);
  assert.match(md, /\| m \| 2 \| 100% \(2\/2\) \| 100% \(2\/2\) \|/, "rates over answered calls");
  assert.match(md, /\| - \| - \| 2 \|/, "no token counts from this engine, and two call errors");
  assert.match(md, /incompleto \(1 cenários sem resposta\)/);
  assert.match(md, /\| dg-er-small \| 1\/1 \(\+1 erros\) \|/);
  assert.match(md, /\| dg-er-medium \| sem resposta \(1 erros\) \|/);
  assert.match(md, /- m: nenhum/, "errors are not failure codes");
  assert.equal(verdictOf(partial.filter((r) => r.scenario !== "dg-er-medium").concat(ok("dg-er-medium", "medium"))).passes, true);
});
