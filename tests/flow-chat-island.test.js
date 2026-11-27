// EP-21.10: the island side of the flow chat, pure parts only (no browser, no model): the apply event reader, the
// one-repair-per-answer policy, and where the nodes of an accepted change go (the real ELK, bundled build).
// Scenarios CP-03, CP-05, CP-06 and CP-08 of docs/features/flow-chat/02-bdd.feature, seen from the editor.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const ELK = require("elkjs/lib/elk.bundled.js");

const feature = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui/web/src/features/flow", name)).href);
const elk = new ELK();
const engine = async () => elk;

/** inicio -> analisar -> decidir -(sim)-> fim, placed by hand on a deliberately odd grid. */
async function base(purpose = "doc") {
  const cmd = await feature("commands.ts");
  let doc = cmd.createFlow(purpose);
  doc = cmd.addNode(doc, "inicio", "start", { x: 500, y: 300 }, "Início");
  doc = cmd.addNode(doc, "analisar", "step", { x: 700, y: 340 }, "Analisar");
  doc = cmd.addNode(doc, "decidir", "decision", { x: 900, y: 300 }, "Aprovado?");
  doc = cmd.addNode(doc, "fim", "end", { x: 1100, y: 300 }, "Fim");
  doc = cmd.connect(doc, "e1", "inicio", "analisar");
  doc = cmd.connect(doc, "e2", "analisar", "decidir");
  return cmd.connect(doc, "e3", "decidir", "fim", "yes");
}
const block = (patch, mode = "merge") => ({ mode, body: JSON.stringify(patch) });
const INSERT = { nodes: [{ id: "revisar", type: "agent", label: "Revisor" }], edges: [["analisar", "revisar"], ["revisar", "decidir", "sim"]], remove: [["analisar", "decidir"]] };

test("CP-06 the apply event is read defensively: another board, another kind or a malformed block is ignored", async () => {
  const { readFlowApplyEvent } = await feature("chatBridge.ts");
  const ok = { boardId: "b1", kind: "flow", blocks: [{ mode: "merge", body: "{}" }], explanation: "Fiz." };
  assert.deepEqual(readFlowApplyEvent(ok, "b1"), { blocks: [{ mode: "merge", body: "{}" }], explanation: "Fiz." });
  assert.equal(readFlowApplyEvent({ ...ok, explanation: 3 }, "b1").explanation, "", "a non-text explanation becomes empty");
  assert.equal(readFlowApplyEvent(ok, "other"), null);
  assert.equal(readFlowApplyEvent({ ...ok, kind: "diagram" }, "b1"), null);
  assert.equal(readFlowApplyEvent({ ...ok, blocks: [] }, "b1"), null);
  assert.equal(readFlowApplyEvent({ ...ok, blocks: [{ mode: "append", body: "x" }] }, "b1"), null);
  assert.equal(readFlowApplyEvent({ ...ok, blocks: [{ mode: "merge", body: "{}" }, { mode: "merge" }] }, "b1"), null, "half an answer is never reviewed");
  assert.equal(readFlowApplyEvent(null, "b1"), null);
  assert.equal(readFlowApplyEvent("x", "b1"), null);
});

