// @ts-check
// EP-28.11: marking clips while the transcription still runs (server side).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("node:url");
const { removeDir } = require("./helpers/temp-dir");
const { transcribeVideo, TranscribeError } = require("../ui/server/services/video-transcribe.service");
const { EngineError } = require("../ui/server/services/video-transcribe-engine.service");
const { readTranscriptView } = require("../ui/server/services/video-transcribe-progress.service");
const { readOverview } = require("../ui/server/services/video-clips-overview.service");
const { readClips, saveClips } = require("../ui/server/services/video-clips.service");
const { readWords } = require("../ui/server/services/video-panel-state.service");

const HOUR_MS = 3_600_000;
const LIMITS = { durationMs: 3 * HOUR_MS };

/** A video folder with one source. */
function folder() {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "parcial ")), "live 01");
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  fs.writeFileSync(path.join(dir, "bruto", "a.mp4"), "x");
  return dir;
}
const clean = (/** @type {string} */ dir) => removeDir(path.dirname(dir));

/** One second of silence as a valid 16 kHz mono WAV, the output of the fake ffmpeg. */
function wavFile() {
  const h = Buffer.alloc(44 + 32000);
  h.write("RIFF", 0); h.writeUInt32LE(36 + 32000, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24);
  h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(32000, 40);
  return h;
}
const ffmpegFake = async (/** @type {string} */ _f, /** @type {string[]} */ args) => {
  fs.writeFileSync(args[args.length - 1], wavFile());
  return { code: 0, stdout: "", stderr: "", timedOut: false };
};
const seg = (/** @type {number} */ s, /** @type {string} */ t) => ({ type: "segment", start: s, end: s + 1, words: [{ text: t, start: s, end: s + 0.5 }] });
/** Runs the real transcription service over a fake engine. @param {string} dir @param {(o: any) => any} body */
const go = (dir, body) => transcribeVideo(dir, "bruto/a.mp4", {
  engine: { name: "fake", remote: false, run: async (/** @type {any} */ o) => body(o) },
  ffmpeg: "f", probe: async () => ({ probe: { durationMs: LIMITS.durationMs } }), run: ffmpegFake, model: "base",
});
const texts = (/** @type {{ words: { text: string }[] }} */ view) => view.words.map((x) => x.text);
const clip = (/** @type {string} */ id, /** @type {number} */ startMs) => ({ id, origin: "manual", state: "accepted", startMs, endMs: startMs + 40000, target: "reels", title: id });
const doc = (/** @type {object[]} */ items) => ({ schema: "video-clips@1", source: "bruto/a.mp4", rev: 0, items });

test("CP-01: a clip marked in the transcribed part is saved while the job is still running", async () => {
  const dir = folder();
  try {
    await go(dir, (o) => {
      o.onEvent(seg(100, "um"));
      o.onEvent({ type: "window", end: 3600 });
      assert.equal(readTranscriptView(dir).transcribedUntilMs, HOUR_MS);
      const saved = saveClips(dir, doc([clip("a", 100000)]), LIMITS);
      assert.deepEqual([saved.rev, saved.items[0].startMs, saved.items[0].endMs], [1, 100000, 140000]);
      o.onEvent({ type: "window", end: 7200 });
    });
  } finally { clean(dir); }
});

