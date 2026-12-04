// @ts-check
// EP-30.22 (phase A of the video Atelier): editing a scene without the chat. Texts, duration, background, transition and
// order; the person's edit is the approval; a refused edit writes nothing; narration re-speaks only the changed scene.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { fakeEngines } = require("./helpers/narration-fixture");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript, hashOfScript } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { readEditable, editScene } = require("../ui/server/services/video-scene-edit.service");
const { startNarration, engines } = require("../ui/server/services/video-narration.service");

const fixture = createProjectFixture();
fixture.activate();
const original = { ...engines };
test.after(() => { Object.assign(engines, original); fixture.cleanup(); });
let n = 0;

function video() {
  const id = `edit-${++n}`;
  initPrototype(fixture.dir, id, "Edição");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  approveScript(fixture.dir, id, { by: "chat" });
  saveVideoScenes(fixture.dir, id, benchmarkScenes(readScript(fixture.dir, id).hash), { rev: null });
  return id;
}
/** @param {string} id @param {string} sceneId @param {any} changes @param {string} [rev] */
const edit = (id, sceneId, changes, rev) => editScene(fixture.dir, id, { rev: rev ?? readEditable(fixture.dir, id).rev, sceneId, changes, by: "Ana" });
/** @param {() => unknown} fn @param {number} status @param {string} code */
const refused = (fn, status, code) => assert.throws(fn, (/** @type {any} */ e) => e.status === status && e.code === code, `expected ${status} ${code}`);

test("CP-01: the edited text shows in the scenes and the script is approved by the person with the new hash", () => {
  const id = video();
  const before = readEditable(fixture.dir, id);
  assert.equal(before.scenes.length, 5);
  edit(id, "pedido", { narration: "Com o Harness, basta pedir em uma frase só.", screen: ["Com o Harness, basta pedir", "uma frase só.", "cria um vídeo"] });
  const script = readScript(fixture.dir, id);
  assert.equal(script.state, "approved");
  assert.equal(script.approvedBy, "Ana");
  assert.equal(script.hash, hashOfScript(script));
  assert.equal(script.lines[1].screen[1].text, "uma frase só.");
  assert.notEqual(script.hash, before.rev);
  const after = readEditable(fixture.dir, id);
  assert.equal(after.scenes[1].screen[1].text, "uma frase só.");
  assert.equal(/** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.script_hash, script.hash);
  assert.equal(after.scenes[0].narration, before.scenes[0].narration, "the other scenes keep their text");
});

test("CP-02: an invalid duration is refused with its field and nothing is written", () => {
  const id = video();
  const rev = readEditable(fixture.dir, id).rev;
  const scriptBefore = JSON.stringify(readScript(fixture.dir, id));
  refused(() => edit(id, "abertura", { dur: 12000 }, rev), 422, "scene_dur_invalid");
  refused(() => edit(id, "abertura", { dur: 500 }, rev), 422, "scene_dur_invalid");
  refused(() => edit(id, "abertura", { background: "nao-existe" }, rev), 422, "invalid_video");
  refused(() => edit(id, "abertura", { colour: "red" }, rev), 400, "change_unknown");
  refused(() => edit(id, "abertura", { screen: ["so um"] }, rev), 422, "screen_invalid");
  assert.equal(readEditable(fixture.dir, id).rev, rev);
  assert.equal(JSON.stringify(readScript(fixture.dir, id)), scriptBefore, "a refused edit leaves the script as it was");
});

test("CP-02: a narration too long to compile restores the script", () => {
  const id = video();
  const rev = readEditable(fixture.dir, id).rev;
  const scriptBefore = JSON.stringify(readScript(fixture.dir, id));
  refused(() => edit(id, "chamada", { narration: "x ".repeat(2000) }, rev), 422, "line_narration_invalid");
  assert.equal(JSON.stringify(readScript(fixture.dir, id)), scriptBefore);
  edit(id, "chamada", { dur: 4000, background: "bg-b", transition_in: "whip-pan" }, rev);
  const scene = readEditable(fixture.dir, id).scenes[4];
  assert.deepEqual([scene.fixedDur, scene.background, scene.transition_in], [4000, "bg-b", "whip-pan"]);
});

test("CP-03: moving a scene changes the order of the script, the scenes and the list", () => {
  const id = video();
  edit(id, "aprovacao", { moveTo: 1 });
  const order = ["abertura", "aprovacao", "pedido", "roteiro", "chamada"];
  assert.deepEqual(readEditable(fixture.dir, id).scenes.map((s) => s.id), order);
  assert.deepEqual(readScript(fixture.dir, id).lines.map((/** @type {any} */ l) => l.id), order);
  assert.deepEqual(/** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.scenes.map((/** @type {any} */ s) => s.id), order);
  assert.deepEqual(readEditable(fixture.dir, id).scenes.map((s) => s.index), [0, 1, 2, 3, 4]);
});

test("CP-04: narrating after an edit speaks only the scene whose text changed", async () => {
  const id = video();
  const first = fakeEngines();
  Object.assign(engines, original, first);
  await /** @type {any} */ (startNarration(fixture.dir, id, { author: "user" })).done;
  assert.equal(first.calls.speak, 5);
  edit(id, "chamada", { narration: "Comente HARNESS e receba o roteiro completo.", screen: ["Comente", "HARNESS", "e receba", "o roteiro"] });
  const second = fakeEngines();
  Object.assign(engines, original, second);
  await /** @type {any} */ (startNarration(fixture.dir, id, { author: "user" })).done;
  assert.equal(second.calls.speak, 1, "only the edited scene is spoken again");
});

test("CP-05: a stale rev is a conflict and the other edit is not lost", () => {
  const id = video();
  const stale = readEditable(fixture.dir, id).rev;
  edit(id, "abertura", { dur: 4000 }, stale);
  const scriptAfterFirst = JSON.stringify(readScript(fixture.dir, id));
  refused(() => edit(id, "abertura", { dur: 5000 }, stale), 409, "rev_conflict");
  assert.equal(readEditable(fixture.dir, id).scenes[0].fixedDur, 4000);
  assert.equal(JSON.stringify(readScript(fixture.dir, id)), scriptAfterFirst);
  refused(() => edit(id, "nao-existe", { dur: 3000 }), 404, "scene_not_found");
});

test("CP-06: an edit made by hand survives another scene being rewritten by the agent", () => {
  const id = video();
  edit(id, "abertura", { dur: 4200 });
  edit(id, "pedido", { narration: "Com o Harness, basta pedir em uma frase só.", screen: ["Com o Harness, basta pedir", "uma frase só.", "cria um vídeo"] });
  const stored = /** @type {any} */ (readVideoScenes(fixture.dir, id));
  const doc = { ...stored.doc, scenes: stored.doc.scenes.map((/** @type {any} */ s) => (s.id === "roteiro" ? { ...s, dur: 6000 } : s)) };
  saveVideoScenes(fixture.dir, id, doc, { rev: stored.rev, author: "agent" });
  const now = readEditable(fixture.dir, id);
  assert.equal(now.scenes[0].fixedDur, 4200);
  assert.equal(now.scenes[1].screen[1].text, "uma frase só.");
  assert.equal(now.scenes[2].fixedDur, 6000);
});
