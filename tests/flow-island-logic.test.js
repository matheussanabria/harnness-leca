// EP-21.08: the pure parts of the Flow editor and its wiring into the legacy Design shell. Fakes only: no DOM,
// no React Flow, no network. Real browser scenarios are in flow-island-browser.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "..");
const url = (...p) => pathToFileURL(path.join(ROOT, ...p)).href;
const feature = (name) => import(url("ui/web/src/features/flow", name));
const island = (name) => import(url("ui/web/src/islands/canvas-diagram/flow", name));
const modules = (name) => import(url("ui/public/js/modules", name));

async function sample() {
  const cmd = await feature("commands.ts");
  let doc = cmd.createFlow();
  doc = cmd.addNode(doc, "n1", "start", { x: 0, y: 0 }, "Início");
  doc = cmd.addNode(doc, "n2", "decision", { x: 200, y: 0 }, "Ok?");
  doc = cmd.addNode(doc, "n3", "end", { x: 400, y: 0 }, "Fim");
  doc = cmd.connect(doc, "e1", "n1", "n2");
  doc = cmd.connect(doc, "e2", "n2", "n3", "yes");
  return doc;
}

test("CP-02 a node dropped on the canvas is centered on the drop point, snapped to the grid, with a fresh id", async () => {
  const { addNodeAtCenter } = await island("addNode.ts");
  const cmd = await feature("commands.ts");
  const empty = cmd.createFlow();
  const first = addNodeAtCenter(empty, "agent", { x: 303, y: 207 });
  assert.deepEqual(first.doc.layout.positions[first.id], { x: 230, y: 180 });
  assert.equal(first.doc.graph.nodes[0].type, "agent");
  assert.equal(empty.graph.nodes.length, 0);
  const second = addNodeAtCenter(first.doc, "agent", { x: 303, y: 207 });
  assert.notEqual(second.id, first.id);
  assert.equal(addNodeAtCenter(empty, "wizard", { x: 0, y: 0 }).doc, empty, "an unknown type changes nothing");
});

test("CP-05 changing the type drops the edges whose port disappears; duplicating copies params and group", async () => {
  const cmd = await feature("commands.ts");
  const doc = cmd.setGroup(cmd.setParam(await sample(), "n2", "agent", "analista"), ["n2"], "Análise");
  const asStep = cmd.setNodeType(doc, "n2", "step");
  assert.deepEqual(asStep.graph.edges.map((e) => e.id), ["e1"], "e2 left from the yes port, which a step lacks");
  assert.equal(cmd.setNodeType(doc, "n2", "decision"), doc);
  assert.equal(cmd.setNodeType(doc, "n2", "wizard"), doc);
  const copy = cmd.duplicateNode(doc, "n2", "n9");
  const clone = copy.graph.nodes.find((n) => n.id === "n9");
  assert.deepEqual([clone.type, clone.group, clone.params], ["decision", "Análise", { agent: "analista" }]);
  assert.deepEqual(copy.layout.positions.n9, { x: 230, y: 30 });
  assert.notEqual(clone.params, doc.graph.nodes[1].params, "params are copied, not shared");
  assert.equal(copy.graph.edges.length, 2, "edges are not duplicated");
  assert.equal(cmd.duplicateNode(copy, "n2", "n9"), copy, "an existing id is refused");
});

test("CP-07 cycle marking and the executable rule follow the model", async () => {
  const { findCycleNodes } = await feature("cycles.ts");
  const cmd = await feature("commands.ts");
  let doc = cmd.addNode(await sample(), "n4", "step", { x: 200, y: 120 }, "Volta");
  doc = cmd.connect(doc, "e3", "n2", "n4", "no");
  assert.deepEqual(findCycleNodes(doc.graph), [], "no cycle yet");
  assert.equal(cmd.canConnect(doc, "n4", "n2").ok, true, "a loop is fine in a doc flow");
  const executable = cmd.setPurpose(doc, "executable");
  assert.equal(cmd.canConnect(executable, "n4", "n2").ok, false, "but closing it is refused when executable");
  const looped = cmd.connect(doc, "e4", "n4", "n2");
  assert.deepEqual(findCycleNodes(looped.graph).sort(), ["n2", "n4"]);
});

test("CP-08 the save session carries the revision, keeps it after a rename and adopts the server one", async () => {
  const { createFlowSession } = await feature("session.ts");
  const calls = [];
  const api = {
    async update(id, patch) {
      calls.push({ id, patch });
      if (patch.rev === 99) throw Object.assign(new Error("conflict"), { status: 409 });
      return { rev: patch.rev + 1 };
    },
  };
  const session = createFlowSession(api, "b1", { rev: 3 });
  await session.save(await sample());
  await session.rename("Novo nome");
  assert.deepEqual(calls.map((c) => c.patch.rev), [3, 4]);
  assert.equal(calls[1].patch.title, "Novo nome");
  assert.equal(session.rev(), 5);
  session.adopt(99);
  await assert.rejects(session.save(await sample()), /conflict/);
  assert.equal(session.rev(), 99, "a failed save keeps the revision, so a retry hits the same conflict");
});

