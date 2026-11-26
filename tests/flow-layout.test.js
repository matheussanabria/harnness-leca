// EP-21.09: automatic layout of the flow. The real ELK (bundled build, no worker) runs in Node; the browser uses the
// same engine in a Web Worker. Scenarios CP-01 to CP-05 of docs/features/flow-layout/02-bdd.feature.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const ELK = require("elkjs/lib/elk.bundled.js");

const feature = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui/web/src/features/flow", name)).href);
const elk = new ELK();
const SIZE = { width: 150, height: 56 };

/** Deterministic pseudo-random DAG: node i hangs under an earlier node, about 40% get a second parent. */
function dag(count, seed = 7) {
  let s = seed;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const nodes = Array.from({ length: count }, (_, i) => ({ id: `n${i}`, type: "step", label: `Passo ${i}`, params: { k: String(i) } }));
  const edges = [];
  for (let i = 1; i < count; i += 1) {
    edges.push({ id: `e${edges.length}`, from: `n${Math.floor(rnd() * i)}`, to: `n${i}` });
    if (i > 2 && rnd() < 0.4) edges.push({ id: `e${edges.length}`, from: `n${Math.floor(rnd() * i)}`, to: `n${i}` });
  }
  return { nodes, edges };
}

const overlaps = (a, b) => a.x < b.x + SIZE.width && b.x < a.x + SIZE.width && a.y < b.y + SIZE.height && b.y < a.y + SIZE.height;

test("CP-01 a 50-node DAG: every node gets a grid position and no two nodes overlap", async () => {
  const { layoutFlow } = await feature("layout.ts");
  const graph = dag(50);
  const positions = await layoutFlow(graph, "RIGHT", elk);
  assert.deepEqual(Object.keys(positions).sort(), graph.nodes.map((n) => n.id).sort());
  const list = Object.values(positions);
  for (const at of list) assert.ok(at.x % 10 === 0 && at.y % 10 === 0, `off the 10-unit grid: ${at.x},${at.y}`);
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) assert.equal(overlaps(list[i], list[j]), false, `nodes ${i} and ${j} overlap`);
  }
});

test("CP-02 laying out never touches the graph, and the answer is the same twice", async () => {
  const { layoutFlow } = await feature("layout.ts");
  const graph = dag(30, 3);
  const before = JSON.parse(JSON.stringify(graph));
  const first = await layoutFlow(graph, "DOWN", elk);
  assert.deepEqual(graph, before);
  assert.deepEqual(await layoutFlow(graph, "DOWN", elk), first, "deterministic: the same graph lays out the same way");
});

test("CP-03 direction: edges point right for RIGHT and down for DOWN", async () => {
  const { layoutFlow } = await feature("layout.ts");
  const graph = dag(25, 11);
  const right = await layoutFlow(graph, "RIGHT", elk);
  const down = await layoutFlow(graph, "DOWN", elk);
  for (const edge of graph.edges) {
    assert.ok(right[edge.to].x > right[edge.from].x, `RIGHT: ${edge.id} does not go right`);
    assert.ok(down[edge.to].y > down[edge.from].y, `DOWN: ${edge.id} does not go down`);
  }
});

test("CP-04 a cycle, a dangling edge, loose nodes and an empty graph all lay out", async () => {
  const { layoutFlow, buildElkGraph } = await feature("layout.ts");
  const node = (id) => ({ id, type: "step", label: id, params: {} });
  const cyclic = { nodes: [node("a"), node("b"), node("c"), node("loose")], edges: [{ id: "1", from: "a", to: "b" }, { id: "2", from: "b", to: "c" }, { id: "3", from: "c", to: "a" }] };
  assert.deepEqual(Object.keys(await layoutFlow(cyclic, "RIGHT", elk)).sort(), ["a", "b", "c", "loose"]);
  const dangling = { nodes: [node("a"), node("b")], edges: [{ id: "1", from: "a", to: "b" }, { id: "2", from: "a", to: "ghost" }] };
  assert.equal(buildElkGraph(dangling, "RIGHT").edges.length, 1, "the edge to a missing node is skipped");
  assert.equal(Object.keys(await layoutFlow(dangling, "RIGHT", elk)).length, 2);
  assert.deepEqual(await layoutFlow({ nodes: [], edges: [] }, "RIGHT", elk), {});
  const calls = [];
  await layoutFlow({ nodes: [], edges: [] }, "RIGHT", { layout: async (g) => (calls.push(g), g) });
  assert.equal(calls.length, 0, "an empty flow does not even call the engine");
});

