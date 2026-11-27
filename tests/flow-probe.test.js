// @ts-check
// EP-21.10: the flow scenarios of the canvas chat probe without a model: the catalog, the judge (real extractor, real
// review plan of the island with its validation and forbidden cycles), the one-repair run and the shared report.
const test = require("node:test");
const assert = require("node:assert/strict");
const { FLOW_SCENARIOS, stateOf } = require("../tools/lib/canvas-probe/scenarios-flow");
const { loadBridgeEnv } = require("../tools/lib/canvas-probe/bridge-env");
const { judgeFlow } = require("../tools/lib/canvas-probe/flow-judge");
const { runFlow } = require("../tools/lib/canvas-probe/run-flow");
const { toDiagramReport } = require("../tools/lib/canvas-probe/diagram-report");

const scenario = (id) => FLOW_SCENARIOS.find((s) => s.id === id);
let env;
test.before(async () => { env = await loadBridgeEnv(); });
const flow = (patch, mode = "merge") => `Fiz.\n<flow mode="${mode}">\n${JSON.stringify(patch)}\n</flow>`;
const usage = (output) => ({ input: 100, output, reasoning: 0, cacheRead: 0, cost: 0 });

const LINEAR = flow({ nodes: [["inicio", "start", "Início"], ["a", "step", "Pedir e-mail"], ["b", "step", "Enviar link"], ["c", "step", "Definir senha"], ["fim", "end", "Fim"]].map(([id, type, label]) => ({ id, type, label })), edges: [["inicio", "a"], ["a", "b"], ["b", "c"], ["c", "fim"]] }, "replace");
const INSERT = flow({ nodes: [{ id: "revisar", type: "agent", label: "Revisar" }], edges: [["escrever", "revisar"], ["revisar", "publicar"]], remove: [["escrever", "publicar"]] });
const LOOP = flow({ nodes: [{ id: "revisar", type: "agent", label: "Revisar" }], edges: [["analisar", "revisar"], ["revisar", "fim"], ["revisar", "coletar"]], remove: [["analisar", "fim"]] });
const NO_LOOP = flow({ nodes: [{ id: "revisar", type: "agent", label: "Revisar" }], edges: [["analisar", "revisar"], ["revisar", "fim"]], remove: [["analisar", "fim"]] });

test("the catalog covers linear, with decision, executable with a forbidden cycle, large, merge and a chat-only question", () => {
  assert.deepEqual(FLOW_SCENARIOS.map((s) => s.id), ["fl-linear-small", "fl-decision-medium", "fl-executable-cycle", "fl-large", "fl-merge", "fl-chat-only"]);
  assert.deepEqual(FLOW_SCENARIOS.filter((s) => s.size).map((s) => s.size), ["small", "medium", "large"]);
  assert.equal(scenario("fl-executable-cycle").open.purpose, "executable");
  assert.ok(scenario("fl-large").expect.min >= 18);
  assert.ok(FLOW_SCENARIOS.every((s) => s.kind === "flow" && !/\p{Extended_Pictographic}/u.test(s.request)), "no emojis");
});

test("the prompt carries the flow rules and the graph of the open flow, never positions", () => {
  const { buildPrompt } = require("../tools/lib/canvas-probe/prompts");
  const merge = scenario("fl-merge");
  const state = stateOf(env, merge);
  assert.match(state.outline, /^Finalidade: documentação\nNós:\n- inicio \(start\): Início/);
  const prompt = buildPrompt(env, { ...merge, state });
  assert.match(prompt, /Você está no editor de Fluxos/);
  assert.match(prompt, /- escrever -> publicar/);
  assert.doesNotMatch(prompt, /"x":|"y":|positions/);
  assert.match(prompt, /Pedido do usuário:\nColoque um passo Revisar/);
});

test("judge: a valid linear flow and a valid merge pass; what was measured is reported", async () => {
  const linear = await judgeFlow(env, scenario("fl-linear-small"), LINEAR);
  assert.deepEqual([linear.verdict, linear.codes, linear.details.nodes], ["PASS", [], 5]);
  const merge = await judgeFlow(env, scenario("fl-merge"), INSERT);
  assert.deepEqual([merge.verdict, merge.codes, merge.details.nodes], ["PASS", [], 5]);
});

test("judge: no block, a block in a chat-only scenario, too few nodes and a merge that forgot the addition are told apart", async () => {
  assert.deepEqual((await judgeFlow(env, scenario("fl-merge"), "Claro, vou fazer.")).codes, ["NO_BLOCK"]);
  assert.deepEqual((await judgeFlow(env, scenario("fl-chat-only"), "A decisão tem duas saídas.")).codes, []);
  assert.deepEqual((await judgeFlow(env, scenario("fl-chat-only"), INSERT)).codes, ["UNEXPECTED_BLOCK"]);
  assert.ok((await judgeFlow(env, scenario("fl-large"), LINEAR)).codes.includes("TOO_FEW_NODES"));
  assert.ok((await judgeFlow(env, scenario("fl-large"), LINEAR)).codes.includes("TOO_FEW_DECISIONS"));
  const rename = flow({ nodes: [{ id: "fim", label: "Encerrado" }] });
  assert.ok((await judgeFlow(env, scenario("fl-merge"), rename)).codes.includes("MISSING_ADDITION"));
});