test("CP-08 reading a stored flow is lenient with rule violations and strict with a foreign shape", async () => {
  const { readFlowData } = await feature("data.ts");
  const doc = await sample();
  assert.deepEqual(readFlowData(JSON.parse(JSON.stringify(doc))), doc);
  const cyclic = { ...doc, purpose: "executable", graph: { ...doc.graph, edges: [...doc.graph.edges, { id: "e9", from: "n3", to: "n1" }] } };
  assert.equal(readFlowData(cyclic).graph.edges.length, 3, "an invalid flow still opens");
  assert.equal(readFlowData({ schema: "mermaid@1" }), null);
  assert.equal(readFlowData({ schema: "flow@1", graph: { nodes: 1, edges: [] } }), null);
  const messy = readFlowData({ schema: "flow@1", graph: { nodes: [{ id: "a", type: "step", params: { k: 1, ok: "v" } }, 7], edges: [{ id: "x" }] }, layout: { positions: { a: { x: "no" } } } });
  assert.deepEqual(messy.graph.nodes, [{ id: "a", type: "step", label: "", params: { ok: "v" } }]);
  assert.deepEqual([messy.graph.edges, messy.layout.positions, messy.purpose], [[], {}, "doc"]);
});

test("CP-09 the export plan builds SVG from the model, JSON as stored, and refuses an empty PNG or SVG", async () => {
  const { buildFlowExport } = await feature("exportPlan.ts");
  const cmd = await feature("commands.ts");
  const data = cmd.renameNode(await sample(), "n1", 'A <b> & "c"');
  const png = async (svg) => new Blob([svg], { type: "image/png" });
  const svg = await buildFlowExport("svg", { title: "Revisão de história", data, dark: false }, png);
  assert.equal(svg.fileName, "Revisao-de-historia.svg");
  const text = await svg.blob.text();
  assert.match(text, /^<svg width="\d+" height="\d+" xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal((text.match(/^<svg[^>]*>/)[0].match(/ height="/g) || []).length, 1, "one height on the root: a duplicate makes the XML invalid");
  assert.match(text, /A &lt;b&gt; &amp; &quot;c&quot;/);
  assert.equal((text.match(/<path /g) || []).length, 2);
  assert.equal(/<script|onload/i.test(text), false);
  const json = await buildFlowExport("json", { title: "F", data, dark: true }, png);
  assert.deepEqual(JSON.parse(await json.blob.text()), data);
  assert.equal(json.fileName, "F.json");
  assert.equal((await buildFlowExport("png", { title: "F", data, dark: true }, png)).fileName, "F.png");
  const empty = cmd.createFlow();
  assert.equal((await buildFlowExport("svg", { title: "F", data: empty, dark: true }, png)).ok, false);
  assert.equal((await buildFlowExport("json", { title: "F", data: empty, dark: true }, png)).ok, true);
});

test("CP-01 the New menu ends with Fluxo and its starter equals the one of the island", async () => {
  const legacy = await modules("design-canvas-diagram-templates.js");
  const html = legacy.diagramTemplateMenuHtml();
  assert.equal((html.match(/data-canvas-template=/g) || []).length, 7);
  assert.match(html, /data-canvas-template="flow"><i class="fa-solid fa-route"><\/i> Fluxo/);
  assert.ok(html.indexOf('"flow"') > html.indexOf('"gantt"'), "Fluxo comes after the six diagram types");
  const { starterFlow, FLOW_TEMPLATE_TITLE } = await feature("templates.ts");
  assert.deepEqual(legacy.flowStarter(), starterFlow(), "the two starters drifted apart");
  assert.equal(legacy.FLOW_TEMPLATE.title, FLOW_TEMPLATE_TITLE);
  const { validateFlow } = await feature("validate.ts");
  assert.equal(validateFlow(legacy.flowStarter()).ok, true);
});

test("CP-01 the diagram catalog lists diagram and flow boards, and no other kind", async () => {
  const { createCanvasApi } = await modules("design-canvas-api.js");
  const boards = [
    { id: "a", kind: "diagram", updatedAt: "2026-11-01T00:00:00Z" },
    { id: "b", kind: "flow", updatedAt: "2026-11-03T00:00:00Z" },
    { id: "c", kind: "mindmap", updatedAt: "2026-11-05T00:00:00Z" },
  ];
  const api = createCanvasApi("p", async () => ({ ok: true, json: async () => ({ boards }) }));
  assert.deepEqual((await api.list("diagram")).map((b) => b.id), ["b", "a"]);
  assert.deepEqual((await api.list("mindmap")).map((b) => b.id), ["c"]);
  const { canvasCatalogHtml } = await modules("design-canvas-catalog.js");
  const html = canvasCatalogHtml(boards.slice(0, 2).map((b) => ({ ...b, title: b.id, rev: 1 })), { kind: "diagram" });
  assert.match(html, /proto-card-badge">Fluxo</);
  assert.match(html, /proto-card-badge">Diagrama</);
});

test("CP-01 the flow editor stays inside the diagram island folder, so the build adds no island entry", () => {
  const islands = path.join(ROOT, "ui/web/src/islands");
  for (const entry of fs.readdirSync(islands, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    assert.ok(fs.existsSync(path.join(islands, entry.name, "main.tsx")), `${entry.name} has no main.tsx: the build treats every folder as an island`);
  }
  const source = fs.readFileSync(path.join(islands, "canvas-diagram/DiagramIsland.tsx"), "utf8");
  assert.match(source, /lazy\(\(\) => import\("\.\/flow\/FlowEditor"\)/, "React Flow must load on demand");
  assert.equal(/import \{[^}]*FlowEditor[^}]*\} from/.test(source), false, "no static import of the flow editor");
});