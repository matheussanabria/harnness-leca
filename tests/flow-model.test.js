// Flow model (ui/web/src/features/flow): catalog, validation, commands and history. Node 24 strips types, so the
// .ts sources are imported directly. Scenarios CP-01 to CP-11 of docs/features/flow-model/02-bdd.feature.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const dir = path.join(__dirname, "..", "ui", "web", "src", "features", "flow");
const load = (name) => import(pathToFileURL(path.join(dir, name)).href);

async function mods() {
  const [types, nodeTypes, validate, cmd, history] = await Promise.all(
    ["types.ts", "nodeTypes.ts", "validate.ts", "commands.ts", "history.ts"].map(load),
  );
  return { types, nodeTypes, validate, cmd, history };
}

/** start -> step -> decision -(yes)-> end */
async function sample(purpose = "doc") {
  const { cmd } = await mods();
  let doc = cmd.createFlow(purpose);
  doc = cmd.addNode(doc, "n1", "start", { x: 0, y: 0 }, "Início");
  doc = cmd.addNode(doc, "n2", "step", { x: 200, y: 0 }, "Analisar");
  doc = cmd.addNode(doc, "n3", "decision", { x: 400, y: 0 }, "Ok?");
  doc = cmd.addNode(doc, "n4", "end", { x: 600, y: 0 }, "Fim");
  doc = cmd.connect(doc, "e1", "n1", "n2");
  doc = cmd.connect(doc, "e2", "n2", "n3");
  doc = cmd.connect(doc, "e3", "n3", "n4", "yes");
  return doc;
}

