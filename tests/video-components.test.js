// @ts-check
// EP-30.24 (phase C of the video Atelier): components of the project. A component is a block without script text; applying
// copies it into a free slot; the focal block is never a component; saved ones survive being deleted for the scenes that
// copied them.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript, readScriptV2 } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { readEditable, editScene } = require("../ui/server/services/video-scene-edit.service");
const { listComponents, saveComponent, renameComponent, deleteComponent } = require("../ui/server/services/video-components.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());
let n = 0;

const LINES = [{ id: "a", intent: "hook", narration: "Veja pelo método 5W2H.", screen: [{ text: "Uma skill com instruções", span: [0, 3], role: "focal" }] }];
/** @returns {string} a video whose only scene uses the illustrated layout (free slots: badge, label, key, window, flow, list) */
function illustrated() {
  const id = `cmp-${++n}`;
  initPrototype(fixture.dir, id, "Componentes");
  proposeScript(fixture.dir, id, "Vídeo", LINES);
  approveScript(fixture.dir, id, { by: "chat" });
  saveVideoScenes(fixture.dir, id, { schema: "video-scenes@2", title: "T", format: "9:16", fps: 30, style: "editorial", script_hash: readScript(fixture.dir, id).hash,
    scenes: [{ id: "a", intent: "hook", layout: "illustrated", background: "bg-a", dur: 6000, blocks: [{ type: "headline", role: "focal", slot: "lead", screen: 0 }] }] }, { rev: null });
  return id;
}
/** @returns {string} the 20 s benchmark, whose first scene has no free slot */
function benchmark() {
  const id = `cmp-${++n}`;
  initPrototype(fixture.dir, id, "Benchmark");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  approveScript(fixture.dir, id, { by: "chat" });
  saveVideoScenes(fixture.dir, id, benchmarkScenes(readScript(fixture.dir, id).hash), { rev: null });
  return id;
}
/** @param {string} id @param {any} changes @param {string} [sceneId] */
const change = (id, changes, sceneId = "a") => editScene(fixture.dir, id, { rev: readEditable(fixture.dir, id).rev, sceneId, changes, by: "Ana" });
const blocksOf = (/** @type {string} */ id, sceneId = "a") => /** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.scenes.find((/** @type {any} */ s) => s.id === sceneId).blocks;
/** @param {() => unknown} fn @param {string} code */
const refused = (fn, code) => assert.throws(fn, (/** @type {any} */ e) => e.code === code, `expected ${code}`);
const compiles = (/** @type {string} */ id) => compileScenesV2(/** @type {any} */ (readVideoScenes(fixture.dir, id)).doc, { script: readScriptV2(fixture.dir, id) }).ok;

test("CP-01: applying the native list copies it into a free slot and the preview compiles", () => {
  const id = illustrated();
  assert.deepEqual(readEditable(fixture.dir, id).scenes[0].freeSlots, ["badge", "label", "key", "window", "flow", "list"]);
  change(id, { addBlock: { component: "native-list", slot: "list" } });
  const blocks = blocksOf(id);
  assert.equal(blocks.length, 2);
  assert.deepEqual([blocks[1].type, blocks[1].slot, blocks[1].role], ["icon-list", "list", "background"]);
  assert.ok(compiles(id));
  assert.equal(readEditable(fixture.dir, id).scenes[0].freeSlots.includes("list"), false);
});

test("CP-02: a scene without that free slot refuses and writes nothing", () => {
  const id = illustrated();
  change(id, { addBlock: { component: "native-list", slot: "list" } });
  const rev = readEditable(fixture.dir, id).rev;
  refused(() => change(id, { addBlock: { component: "native-flow", slot: "list" } }), "slot_taken");
  const full = benchmark();
  assert.deepEqual(readEditable(fixture.dir, full).scenes[0].freeSlots, []);
  refused(() => change(full, { addBlock: { component: "native-badge", slot: "badge" } }, "abertura"), "slot_unknown");
  refused(() => change(id, { addBlock: { component: "nao-existe", slot: "flow" } }), "component_not_found");
  assert.equal(readEditable(fixture.dir, id).rev, rev);
});

