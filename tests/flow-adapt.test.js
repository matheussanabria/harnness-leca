// Flow adapter and boundary (ui/web/src/features/flow). CP-12 and CP-13 of docs/features/flow-model/02-bdd.feature.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const dir = path.join(__dirname, "..", "ui", "web", "src", "features", "flow");
const load = (name) => import(pathToFileURL(path.join(dir, name)).href);

test("CP-12 flow@1 survives a round trip through the React Flow shapes without losing params", async () => {
  const [cmd, adapt, validate] = await Promise.all([load("commands.ts"), load("adapt.ts"), load("validate.ts")]);
  let doc = cmd.createFlow("executable");
  doc = cmd.addNode(doc, "n1", "start", { x: 0, y: 0 }, "Início");
  doc = cmd.addNode(doc, "n2", "agent", { x: 220, y: 40 }, "Analista");
  doc = cmd.addNode(doc, "n3", "decision", { x: 440, y: 40 }, "Ok?");
  doc = cmd.addNode(doc, "n4", "end", { x: 660, y: 0 }, "Fim");
  doc = cmd.setParam(doc, "n2", "agent", "analista");
  doc = cmd.setParam(doc, "n2", "retries", "3");
  doc = cmd.setGroup(doc, ["n2", "n3"], "Análise");
  doc = cmd.connect(doc, "e1", "n1", "n2");
  doc = cmd.connect(doc, "e2", "n2", "n3");
  doc = cmd.connect(doc, "e3", "n3", "n4", "yes", "in");
  doc = { ...doc, layout: { ...doc.layout, viewport: { x: 10, y: 20, zoom: 1.5 } } };

  const rf = adapt.toReactFlow(doc);
  assert.equal(rf.nodes.length, 4);
  assert.deepEqual(rf.nodes[1].position, { x: 220, y: 40 });
  assert.deepEqual(rf.nodes[1].data.params, { agent: "analista", retries: "3" });
  assert.deepEqual(rf.edges[2], { id: "e3", source: "n3", target: "n4", sourceHandle: "yes", targetHandle: "in" });
  assert.equal("sourceHandle" in rf.edges[0], false, "absent ports stay absent");

  const back = adapt.fromReactFlow(doc, rf.nodes, rf.edges);
  assert.deepEqual(back, doc);
  assert.equal(validate.validateFlow(back).ok, true);
  rf.nodes[1].data.params.agent = "outro";
  assert.equal(doc.graph.nodes[1].params.agent, "analista", "the adapter copies");
  rf.nodes[0].position = { x: 5, y: 6 };
  assert.deepEqual(adapt.fromReactFlow(doc, rf.nodes, rf.edges).layout.positions.n1, { x: 5, y: 6 });
});

test("CP-13 features/flow imports nothing from @xyflow/react and stays under 250 lines per file", () => {
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".ts"));
  assert.ok(files.length >= 7);
  for (const name of files) {
    const source = fs.readFileSync(path.join(dir, name), "utf8");
    assert.equal(/from\s+["']@xyflow\/react/.test(source), false, `${name} must not import @xyflow/react`);
    assert.equal(/import\s*\(\s*["']@xyflow/.test(source), false, `${name} must not import @xyflow/react`);
    assert.ok(source.split("\n").length <= 250, `${name} stays under 250 lines`);
  }
});
