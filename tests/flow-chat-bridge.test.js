// @ts-check
// EP-21.10: the <flow> chat. Legacy kind (extraction, prompt, a flow opened inside the Diagramas tab) and the pure
// island logic (parse, merge, replace, validation, changes, repair message). No model and no browser.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const target = new EventTarget();
// @ts-ignore
globalThis.window = target;
// @ts-ignore
globalThis.document = { getElementById: () => null };

const bridge = await import("../ui/public/js/modules/canvas-chat-bridge.js");
const feature = (name) => import(pathToFileURL(path.join(import.meta.dirname, "..", "ui/web/src/features/flow", name)).href);
const { parseFlowBlock, applyFlowBlocks } = await feature("chatBlocks.ts");
const { flowOutline, planFlowReview, flowRepairMessage } = await feature("chatReview.ts");
const cmd = await feature("commands.ts");

/** analisar -> decidir -(sim)-> fim, with a param on "analisar". */
function base(purpose = "doc") {
  let doc = cmd.createFlow(purpose);
  doc = cmd.addNode(doc, "analisar", "step", { x: 0, y: 0 }, "Analisar");
  doc = cmd.addNode(doc, "decidir", "decision", { x: 200, y: 0 }, "Aprovado?");
  doc = cmd.addNode(doc, "fim", "end", { x: 400, y: 0 }, "Fim");
  doc = cmd.setParam(doc, "analisar", "agent", "analista");
  doc = cmd.connect(doc, "e1", "analisar", "decidir");
  return cmd.connect(doc, "e2", "decidir", "fim", "yes");
}
const block = (patch, mode = "merge") => ({ mode, body: JSON.stringify(patch) });
const publish = (detail) => target.dispatchEvent(new CustomEvent(bridge.CANVAS_STATE_EVENT, { detail }));
const received = (run) => {
  const events = [];
  const listener = (e) => events.push(/** @type {CustomEvent} */ (e).detail);
  target.addEventListener(bridge.CANVAS_APPLY_EVENT, listener);
  run();
  target.removeEventListener(bridge.CANVAS_APPLY_EVENT, listener);
  return events;
};

test("CP-01 <flow> blocks: no mode merges, replace must be explicit and supersedes earlier blocks", () => {
  const blocks = bridge.extractFlowBlocks('<flow>{"nodes":[]}</flow>\n<FLOW mode="replace">```json\n{"nodes":[]}\n```</FLOW><flow mode="merge"> </flow>');
  assert.deepEqual(blocks.map((b) => b.mode), ["merge", "replace"]);
  assert.equal(blocks[1].body.trim(), '{"nodes":[]}');
  assert.deepEqual(bridge.dropSupersededBlocks(blocks, "replace").map((b) => b.mode), ["replace"]);
});

test("CP-02 a flow open in the Diagramas tab gets the flow rules; a Mermaid diagram keeps its own", () => {
  bridge.setCanvasChatContext({ kind: "diagram", slug: "demo" });
  publish({ boardId: "f1", kind: "flow", title: "Revisão", selectedId: "", selectedText: "", outline: flowOutline(base()) });
  const prompt = bridge.wrapCanvasPrompt("acrescente um revisor");
  assert.match(prompt, /editor de Fluxos/);
  assert.match(prompt, /"remove"/);
  assert.match(prompt, /Fluxo atual "Revisão":\nFinalidade: documentação\nNós:\n- analisar \(step\): Analisar/);
  assert.match(prompt, /- decidir -> fim \[sim\]/);
  assert.doesNotMatch(prompt, /Mermaid|"x":/, "no Mermaid rules and no positions");
  const [event] = received(() => bridge.applyCanvasReply('Incluí o revisor.\n<flow mode="merge">{"nodes":[{"id":"r","type":"agent","label":"Revisor"}]}</flow>'));
  assert.deepEqual([event.kind, event.boardId, event.explanation], ["flow", "f1", "Incluí o revisor."]);
  assert.deepEqual(received(() => bridge.applyCanvasReply("<diagram>erDiagram</diagram>")), [], "a diagram block means nothing to a flow");

  publish({ boardId: "d1", kind: "diagram", title: "ER", selectedId: "", selectedText: "", outline: "erDiagram" });
  assert.match(bridge.wrapCanvasPrompt("x"), /editor de Diagramas Mermaid/);
  bridge.setCanvasChatContext({ kind: "mindmap", slug: "demo" });
  publish({ boardId: "f1", kind: "flow", title: "x", selectedId: "", selectedText: "", outline: "x" });
  assert.equal(bridge.wrapCanvasPrompt("oi"), "oi", "other tabs ignore a flow state");
});

test("CP-03 merge adds and updates by id, keeps params, group and positions, and deletes nothing on its own", () => {
  const doc = base();
  const out = applyFlowBlocks(doc, [block({ nodes: [{ id: "analisar", label: "Analisar pedido" }, { id: "revisar", type: "agent", label: "Revisar" }], edges: [["analisar", "revisar"]] })]);
  assert.equal(out.ok, true);
  const ids = out.data.graph.nodes.map((n) => n.id);
  assert.deepEqual(ids, ["analisar", "decidir", "fim", "revisar"]);
  assert.deepEqual(out.data.graph.nodes[0], { id: "analisar", type: "step", label: "Analisar pedido", params: { agent: "analista" } });
  assert.deepEqual(out.data.layout.positions.analisar, { x: 0, y: 0 });
  assert.equal("revisar" in out.data.layout.positions, false, "a new node has no position: the layout places it");
  assert.equal(out.data.graph.edges.length, 3);
  assert.equal(doc.graph.nodes.length, 3, "the open document is untouched");
});