test("CP-01 the ELK request uses the fixed options, the node sizes and the chosen direction", async () => {
  const { layoutFlow, LAYOUT_OPTIONS } = await feature("layout.ts");
  let request;
  const fake = { layout: async (graph) => { request = graph; return { ...graph, children: graph.children.map((c, i) => ({ ...c, x: 7 + i * 100, y: 14 })) }; } };
  const graph = { nodes: [{ id: "a", type: "step", label: "", params: {} }, { id: "b", type: "decision", label: "", params: {} }], edges: [{ id: "e", from: "a", to: "b" }] };
  const positions = await layoutFlow(graph, "DOWN", fake, { b: { width: 200, height: 80 } });
  assert.equal(request.layoutOptions["elk.direction"], "DOWN");
  for (const [key, value] of Object.entries(LAYOUT_OPTIONS)) assert.equal(request.layoutOptions[key], value);
  assert.equal(request.layoutOptions["elk.algorithm"], "layered");
  assert.deepEqual(request.children, [{ id: "a", width: 150, height: 56 }, { id: "b", width: 200, height: 80 }]);
  assert.deepEqual(positions, { a: { x: 10, y: 10 }, b: { x: 110, y: 10 } }, "rounded to the 10-unit grid");
});

test("CP-05 applying a layout is one undo step; the same positions record nothing", async () => {
  const { layoutFlow, missingPositions } = await feature("layout.ts");
  const cmd = await feature("commands.ts");
  const history = await feature("history.ts");
  let doc = cmd.createFlow();
  for (const id of ["a", "b", "c"]) doc = cmd.addNode(doc, id, "step", { x: 0, y: 0 });
  doc = cmd.connect(doc, "e1", "a", "b");
  doc = cmd.connect(doc, "e2", "b", "c");
  const positions = await layoutFlow(doc.graph, "RIGHT", elk);
  const laidOut = cmd.setPositions(doc, { ...positions, ghost: { x: 1, y: 1 } });
  assert.equal("ghost" in laidOut.layout.positions, false, "unknown ids are ignored");
  assert.notDeepEqual(laidOut.layout.positions, doc.layout.positions);
  assert.equal(cmd.setPositions(laidOut, positions), laidOut, "same positions: same reference");
  let h = history.push(history.createHistory(doc), laidOut);
  assert.equal(h.past.length, 1, "one step for the whole layout");
  h = history.undo(h);
  assert.equal(h.present, doc);
  assert.equal(missingPositions(doc), false);
  const noCoordinates = { ...doc, layout: { positions: { a: { x: 0, y: 0 } } } };
  assert.equal(missingPositions(noCoordinates), true, "b and c have no stored position");
  assert.equal(missingPositions(cmd.createFlow()), false, "an empty flow has nothing to place");
});

test("CP-08 nothing statically imports the ELK engine, so it stays out of the editor chunks", () => {
  const fs = require("node:fs");
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const files = walk(path.join(__dirname, "..", "ui/web/src")).filter((f) => /\.(ts|tsx)$/.test(f));
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    const staticValueImport = /^import (?!type )[^;]*from ["']elkjs/m.test(source);
    assert.equal(staticValueImport, false, `${path.relative(process.cwd(), file)} imports elkjs statically`);
  }
  const loader = fs.readFileSync(path.join(__dirname, "..", "ui/web/src/features/flow/elkLoader.ts"), "utf8");
  assert.match(loader, /import\("elkjs\/lib\/elk-api\.js"\)/, "the API is loaded with a dynamic import");
  assert.match(loader, /elk-worker\.min\.js\?url/, "the engine runs from the worker file, not on the main thread");
});