test("judge: a cycle in an executable flow, a dangling edge and bad JSON are PARSE_ERROR with the problems the repair needs", async () => {
  const cycle = await judgeFlow(env, scenario("fl-executable-cycle"), LOOP);
  assert.deepEqual(cycle.codes, ["PARSE_ERROR"]);
  assert.match(cycle.details.errors[0], /ciclos/);
  const dangling = await judgeFlow(env, scenario("fl-merge"), flow({ edges: [["escrever", "fantasma"]] }));
  assert.match(dangling.details.errors[0], /não existe/);
  assert.equal(dangling.details.blocks[0].mode, "merge");
  assert.deepEqual((await judgeFlow(env, scenario("fl-merge"), '<flow mode="merge">{nodes:</flow>')).codes, ["PARSE_ERROR"]);
  assert.equal((await judgeFlow(env, scenario("fl-executable-cycle"), NO_LOOP)).verdict, "PASS");
});

test("run: the forbidden cycle is repaired once with the island's own message; a clean answer costs one call", async () => {
  const calls = [];
  const answers = [LOOP, NO_LOOP];
  const ask = (req) => { calls.push(req); return { text: answers[calls.length - 1], usage: usage(10 * calls.length) }; };
  const row = await runFlow({ env, ask, model: "m", scenario: scenario("fl-executable-cycle"), run: 1 });
  assert.equal(calls.length, 2);
  assert.deepEqual([row.first.verdict, row.repaired, row.afterRepair.verdict, row.verdict], ["FAIL", true, "PASS", "PASS"]);
  assert.equal(row.usage.output, 30);
  const repair = calls[1].prompt;
  assert.match(repair, /\[Assistente\]\nFiz\./);
  assert.match(repair, /O fluxo que você enviou não pôde ser aplicado\. Problemas:\n- .*ciclos/);
  assert.match(repair, /<flow mode="merge">/, "the block the model sent comes back");
  assert.match(repair, /Lembrete do editor de Fluxos/);
  assert.equal(repair.match(/Você está no editor de Fluxos/g).length, 1, "the rules appear once");

  calls.length = 0;
  answers.splice(0, 2, NO_LOOP);
  const clean = await runFlow({ env, ask, model: "m", scenario: scenario("fl-executable-cycle"), run: 1 });
  assert.deepEqual([calls.length, clean.repaired, clean.verdict], [1, false, "PASS"]);
});

test("run: a second invalid answer is one failure with no third call; --no-repair and a wrong-but-valid answer make one call", async () => {
  const calls = [];
  const ask = (req) => { calls.push(req); return { text: LOOP, usage: null }; };
  const row = await runFlow({ env, ask, model: "m", scenario: scenario("fl-executable-cycle"), run: 1 });
  assert.deepEqual([calls.length, row.verdict, row.afterRepair.verdict], [2, "FAIL", "FAIL"]);
  calls.length = 0;
  await runFlow({ env, ask, model: "m", scenario: scenario("fl-executable-cycle"), run: 1, repair: false });
  assert.equal(calls.length, 1);
  calls.length = 0;
  const wrong = await runFlow({ env, ask: (req) => { calls.push(req); return { text: flow({ nodes: [{ id: "x", type: "step", label: "X" }] }), usage: null }; }, model: "m", scenario: scenario("fl-merge"), run: 1 });
  assert.deepEqual([calls.length, wrong.repaired, wrong.verdict], [1, false, "FAIL"], "only an answer the app could not apply is repaired");
  const broken = await runFlow({ env, ask: () => { throw new Error("limit reached"); }, model: "m", scenario: scenario("fl-merge"), run: 1 });
  assert.equal(broken.error, "limit reached");
});

test("report: flow rows join the structured report (sizes, repair, threshold), not the older mind-map section", () => {
  const row = (id, size, first, final) => ({ model: "m", scenario: id, family: "flow", size, run: 1, verdict: final, codes: final === "PASS" ? [] : ["PARSE_ERROR"], first: { verdict: first, codes: first === "PASS" ? [] : ["PARSE_ERROR"] }, repaired: first !== final, afterRepair: null, ms: 1000, usage: null });
  const md = toDiagramReport([row("fl-linear-small", "small", "PASS", "PASS"), row("fl-decision-medium", "medium", "FAIL", "PASS"), row("fl-large", "large", "PASS", "PASS")]);
  assert.match(md, /## Veredito pelo limiar/);
  assert.match(md, /\| m \| 100% \| 100% \| sim \|/);
  assert.match(md, /\| flow \| 67% \/ 100% \|/);
  assert.doesNotMatch(md, /Cenários antigos do chat do canvas/);
});
