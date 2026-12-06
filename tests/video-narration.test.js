// @ts-check
// EP-30.20: narration and music from the app, with a fake voice and transcriber (no real engine).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { FIRST_VIDEO, FIRST_VIDEO_LINES } = require("./helpers/first-video");
const { fakeEngines } = require("./helpers/narration-fixture");
const { voiceBurst } = require("./helpers/music-fixture");
const { initPrototype, getPrototypesBaseDir } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { executeAtelierTool, getGeminiFunctionDeclarations } = require("../ui/server/services/atelier-tools.service");
const { TOOL_INSTRUCTION } = require("../ui/server/services/atelier-tool-instruction.service");
const { startNarration, narrationStatus, engines } = require("../ui/server/services/video-narration.service");
const { listMusic } = require("../ui/server/services/video-music-list.service");
const { audioSourceOf } = require("../ui/server/controllers/motion-export.controller");

const fixture = createProjectFixture();
fixture.activate();
const original = { ...engines };
test.after(() => { Object.assign(engines, original); fixture.cleanup(); });
let n = 0;

/** A prototype with the benchmark video-scenes@2; approved unless said otherwise. */
function video({ approve = true } = {}) {
  const id = `nar-${++n}`;
  initPrototype(fixture.dir, id, "Narração");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  approveScript(fixture.dir, id, { by: "teste" });
  saveVideoScenes(fixture.dir, id, benchmarkScenes(readScript(fixture.dir, id).hash), { rev: null });
  if (!approve) proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  return id;
}
const protoDir = (/** @type {string} */ id) => path.join(getPrototypesBaseDir(fixture.dir), id);
const allFiles = (/** @type {string} */ id) => fs.readdirSync(protoDir(id), { recursive: true }).map(String).sort()
  .filter((f) => fs.statSync(path.join(protoDir(id), f)).isFile());
const contents = (/** @type {string} */ id, /** @type {(f: string) => boolean} */ keep = () => true) =>
  allFiles(id).filter(keep).map((f) => `${f}:${fs.readFileSync(path.join(protoDir(id), f)).toString("base64")}`);
const voiceFiles = (/** @type {string} */ id) => Object.keys(/** @type {any} */ (audioSourceOf(fixture.dir, id, "video")).voice);
const narrate = async (/** @type {string} */ id) => {
  const started = startNarration(fixture.dir, id);
  assert.equal(started.ok, true, JSON.stringify(started));
  return /** @type {any} */ (started).done;
};

test("CP-41 (EP-30.20 CP-01): every scene with text gets audio and times, and the duration follows the speech", async () => {
  Object.assign(engines, fakeEngines({ wordMs: 400 }));
  const id = video();
  const durs = () => /** @type {any} */ (readVideoScenes(fixture.dir, id)).doc.scenes.map((/** @type {any} */ s) => s.dur);
  const before = durs();
  assert.equal(narrationStatus(fixture.dir, id).state, "none");
  const result = await narrate(id);
  assert.equal(result.ok, true, JSON.stringify(result));
  const status = narrationStatus(fixture.dir, id);
  assert.deepEqual([status.state, status.running, status.error], ["ready", false, null]);
  assert.deepEqual(status.scenes, { total: 5, narrated: 5, outdated: 0, orphaned: 0 });
  assert.notDeepEqual(durs(), before);
  assert.equal(durs().reduce((/** @type {number} */ a, /** @type {number} */ d) => a + d, 0), result.totalMs);
  assert.equal(voiceFiles(id).length, 5, "the export finds the voice");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES.map((l, i) => (i ? l : { ...l, narration: `${l.narration.slice(0, -1)} hoje?` })));
  const stale = narrationStatus(fixture.dir, id);
  assert.deepEqual([stale.state, stale.approved], ["stale", false]);
});

test("a video of a video-script@1 is narrated and its voice reaches the export (EP-30.20)", async () => {
  Object.assign(engines, fakeEngines({ wordMs: 300 }));
  const id = `nar-${++n}`;
  initPrototype(fixture.dir, id, "V1");
  proposeScript(fixture.dir, id, FIRST_VIDEO.title, FIRST_VIDEO_LINES);
  approveScript(fixture.dir, id, { by: "teste" });
  saveVideoScenes(fixture.dir, id, FIRST_VIDEO, { rev: null });
  const result = await narrate(id);
  assert.equal(result.ok, true, JSON.stringify(result));
  const status = narrationStatus(fixture.dir, id);
  assert.equal(status.state, "ready");
  assert.equal(voiceFiles(id).length, status.scenes.total);
});

test("CP-42 (EP-30.20 CP-02): video_narrate refuses a script that is not approved and writes nothing", async () => {
  const fakes = fakeEngines();
  Object.assign(engines, fakes);
  const id = video({ approve: false });
  const before = contents(id);
  const out = await executeAtelierTool("video_narrate", {}, { projectDir: fixture.dir, protoId: id });
  assert.equal(out.ok, false);
  assert.match(String(out.error), /script_not_approved/);
  assert.equal(fakes.calls.speak, 0);
  assert.deepEqual(contents(id), before);
});

