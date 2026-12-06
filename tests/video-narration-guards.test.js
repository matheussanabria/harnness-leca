// @ts-check
// EP-30.20, review fixes: what the export refuses, orphan voices, bounded engine calls and errors without paths.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { FIRST_VIDEO, FIRST_VIDEO_LINES } = require("./helpers/first-video");
const { fakeEngines } = require("./helpers/narration-fixture");
const { initPrototype, getPrototypesBaseDir } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { executeAtelierTool } = require("../ui/server/services/atelier-tools.service");
const { createLocalTranscriber } = require("../ui/server/services/video-scenes-timing.service");
const { startNarration, narrationStatus, engines } = require("../ui/server/services/video-narration.service");
const { audioSourceOf, queue } = require("../ui/server/controllers/motion-export.controller");

const fixture = createProjectFixture();
fixture.activate();
const original = { ...engines };
test.after(() => { Object.assign(engines, original); fixture.cleanup(); });
test.beforeEach(() => { Object.assign(engines, original, fakeEngines()); });
let n = 0;

function video() {
  const id = `guard-${++n}`;
  initPrototype(fixture.dir, id, "Guardas");
  proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
  approveScript(fixture.dir, id, { by: "teste" });
  saveVideoScenes(fixture.dir, id, benchmarkScenes(readScript(fixture.dir, id).hash), { rev: null });
  return id;
}
const narrate = async (/** @type {string} */ id, /** @type {any} */ opts) => /** @type {any} */ (startNarration(fixture.dir, id, opts)).done;
const never = () => new Promise(() => {});

/** Runs `use` with a function that asks the export route for audio; accepted jobs are cancelled at once. */
async function withExport(/** @type {(ask: (id: string) => Promise<{ status: number, body: any }>) => Promise<void>} */ use) {
  const server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const base = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
  try {
    await use(async (id) => {
      const res = await fetch(`${base}/api/project/${fixture.slug}/design/prototypes/${id}/motion/video/export`, { method: "POST", headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify({ format: "mp4", audio: true }) });
      const body = /** @type {any} */ (await res.json());
      if (body.job) queue.cancel(body.job.id);
      return { status: res.status, body };
    });
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  }
}

test("the export refuses audio with a stale or unapproved narration, and accepts none and ready (EP-30.20)", async () => {
  await withExport(async (ask) => {
    const id = video();
    assert.equal((await ask(id)).status, 202, "no narration: effects and music keep working");
    await narrate(id);
    assert.equal((await ask(id)).status, 202, "ready");
    const doc = /** @type {any} */ (readVideoScenes(fixture.dir, id));
    doc.doc.scenes[0].dur = 2000;
    saveVideoScenes(fixture.dir, id, doc.doc, { rev: doc.rev });
    const stale = await ask(id);
    assert.deepEqual([stale.status, stale.body.code], [409, "narration_stale"]);
    assert.match(stale.body.error, /desatualizada/);
    await narrate(id);
    proposeScript(fixture.dir, id, "Vídeo", BENCHMARK_LINES);
    const unapproved = await ask(id);
    assert.deepEqual([unapproved.status, unapproved.body.code], [409, "script_not_approved"]);
  });
});

test("the export refuses audio while a narration of the project is running (EP-30.20)", async () => {
  await withExport(async (ask) => {
    const id = video();
    const other = video();
    const stop = new AbortController();
    Object.assign(engines, { createVoice: () => ({ id: "hang", speak: never }) });
    const started = /** @type {any} */ (startNarration(fixture.dir, id, { signal: stop.signal }));
    const refused = await ask(other);
    assert.deepEqual([refused.status, refused.body.code], [409, "narration_running"]);
    stop.abort();
    await started.done;
  });
});

