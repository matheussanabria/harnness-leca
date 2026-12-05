// @ts-check
// EP-30.23 (phase B of the video Atelier): adjusting one block by hand (align, dy, scale, font) through the scene editor.
// The adjustment is bounded, applied after the template, kept when the text changes, and a refused one writes nothing.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript, readScriptV2 } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { readEditable, editScene } = require("../ui/server/services/video-scene-edit.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());
let n = 0;

function video() {
  const id = `adj-${++n}`;
  initPrototype(fixture.dir, id, "Ajuste");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  approveScript(fixture.dir, id, { by: "chat" });
  saveVideoScenes(fixture.dir, id, benchmarkScenes(readScript(fixture.dir, id).hash), { rev: null });
  return id;
}
/** @param {string} id @param {number} block @param {any} set @param {string} [sceneId] */
const adjust = (id, block, set, sceneId = "abertura") => editScene(fixture.dir, id, { rev: readEditable(fixture.dir, id).rev, sceneId, changes: { adjust: { block, set } }, by: "Ana" });
const blockOf = (/** @type {string} */ id, /** @type {number} */ j) => readEditable(fixture.dir, id).scenes[0].blocks[j];
/** @param {() => unknown} fn @param {string} code */
const refusedWith = (fn, code) => assert.throws(fn, (/** @type {any} */ e) => e.status === 422 && JSON.stringify(e.details).includes(code), `expected ${code}`);
/** @param {string} id @returns {string} the compiled html of the stored video */
const htmlOf = (id) => /** @type {any} */ (compileScenesV2(/** @type {any} */ (readVideoScenes(fixture.dir, id)).doc, { script: readScriptV2(fixture.dir, id) })).html;

test("CP-01: aligning a block to the end moves it and the video keeps the adjust", () => {
  const id = video();
  const before = htmlOf(id);
  adjust(id, 1, { align: "end" });
  assert.deepEqual(blockOf(id, 1).adjust, { align: "end" });
  assert.notEqual(htmlOf(id), before);
  assert.deepEqual(/** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.scenes[0].blocks[1].adjust, { align: "end" });
});

test("CP-02: a scale or shift outside the limits, or a font the block lacks, is refused and nothing is written", () => {
  const id = video();
  const rev = readEditable(fixture.dir, id).rev;
  refusedWith(() => adjust(id, 3, { scale: 2 }), "adjust_scale_invalid");
  refusedWith(() => adjust(id, 3, { dy: 500 }), "adjust_dy_invalid");
  refusedWith(() => adjust(id, 3, { align: "middle" }), "adjust_align_invalid");
  refusedWith(() => adjust(id, 0, { font: "mono" }), "adjust_font_unsupported");
  refusedWith(() => adjust(id, 3, { colour: "red" }), "adjust_key_unknown");
  assert.equal(readEditable(fixture.dir, id).rev, rev);
});

test("CP-03: a scale that pushes the text out of the text zone names the scene block", () => {
  const id = video();
  adjust(id, 3, { scale: 1.1 });
  const rev = readEditable(fixture.dir, id).rev;
  refusedWith(() => adjust(id, 3, { scale: 1.3 }), "adjust_too_wide");
  assert.equal(readEditable(fixture.dir, id).rev, rev);
  assert.deepEqual(blockOf(id, 3).adjust, { scale: 1.1 });
});

test("CP-04: the adjust survives editing the text of the scene", () => {
  const id = video();
  adjust(id, 1, { align: "end", font: "mono", dy: 20 });
  editScene(fixture.dir, id, { rev: readEditable(fixture.dir, id).rev, sceneId: "abertura", changes: { dur: 4000 }, by: "Ana" });
  assert.deepEqual(blockOf(id, 1).adjust, { align: "end", font: "mono", dy: 20 });
  editScene(fixture.dir, id, { rev: readEditable(fixture.dir, id).rev, sceneId: "abertura", changes: { screen: ["Quanto tempo você gasta", "para editar um vídeo de", "20", "segundos."] }, by: "Ana" });
  assert.deepEqual(blockOf(id, 1).adjust, { align: "end", font: "mono", dy: 20 });
});

test("CP-05: restoring removes the adjust and the layout is the template's again", () => {
  const id = video();
  const original = htmlOf(id);
  adjust(id, 1, { align: "end", dy: -30 });
  adjust(id, 1, null);
  assert.deepEqual(blockOf(id, 1).adjust, {});
  assert.equal(htmlOf(id), original);
  assert.equal("adjust" in /** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.scenes[0].blocks[1], false);
});

test("a layout-only edit leaves the approved script as it was", () => {
  const id = video();
  const before = JSON.stringify(readScript(fixture.dir, id));
  adjust(id, 1, { dy: 10 });
  assert.equal(JSON.stringify(readScript(fixture.dir, id)), before);
  assert.deepEqual(blockOf(id, 1).fonts, ["serif", "sans", "mono"]);
  assert.deepEqual(blockOf(id, 0).fonts, ["serif", "sans"]);
  assert.deepEqual(blockOf(id, 2).fonts, []);
});