test("CP-04 inserting a step: the old edge goes through remove, and a removed node takes its edges", () => {
  const inserted = applyFlowBlocks(base(), [block({ nodes: [{ id: "revisar", type: "agent", label: "Revisar" }], edges: [["analisar", "revisar"], ["revisar", "decidir"]], remove: [["analisar", "decidir"]] })]);
  assert.deepEqual(inserted.data.graph.edges.map((e) => `${e.from}>${e.to}`).sort(), ["analisar>revisar", "decidir>fim", "revisar>decidir"]);
  const removed = applyFlowBlocks(base(), [block({ remove: ["decidir", "ghost"] })]);
  assert.deepEqual(removed.data.graph.nodes.map((n) => n.id), ["analisar", "fim"]);
  assert.deepEqual(removed.data.graph.edges, []);
  assert.match(removed.notes.join(" "), /Não havia um nó ghost/);
});

test("CP-05 replace swaps the flow, keeping params of the ids that stay; edges from a decision need sim or não", () => {
  const out = applyFlowBlocks(base(), [block({ nodes: [{ id: "analisar", type: "step", label: "A" }, { id: "ok", type: "decision", label: "Ok?" }, { id: "fim", type: "end", label: "F" }], edges: [["analisar", "ok"], ["ok", "fim", "sim"], ["ok", "analisar", "não"]] }, "replace")]);
  assert.equal(out.ok, true);
  assert.deepEqual(out.data.graph.nodes.map((n) => n.id), ["analisar", "ok", "fim"]);
  assert.deepEqual(out.data.graph.nodes[0].params, { agent: "analista" });
  assert.deepEqual(out.data.graph.edges.map((e) => e.fromPort), [undefined, "yes", "no"]);
  const ambiguous = applyFlowBlocks(base(), [block({ edges: [["decidir", "analisar"]] })]);
  assert.equal(ambiguous.ok, false);
  assert.match(ambiguous.errors[0], /sai de uma decisão/);
  const extra = applyFlowBlocks(base(), [block({ nodes: [{ id: "x", type: "step" }], edges: [["analisar", "x", "talvez"]] })]);
  assert.match(extra.notes.join(" "), /não é salvo/);
});

test("CP-06 bad answers are listed as errors: not JSON, unknown type, new node without type, duplicate id, bad id", () => {
  assert.match(parseFlowBlock("{nodes:").errors[0], /não é JSON válido/);
  assert.match(parseFlowBlock("[1]").errors[0], /objeto/);
  assert.match(parseFlowBlock('{"nodes":[{"id":"a","type":"mago"}]}').errors[0], /tipo desconhecido "mago"/);
  assert.match(parseFlowBlock('{"nodes":[{"id":"a b","type":"step"}]}').errors[0], /id válido/);
  assert.match(parseFlowBlock('{"nodes":[{"id":"a","type":"step"},{"id":"a","type":"step"}]}').errors[0], /mais de um nó/);
  assert.match(parseFlowBlock('{"edges":[["a"]]}').errors[0], /par \["de","para"\]/);
  assert.match(applyFlowBlocks(base(), [block({ nodes: [{ id: "novo" }] })]).errors[0], /precisa de um tipo/);
});

test("CP-07 the review lists the changes, validates the result and explains why it cannot apply", () => {
  const ready = planFlowReview(base(), [block({ nodes: [{ id: "revisar", type: "agent", label: "Revisar" }, { id: "fim", label: "Encerrado" }], edges: [["analisar", "revisar"]], remove: [["analisar", "decidir"]] })], "Fiz.");
  assert.equal(ready.status, "ready");
  assert.deepEqual(ready.changes.map((c) => `${c.kind}:${c.what}`), ["change:node", "add:node", "add:edge", "remove:edge"]);
  assert.match(ready.changes[0].text, /Fim \(Fim\) passa a Encerrado \(Fim\)/);
  assert.equal(planFlowReview(base(), [block({})], "").unchanged, true);

  const dangling = planFlowReview(base(), [block({ edges: [["analisar", "fantasma"]] })], "x");
  assert.equal(dangling.status, "invalid");
  assert.match(dangling.errors[0], /não existe/);
  const cycle = planFlowReview(base("executable"), [block({ edges: [["decidir", "analisar", "não"]] })], "x");
  assert.equal(cycle.status, "invalid");
  assert.match(cycle.errors[0], /ciclos/);
  assert.equal(planFlowReview(base("doc"), [block({ edges: [["decidir", "analisar", "não"]] })], "x").status, "ready", "a loop is fine in a documentation flow");
});

test("CP-08 the repair message carries the problems and the block the model sent", () => {
  const plan = planFlowReview(base(), [block({ edges: [["analisar", "fantasma"]] })], "x");
  const message = flowRepairMessage(plan);
  assert.match(message, /não pôde ser aplicado/);
  assert.match(message, /^- .*não existe/m);
  assert.match(message, /<flow mode="merge">\n\{"edges":\[\["analisar","fantasma"\]\]\}\n<\/flow>/);
  assert.match(message, /<flow mode="merge\|replace">/);
});