test("CP-03: the focal block can be neither removed nor saved as a component", () => {
  const id = illustrated();
  refused(() => change(id, { removeBlock: 0 }), "focal_required");
  refused(() => saveComponent(fixture.dir, "Título", blocksOf(id)[0]), "focal_not_allowed");
  const full = benchmark();
  const withText = blocksOf(full, "abertura").find((/** @type {any} */ b) => b.role !== "focal" && b.screen !== undefined);
  refused(() => saveComponent(fixture.dir, "Texto", withText), "block_not_componentizable");
  const focalWithoutText = blocksOf(full, "abertura").find((/** @type {any} */ b) => b.role === "focal" && b.type === "timer-ring");
  refused(() => saveComponent(fixture.dir, "Relógio", focalWithoutText), "focal_not_allowed");
});

test("CP-04: a saved adjusted block is applied in another video of the project with its adjust, without the narration timing", () => {
  const first = illustrated();
  change(first, { addBlock: { component: "native-list", slot: "list" } });
  const stored = /** @type {any} */ (readVideoScenes(fixture.dir, first)).doc;
  stored.scenes[0].blocks[1].props.at = [1, 2, 3];
  stored.scenes[0].blocks[1].props.times = [100, 200, 300];
  stored.scenes[0].blocks[1].adjust = { dy: 30 };
  const saved = saveComponent(fixture.dir, "Lista dos 5W", stored.scenes[0].blocks[1]);
  assert.equal(saved.props.at, undefined);
  assert.equal(saved.props.times, undefined);
  const second = illustrated();
  change(second, { addBlock: { component: saved.id, slot: "list" } });
  const copy = blocksOf(second)[1];
  assert.deepEqual(copy.adjust, { dy: 30 });
  assert.equal(copy.props.at, undefined);
  assert.ok(compiles(second));
  assert.ok(listComponents(fixture.dir).some((c) => c.id === saved.id && !c.native));
});

test("CP-05: a name already used in the project, even by a native component, is refused", () => {
  const id = illustrated();
  change(id, { addBlock: { component: "native-badge", slot: "badge" } });
  const block = blocksOf(id)[1];
  const one = saveComponent(fixture.dir, "Selo azul", block);
  refused(() => saveComponent(fixture.dir, "selo AZUL", block), "name_taken");
  refused(() => saveComponent(fixture.dir, "Lista de ícones", block), "name_taken");
  refused(() => saveComponent(fixture.dir, "   ", block), "name_invalid");
  assert.equal(renameComponent(fixture.dir, one.id, "Selo verde").name, "Selo verde");
  refused(() => renameComponent(fixture.dir, "native-list", "Outro"), "component_not_found");
});

test("CP-06: editing a copy leaves the component and the other copies as they were", () => {
  const id = illustrated();
  change(id, { addBlock: { component: "native-list", slot: "list" } });
  change(id, { adjust: { block: 1, set: { dy: 60 } } });
  const native = listComponents(fixture.dir).find((c) => c.id === "native-list");
  assert.deepEqual(native.adjust, {});
  const other = illustrated();
  change(other, { addBlock: { component: "native-list", slot: "list" } });
  assert.equal(blocksOf(other)[1].adjust, undefined);
});

test("CP-07: deleting a component leaves the scenes that copied it working; a block can be moved or removed", () => {
  const id = illustrated();
  change(id, { addBlock: { component: "native-flow", slot: "flow" } });
  const saved = saveComponent(fixture.dir, "Fluxo meu", blocksOf(id)[1]);
  const other = illustrated();
  change(other, { addBlock: { component: saved.id, slot: "flow" } });
  deleteComponent(fixture.dir, saved.id);
  assert.equal(listComponents(fixture.dir).some((c) => c.id === saved.id), false);
  assert.ok(compiles(other));
  change(other, { blockSlot: { block: 1, slot: "list" } });
  assert.equal(blocksOf(other)[1].slot, "list");
  refused(() => change(other, { blockSlot: { block: 1, slot: "lead" } }), "slot_taken");
  change(other, { removeBlock: 1 });
  assert.equal(blocksOf(other).length, 1);
  assert.ok(compiles(other));
});