test("CP-01 the catalog lists the seven types with ports, color and a FontAwesome icon", async () => {
  const { nodeTypes } = await mods();
  assert.deepEqual(Object.keys(nodeTypes.NODE_TYPES), ["start", "end", "step", "decision", "agent", "tool", "note"]);
  for (const spec of Object.values(nodeTypes.NODE_TYPES)) {
    assert.match(spec.color, /^#[0-9a-f]{6}$/);
    assert.match(spec.icon, /^fa-(solid|regular) fa-/);
    assert.ok(Array.isArray(spec.inputs) && Array.isArray(spec.outputs));
  }
  assert.deepEqual(nodeTypes.NODE_TYPES.decision.outputs, ["yes", "no"]);
  assert.equal(nodeTypes.resolvePort("decision", "from"), "yes");
  assert.equal(nodeTypes.resolvePort("decision", "from", "maybe"), null);
});

test("CP-02 a well-formed flow validates", async () => {
  const { validate } = await mods();
  assert.deepEqual(validate.validateFlow(await sample()), { ok: true, errors: [] });
});

test("CP-03 duplicate ids and dangling edges are reported with the ids involved", async () => {
  const { validate } = await mods();
  const doc = await sample();
  doc.graph.nodes.push({ ...doc.graph.nodes[0] });
  doc.graph.edges.push({ id: "e9", from: "n2", to: "ghost" });
  const result = validate.validateFlow(doc);
  assert.equal(result.ok, false);
  assert.deepEqual(result.errors.find((e) => e.code === "duplicate-id").ids, ["n1"]);
  assert.deepEqual(result.errors.find((e) => e.code === "dangling-edge").ids, ["e9"]);
});

test("CP-04 ports the type does not have are invalid", async () => {
  const { validate } = await mods();
  const doc = await sample();
  doc.graph.edges.push({ id: "e8", from: "n3", to: "n4", fromPort: "maybe" });
  doc.graph.edges.push({ id: "e9", from: "n2", to: "n1" });
  const result = validate.validateFlow(doc);
  assert.deepEqual(
    result.errors.filter((e) => e.code === "invalid-port").map((e) => e.ids[0]),
    ["e8", "e9"],
  );
  const unknown = await sample();
  unknown.graph.nodes[1].type = "wizard";
  assert.ok(validate.validateFlow(unknown).errors.some((e) => e.code === "unknown-type"));
});

test("CP-05 a cycle is allowed in doc and an error in executable, naming the nodes", async () => {
  const { validate } = await mods();
  const doc = await sample("doc");
  doc.graph.nodes.push({ id: "n5", type: "step", label: "Volta", params: {} });
  doc.graph.edges.push({ id: "e8", from: "n3", to: "n5", fromPort: "no" });
  doc.graph.edges.push({ id: "e9", from: "n5", to: "n2" });
  assert.equal(validate.validateFlow(doc).ok, true);
  const result = validate.validateFlow({ ...doc, purpose: "executable" });
  assert.deepEqual([...result.errors.find((e) => e.code === "cycle").ids].sort(), ["n2", "n3", "n5"]);
});

test("CP-06 more than 500 nodes or 2000 edges is a limit error", async () => {
  const { validate, types } = await mods();
  const nodes = Array.from({ length: types.MAX_NODES + 1 }, (_, i) => ({ id: `n${i}`, type: "step", label: "", params: {} }));
  const big = { schema: "flow@1", purpose: "doc", graph: { nodes, edges: [] }, layout: { positions: {} } };
  assert.equal(validate.validateFlow(big).errors[0].code, "limit");
  const edges = Array.from({ length: types.MAX_EDGES + 1 }, (_, i) => ({ id: `e${i}`, from: "n0", to: "n1" }));
  assert.equal(validate.validateFlow({ ...big, graph: { nodes: nodes.slice(0, 2), edges } }).errors[0].code, "limit");
  assert.equal(validate.validateFlow({ nope: true }).errors[0].code, "schema");
});

test("CP-07 add, rename, setParam and move return new documents and leave the original alone", async () => {
  const { cmd } = await mods();
  const base = cmd.createFlow();
  const added = cmd.addNode(base, "a", "agent", { x: 1, y: 2 }, "Revisor");
  assert.equal(base.graph.nodes.length, 0);
  const renamed = cmd.renameNode(added, "a", "Revisor 2");
  const withParam = cmd.setParam(renamed, "a", "model", "sonnet");
  const moved = cmd.moveNode(withParam, "a", { x: 50, y: 60 });
  assert.equal(added.graph.nodes[0].label, "Revisor");
  assert.deepEqual(moved.graph.nodes[0], { id: "a", type: "agent", label: "Revisor 2", params: { model: "sonnet" } });
  assert.deepEqual(moved.layout.positions.a, { x: 50, y: 60 });
  assert.deepEqual(withParam.layout.positions.a, { x: 1, y: 2 });
  assert.deepEqual(cmd.setParam(withParam, "a", "model", "").graph.nodes[0].params, {});
  assert.equal(cmd.renameNode(renamed, "a", "Revisor 2"), renamed);
  assert.equal(cmd.moveNode(moved, "a", { x: 50, y: 60 }), moved);
  assert.equal(cmd.addNode(added, "a", "step", { x: 0, y: 0 }), added);
  assert.equal(cmd.addNode(added, "b", "wizard", { x: 0, y: 0 }), added);
});

test("CP-08 connect enforces ports, duplicates, self-links and executable cycles", async () => {
  const { cmd } = await mods();
  const doc = await sample();
  assert.equal(doc.graph.edges.length, 3);
  assert.equal(cmd.connect(doc, "x1", "n1", "n2"), doc, "duplicate of e1");
  assert.equal(cmd.canConnect(doc, "n2", "n2").reason, "Um nó não pode ligar a ele mesmo.");
  assert.match(cmd.canConnect(doc, "n2", "n1").reason, /entrada/);
  assert.match(cmd.canConnect(doc, "n4", "n3").reason, /saída/);
  assert.equal(cmd.canConnect(doc, "n3", "n2", "no").ok, true, "a loop is fine in a doc flow");
  const exec = cmd.setPurpose(doc, "executable");
  assert.equal(cmd.canConnect(exec, "n3", "n2", "no").reason, "Um fluxo executável não pode ter ciclos.");
  assert.equal(cmd.connect(exec, "x2", "n3", "n2", "no"), exec);
  assert.equal(cmd.connect(doc, "e1", "n3", "n2", "no"), doc, "edge ids are unique");
});

test("CP-09 deleting a node removes its edges and its position", async () => {
  const { cmd } = await mods();
  const next = cmd.deleteNode(await sample(), "n2");
  assert.deepEqual(next.graph.nodes.map((n) => n.id), ["n1", "n3", "n4"]);
  assert.deepEqual(next.graph.edges.map((e) => e.id), ["e3"]);
  assert.equal("n2" in next.layout.positions, false);
  assert.equal(cmd.deleteNode(next, "n2"), next);
  assert.deepEqual(cmd.deleteEdge(next, "e3").graph.edges, []);
});

test("CP-10 grouping tags and untags only the listed nodes", async () => {
  const { cmd } = await mods();
  const doc = await sample();
  const grouped = cmd.setGroup(doc, ["n2", "n3", "ghost"], "  Análise  ");
  assert.deepEqual(grouped.graph.nodes.map((n) => n.group), [undefined, "Análise", "Análise", undefined]);
  assert.equal(cmd.setGroup(grouped, ["n2"], "Análise"), grouped);
  const cleared = cmd.setGroup(grouped, ["n2", "n3"], "");
  assert.equal(cleared.graph.nodes.some((n) => "group" in n), false);
});

test("CP-11 undo and redo walk the snapshots and a new command clears redo", async () => {
  const { cmd, history } = await mods();
  const a = cmd.createFlow();
  const b = cmd.addNode(a, "n1", "start", { x: 0, y: 0 });
  const c = cmd.addNode(b, "n2", "end", { x: 9, y: 9 });
  let h = history.push(history.push(history.createHistory(a), b), c);
  assert.equal(history.push(h, c), h, "same reference is ignored");
  h = history.undo(h);
  assert.equal(h.present, b);
  h = history.undo(h);
  assert.equal(h.present, a);
  assert.equal(history.undo(h), h);
  h = history.redo(h);
  assert.equal(h.present, b);
  h = history.push(h, cmd.renameNode(b, "n1", "Novo"));
  assert.deepEqual(h.future, []);
});