test("CP-02: the limit advances and the new words and speech appear when a window ends", async () => {
  const dir = folder();
  try {
    await go(dir, async (o) => {
      o.onEvent(seg(1, "um"));
      assert.throws(() => readTranscriptView(dir), (/** @type {any} */ e) => e.code === "no_transcription" && e.status === 404, "nothing before the first window");
      o.onEvent({ type: "window", end: 600 });
      o.onEvent(seg(601, "dois"));
      const first = readTranscriptView(dir);
      assert.deepEqual([first.partial, first.transcribedUntilMs, first.language, texts(first)], [true, 600000, "pt", ["um"]], "a segment of an unfinished window is not shown");
      assert.throws(() => readWords(dir), (/** @type {any} */ e) => e.code === "no_transcription", "captions, suggestions and correction still wait for the final text");
      const before = await readOverview(dir, 1_200_000);
      assert.deepEqual([before.partial, before.transcribedUntilMs, before.speech[0] > 0, before.speech[120]], [true, 600000, true, 0]);
      o.onEvent({ type: "window", end: 1200 });
      assert.deepEqual(texts(readTranscriptView(dir)), ["um", "dois"]);
      const after = await readOverview(dir, 1_200_000);
      assert.equal(after.transcribedUntilMs, 1200000);
      assert.ok(after.speech[120] > 0, "the overview fills as windows end");
      assert.deepEqual(after.dbfs, before.dbfs);
    });
  } finally { clean(dir); }
});

test("CP-03: a mark after the limit keeps the player time", async () => {
  const model = path.join(__dirname, "..", "ui", "web", "src", "features", "video", "clips-model.ts");
  const { snapToWords } = await import(pathToFileURL(model).href);
  const words = [{ text: "ultima", startMs: 598000, endMs: 599000 }];
  assert.deepEqual(snapToWords(900000, words, 300), { ms: 900000, index: null });
});

test("CP-04: after a failed or interrupted run the finished windows stay readable", async () => {
  const dir = folder();
  try {
    await assert.rejects(go(dir, (o) => {
      o.onEvent(seg(1, "um"));
      o.onEvent({ type: "window", end: 600 });
      o.onEvent(seg(601, "perdida"));
      throw new EngineError("engine_failed", "caiu");
    }), (e) => e instanceof TranscribeError);
    const view = readTranscriptView(dir);
    assert.deepEqual([view.partial, view.transcribedUntilMs, texts(view)], [true, 600000, ["um"]]);
  } finally { clean(dir); }
});

test("CP-05: the final transcription replaces the partial view", async () => {
  const dir = folder();
  try {
    await go(dir, (o) => { o.onEvent(seg(1, "um")); o.onEvent({ type: "window", end: 600 }); o.onEvent(seg(601, "dois")); });
    const view = readTranscriptView(dir);
    assert.deepEqual(texts(view), ["um", "dois"]);
    assert.ok(!("partial" in view) && !("transcribedUntilMs" in view), "the final answer has the same shape as before");
    assert.ok(!("partial" in (await readOverview(dir, 1_200_000))));
  } finally { clean(dir); }
});

test("CP-06: clips saved during the partial view are kept with the same times when the job ends", async () => {
  const dir = folder();
  try {
    const items = [clip("antes", 100000), clip("depois", 5_880_000)];
    await go(dir, (o) => {
      o.onEvent(seg(100, "um"));
      o.onEvent({ type: "window", end: 3600 });
      saveClips(dir, doc(items), LIMITS);
      o.onEvent(seg(5880, "dois"));
    });
    assert.deepEqual(readClips(dir).items, items);
    assert.equal(readClips(dir).rev, 1);
  } finally { clean(dir); }
});

test("CP-07: a line cut at the end of the partial file is ignored", () => {
  const dir = folder();
  try {
    fs.mkdirSync(path.join(dir, "trabalho"));
    const meta = { source: "bruto/a.mp4", model: "base", language: "pt", vad: true, audioBytes: 3 };
    const lines = [{ meta }, { start: 0, end: 5, words: [{ text: "um", startMs: 0, endMs: 500 }] }, { window: 600 }];
    fs.writeFileSync(path.join(dir, "trabalho", "transcricao.partial.jsonl"), `${lines.map((l) => JSON.stringify(l)).join("\n")}\n{"start":601,"wor`);
    const view = readTranscriptView(dir);
    assert.deepEqual([view.transcribedUntilMs, texts(view)], [600000, ["um"]]);
  } finally { clean(dir); }
});