test("video_narrate is in the catalog of every engine and narrates an approved video (EP-30.20)", async () => {
  Object.assign(engines, fakeEngines());
  assert.ok(getGeminiFunctionDeclarations().some((d) => d.name === "video_narrate"));
  assert.match(TOOL_INSTRUCTION, /<tool name="video_narrate">/);
  const out = /** @type {any} */ (await executeAtelierTool("video_narrate", {}, { projectDir: fixture.dir, protoId: video() }));
  assert.equal(out.ok, true, out.error);
  assert.equal(out.result.narratedScenes, 5);
});

test("CP-43 (EP-30.20 CP-03): a second narration in the same project is refused with a clear message", async () => {
  Object.assign(engines, fakeEngines());
  const first = video();
  const second = video();
  const started = startNarration(fixture.dir, first);
  assert.equal(started.ok, true);
  assert.equal(narrationStatus(fixture.dir, first).running, true);
  const refused = /** @type {any} */ (startNarration(fixture.dir, second));
  assert.deepEqual([refused.ok, refused.code], [false, "narration_running"]);
  assert.match(refused.message, /em andamento/);
  await /** @type {any} */ (started).done;
  assert.equal((await narrate(second)).ok, true, "free again after the first ends");
});

test("CP-44 (EP-30.20 CP-04): a voice or transcription failure shows an error without paths and leaves the video as it was", async () => {
  Object.assign(engines, fakeEngines());
  const id = video();
  await narrate(id);
  // the video: everything except the voice cache, which a failed run may extend
  const state = () => contents(id, (f) => !/[0-9a-f]{16}\.(wav|json)$/.test(f));
  const before = state();
  for (const [name, fail] of /** @type {const} */ ([["speak", { failSpeakAt: 3 }], ["transcribe", { failTranscribeAt: 3 }]])) {
    Object.assign(engines, fakeEngines({ ...fail, wordMs: 500, voiceId: `fake:${name}` })); // a new voice id skips the cache
    const result = await narrate(id);
    assert.equal(result.ok, false);
    const status = narrationStatus(fixture.dir, id);
    assert.ok(status.error && status.error.message.length > 10);
    assert.doesNotMatch(JSON.stringify([result, status]), /[A-Za-z]:\\|\/home\/|secret-folder/);
    assert.deepEqual(state(), before);
  }
});

test("the status tells why SAPI replaced Piper, without the model path (EP-30.20 RF7)", () => {
  Object.assign(engines, fakeEngines({ fallbackReason: "model file not found: C:\\secret-folder\\x.onnx (set HARNESS_VOICE_DIR)" }));
  const status = narrationStatus(fixture.dir, video());
  assert.equal(status.voice?.fallbackReason, "o modelo de voz do Piper não foi encontrado");
  assert.doesNotMatch(JSON.stringify(status), /secret-folder/);
});

test("CP-45 (EP-30.20 CP-05): the music folder is listed with relative WAV names only", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-music-list-"));
  try {
    fs.mkdirSync(path.join(dir, "calmas"));
    for (const f of ["b.wav", "a.wav", path.join("calmas", "c.WAV")]) fs.writeFileSync(path.join(dir, f), voiceBurst(0.1));
    fs.writeFileSync(path.join(dir, "fake.wav"), "not a wave file but long enough to pass the size check ok");
    fs.writeFileSync(path.join(dir, "notes.txt"), "x");
    assert.deepEqual(listMusic({ dir }), { folderFound: true, files: ["a.wav", "b.wav", "calmas/c.WAV"] });
    assert.deepEqual(listMusic({ dir: path.join(dir, "missing") }), { folderFound: false, files: [] });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("narration routes: protected write, 202 then state, 409 when not approved, no paths (EP-30.20 RF2, RF4)", async () => {
  Object.assign(engines, fakeEngines());
  const server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const base = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
  const url = (/** @type {string} */ id) => `${base}/api/project/${fixture.slug}/design/prototypes/${id}/narration`;
  const post = (/** @type {string} */ id, origin = base) => fetch(url(id), { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: "{}" });
  try {
    const id = video();
    assert.equal((await post(id, "http://evil.test")).status, 403);
    assert.equal((await post(video({ approve: false }))).status, 409);
    assert.equal((await post("nope")).status, 404);
    const started = await post(id);
    assert.equal(started.status, 202);
    let status = /** @type {any} */ (await started.json()).narration;
    for (let i = 0; status.running && i < 200; i += 1) {
      await new Promise((r) => setTimeout(r, 50));
      status = /** @type {any} */ (await (await fetch(url(id))).json()).narration;
    }
    assert.equal(status.state, "ready");
    const music = await (await fetch(`${base}/api/project/${fixture.slug}/design/motion/music`)).text();
    assert.deepEqual(Object.keys(JSON.parse(music)), ["ok", "folderFound", "files"]);
    assert.doesNotMatch(JSON.stringify(status) + music, /[A-Za-z]:[\\/]/);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  }
});