test("the voice of a removed caption is neither mixed nor ducked, and is counted apart (EP-30.20)", async () => {
  const id = `guard-${++n}`;
  initPrototype(fixture.dir, id, "Órfã");
  proposeScript(fixture.dir, id, FIRST_VIDEO.title, FIRST_VIDEO_LINES);
  approveScript(fixture.dir, id, { by: "teste" });
  saveVideoScenes(fixture.dir, id, FIRST_VIDEO, { rev: null });
  await narrate(id);
  const total = narrationStatus(fixture.dir, id).scenes.total;
  const stored = /** @type {any} */ (readVideoScenes(fixture.dir, id));
  const scene = stored.doc.scenes.find((/** @type {any} */ s) => s.blocks.length > 1 && s.blocks.some((/** @type {any} */ b) => b.type === "kinetic-caption"));
  scene.blocks = scene.blocks.filter((/** @type {any} */ b) => b.type !== "kinetic-caption");
  saveVideoScenes(fixture.dir, id, stored.doc, { rev: stored.rev });
  const counts = narrationStatus(fixture.dir, id).scenes;
  assert.deepEqual([counts.total, counts.narrated, counts.orphaned], [total - 1, total - 1, 1]);
  const music = /** @type {any} */ ({ file: "x.wav" });
  const source = /** @type {any} */ (audioSourceOf(fixture.dir, id, "video", music));
  assert.equal(source.voice[scene.id], undefined);
  assert.equal(source.speech[scene.id], undefined);
  assert.equal(Object.keys(source.voice).length, total - 1);
});

test("a hung transcriber times out or is aborted, and the project is free again (EP-30.20)", async () => {
  const id = video();
  /** @type {AbortSignal[]} */ const signals = [];
  const resolveEngine = () => ({ run: (/** @type {any} */ o) => { signals.push(o.signal); return never(); } });
  engines.createTranscriber = () => createLocalTranscriber({ resolveEngine, timeoutMs: 40 });
  assert.equal((await narrate(id)).error.code, "engine_timeout");
  assert.equal(signals[0].aborted, true, "the worker is told to stop");
  engines.createTranscriber = () => createLocalTranscriber({ resolveEngine });
  engines.callTimeoutMs = 40;
  assert.equal((await narrate(id)).error.code, "engine_timeout", "the app bounds the call too");
  engines.callTimeoutMs = 60000;
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 40);
  const out = await executeAtelierTool("video_narrate", {}, { projectDir: fixture.dir, protoId: id, signal: stop.signal });
  assert.match(String(out.error), /narration_cancelled/);
  assert.equal(signals.at(-1)?.aborted, true);
  assert.equal(narrationStatus(fixture.dir, id).running, false);
});

test("the agent loop hands its abort signal to video_narrate (EP-30.20)", async () => {
  const { createAtelierAgentLoop } = require("../ui/server/services/atelier-agent-loop.service");
  const id = video();
  Object.assign(engines, { createVoice: () => ({ id: "hang", speak: never }) });
  const stop = new AbortController();
  const loop = createAtelierAgentLoop({ projectDir: fixture.dir, protoId: id, modelTurn: async () => ({ toolCalls: [{ name: "video_narrate", args: {} }] }) });
  setTimeout(() => stop.abort(), 60);
  const out = /** @type {any} */ (await loop.run("narre", { signal: stop.signal }));
  assert.equal(out.status, "aborted");
  assert.equal(narrationStatus(fixture.dir, id).error?.code, "narration_cancelled");
});

test("an unexpected failure is a tool error and a recorded state, without absolute paths (EP-30.20)", async () => {
  const id = video();
  fs.mkdirSync(path.join(getPrototypesBaseDir(fixture.dir), id, "audio", "voice", "broken.timing.json"), { recursive: true });
  const out = await executeAtelierTool("video_narrate", {}, { projectDir: fixture.dir, protoId: id });
  assert.equal(out.ok, false);
  assert.match(String(out.error), /narration_failed/);
  assert.doesNotMatch(String(out.error), /[A-Za-z]:\\|EISDIR|timing\.json/);
  const started = /** @type {any} */ (startNarration(fixture.dir, id)); // the HTTP path does not wait for it
  assert.equal((await started.done).ok, false);
  const status = narrationStatus(fixture.dir, id);
  assert.deepEqual([status.running, status.error?.code], [false, "narration_failed"]);
});