test("CP-08 repair is bounded to one automatic request per answer, and a valid answer resets it", async () => {
  const { nextFlowRepair, flowGiveUpNote, errorSummary } = await feature("chatBridge.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const doc = await base();
  const bad = planFlowReview(doc, [block({ edges: [["analisar", "fantasma"]] })], "x");
  const good = planFlowReview(doc, [block(INSERT)], "x");
  assert.equal(bad.status, "invalid");
  assert.deepEqual(nextFlowRepair("idle", bad), { phase: "repairing", ask: true });
  assert.deepEqual(nextFlowRepair("repairing", bad), { phase: "idle", ask: false }, "the second failure in a row gives up");
  assert.deepEqual(nextFlowRepair("repairing", good), { phase: "idle", ask: false });
  assert.deepEqual(nextFlowRepair("idle", good), { phase: "idle", ask: false });
  assert.match(flowGiveUpNote(bad), /não conseguiu corrigir.*não existe.*não foi alterado/);
  assert.equal(errorSummary(["a", "b", "c", "d"]), "a b c");
});

test("CP-03 accepting keeps what the person positioned: only the new nodes are placed, next to the ones that stay", async () => {
  const { placeReviewed, hasUnplaced } = await feature("chatPlace.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const doc = await base();
  const plan = planFlowReview(doc, [block(INSERT)], "x");
  assert.equal(plan.status, "ready");
  assert.equal(hasUnplaced(plan.after), true, "the model never sends positions");
  const placed = await placeReviewed(plan.after, false, engine);
  for (const id of ["inicio", "analisar", "decidir", "fim"])
    assert.deepEqual(placed.layout.positions[id], doc.layout.positions[id], `${id} did not move`);
  const spot = placed.layout.positions.revisar;
  assert.ok(spot, "the new node got a position");
  assert.equal(spot.x % 10, 0, "on the editor grid");
  assert.ok(spot.x > 400 && spot.x < 1300 && spot.y > 100 && spot.y < 700, `near the existing drawing, got ${JSON.stringify(spot)}`);
  assert.equal(hasUnplaced(placed), false);
});

test("CP-03 an answer that adds nothing unplaced returns the very same document (no work, no new history step)", async () => {
  const { placeReviewed } = await feature("chatPlace.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const doc = await base();
  const plan = planFlowReview(doc, [block({ nodes: [{ id: "fim", label: "Encerrado" }] })], "x");
  assert.equal(plan.status, "ready");
  assert.equal(await placeReviewed(plan.after, false, () => Promise.reject(new Error("must not run"))), plan.after);
});

test("CP-05 reorganize replaces every position with a layout that has no overlaps; the graph is untouched", async () => {
  const { placeReviewed } = await feature("chatPlace.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const doc = await base();
  const plan = planFlowReview(doc, [block(INSERT)], "x");
  const placed = await placeReviewed(plan.after, true, engine);
  assert.deepEqual(placed.graph, plan.after.graph);
  const spots = Object.values(placed.layout.positions);
  assert.equal(spots.length, 5);
  assert.notDeepEqual(placed.layout.positions.analisar, doc.layout.positions.analisar, "the old nodes were reorganized too");
  for (const a of spots) for (const b of spots) if (a !== b) assert.ok(a.x + 150 <= b.x || b.x + 150 <= a.x || a.y + 56 <= b.y || b.y + 56 <= a.y, "no overlap");
});

test("CP-03 without a layout engine (or when it fails) new nodes still land below the drawing, never on top of it", async () => {
  const { placeReviewed } = await feature("chatPlace.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const doc = await base();
  const plan = planFlowReview(doc, [block({ nodes: [{ id: "a", type: "step" }, { id: "b", type: "step" }] })], "x");
  for (const failing of [null, () => Promise.reject(new Error("worker died"))]) {
    const placed = await placeReviewed(plan.after, false, failing);
    assert.deepEqual(placed.layout.positions.analisar, doc.layout.positions.analisar);
    assert.ok(placed.layout.positions.a.y > 340, "below the lowest node");
    assert.equal(placed.layout.positions.a.y, placed.layout.positions.b.y);
    assert.notEqual(placed.layout.positions.a.x, placed.layout.positions.b.x);
  }
});

test("CP-03 the chat sees the graph without positions, and a reviewed result keeps params and ids (undo is one history step)", async () => {
  const { flowOutline, planFlowReview } = await feature("chatReview.ts");
  const { createHistory, push, undo } = await feature("history.ts");
  const cmd = await feature("commands.ts");
  const doc = cmd.setParam(await base(), "analisar", "agent", "analista");
  assert.doesNotMatch(flowOutline(doc), /\b(x|y)\b|500|700/, "no coordinates in the outline");
  const plan = planFlowReview(doc, [block(INSERT)], "x");
  assert.equal(plan.status, "ready");
  assert.equal(plan.after.graph.nodes.find((n) => n.id === "analisar").params.agent, "analista");
  const history = push(createHistory(doc), plan.after);
  assert.equal(undo(history).present, doc, "one undo returns the very document the person had");
});

test("CP-03 a new node never lands on top of another one, even when there is no room between the nodes that stay", async () => {
  const { placeReviewed } = await feature("chatPlace.ts");
  const { planFlowReview } = await feature("chatReview.ts");
  const { starterFlow } = await feature("templates.ts");
  const { NODE_SIZE } = await feature("nodeTypes.ts");
  const doc = starterFlow();
  const plan = planFlowReview(doc, [block({
    nodes: [{ id: "revisar", type: "agent" }, { id: "avisar", type: "step" }],
    edges: [["n2", "revisar"], ["revisar", "n3"], ["n2", "avisar"]],
    remove: [["n2", "n3"]],
  })], "x");
  assert.equal(plan.status, "ready");
  const { positions } = (await placeReviewed(plan.after, false, engine)).layout;
  for (const id of ["n1", "n2", "n3"]) assert.deepEqual(positions[id], doc.layout.positions[id], `${id} did not move`);
  for (const id of ["revisar", "avisar"])
    for (const [other, b] of Object.entries(positions)) {
      const a = positions[id];
      if (other === id) continue;
      assert.ok(Math.abs(a.x - b.x) >= NODE_SIZE.width || Math.abs(a.y - b.y) >= NODE_SIZE.height, `${id} ${JSON.stringify(a)} covers ${other} ${JSON.stringify(b)}`);
    }
});

test("CP-07 the after drawing highlights new and changed nodes and new edges; an export has no highlight", async () => {
  const { flowMarks, planFlowReview } = await feature("chatReview.ts");
  const { flowToSvg } = await feature("toSvg.ts");
  const doc = await base();
  const plan = planFlowReview(doc, [block({ ...INSERT, nodes: [...INSERT.nodes, { id: "fim", label: "Encerrado" }] })], "x");
  const marks = flowMarks(doc, plan.after);
  assert.deepEqual(marks.nodes, { fim: "change", revisar: "add" });
  assert.equal(marks.edges.size, 2);
  const svg = flowToSvg(plan.after, { dark: true, marks });
  assert.equal(svg.match(/data-mark="add"/g).length, 3);
  assert.equal(svg.match(/data-mark="change"/g).length, 1);
  assert.doesNotMatch(flowToSvg(plan.after, { dark: true }), /data-mark/);
});
