// @ts-check
// EP-28.02: a long recording is prepared once: resumable transcription and an index by time.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { buildIndex } = require("../ui/server/services/video-index.service");
const { loadResume, startPartial } = require("../ui/server/services/video-transcribe-resume.service");
const { transcribeVideo, TranscribeError } = require("../ui/server/services/video-transcribe.service");
const { EngineError, WORKER_SCRIPT } = require("../ui/server/services/video-transcribe-engine.service");
const { resolveBinary, resolveWhisper } = require("../tools/lib/video/binaries");

const tmp = (/** @type {string} */ p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const clean = (/** @type {string} */ d) => fs.rmSync(d, { recursive: true, force: true });
const w = (/** @type {string} */ text, /** @type {number} */ startMs, /** @type {number} */ endMs) => ({ text, startMs, endMs });
const META = { source: "bruto/a.mp4", model: "base", language: "pt", vad: true, audioBytes: 3 };

test("CP-01: sentences end at punctuation or at a long pause, and pauses are listed", () => {
  const index = buildIndex([w("Oi", 0, 300), w("pessoal.", 350, 800), w("Hoje", 900, 1200), w("vamos", 1250, 1500), w("falar", 2600, 2900), w("de", 2950, 3000), w("video?", 3050, 3500)]);
  assert.deepEqual(index.sentences.map((s) => [s.text, s.startMs, s.endMs, s.firstWord, s.lastWord]), [
    ["Oi pessoal.", 0, 800, 0, 1],
    ["Hoje vamos", 900, 1500, 2, 3],
    ["falar de video?", 2600, 3500, 4, 6],
  ]);
  assert.deepEqual(index.pauses, [{ startMs: 1500, endMs: 2600 }]);
  assert.deepEqual(buildIndex([]), { schema: "video-index@1", sentences: [], pauses: [] });
});

test("CP-02: a run keeps only what comes before the last finished window", () => {
  const dir = tmp("retomar ");
  const file = path.join(dir, "p.jsonl");
  try {
    const lines = [{ meta: META }, { start: 0, end: 5, words: [w("um", 0, 500)] }, { window: 30 }, { start: 31, end: 33, words: [w("dois", 31000, 31500)] }];
    fs.writeFileSync(file, `${lines.map((l) => JSON.stringify(l)).join("\n")}\n{"start":40,"wor`); // the last line was cut by a crash
    assert.deepEqual(loadResume(file, META), { words: [w("um", 0, 500)], segments: 1, resumeFrom: 30 });
    for (const other of [{ model: "small" }, { language: "en" }, { vad: false }, { source: "bruto/b.mp4" }, { audioBytes: 4 }]) {
      assert.deepEqual(loadResume(file, { ...META, ...other }).resumeFrom, 0, JSON.stringify(other));
    }
    assert.equal(loadResume(path.join(dir, "nao-existe"), META).resumeFrom, 0);
    startPartial(file, META, { words: [w("um", 0, 500)], resumeFrom: 30 });
    assert.equal(loadResume(file, META).resumeFrom, 30);
  } finally {
    clean(dir);
  }
});

/** A video folder; the fake ffmpeg writes a 3-byte audio. */
function folder() {
  const dir = path.join(tmp("longo "), "live 01");
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  fs.writeFileSync(path.join(dir, "bruto", "a.mp4"), "x");
  return dir;
}
const ffmpegFake = async (/** @type {string} */ _f, /** @type {string[]} */ args) => {
  fs.writeFileSync(args[args.length - 1], "wav");
  return { code: 0, stdout: "", stderr: "", timedOut: false };
};
const seg = (/** @type {number} */ s, /** @type {string} */ t) => ({ type: "segment", start: s, end: s + 1, words: [{ text: t, start: s, end: s + 0.5 }] });
const engine = (/** @type {(o: any) => any} */ body) => ({ name: "fake", remote: false, run: async (/** @type {any} */ o) => body(o) });
const fakeProbe = async () => ({ probe: { durationMs: 60000 } });
const go = (/** @type {string} */ dir, /** @type {any} */ e, /** @type {object} */ extra = {}) => transcribeVideo(dir, "bruto/a.mp4", { engine: e, ffmpeg: "f", probe: fakeProbe, run: ffmpegFake, model: "base", ...extra });

test("CP-03: a failed run resumes from the last window, without redoing it, and the result is complete", async () => {
  const dir = folder();
  try {
    const first = engine((o) => {
      o.onEvent(seg(0, "um"));
      o.onEvent({ type: "window", end: 30 });
      o.onEvent(seg(31, "perdida"));
      throw new EngineError("engine_failed", "caiu");
    });
    await assert.rejects(go(dir, first), (e) => e instanceof TranscribeError);
    /** @type {any[]} */ const seen = [];
    const second = engine((o) => {
      seen.push(o.resumeFrom);
      o.onEvent(seg(31, "dois"));
      o.onEvent({ type: "window", end: 60 });
    });
    const result = await go(dir, second);
    assert.deepEqual([seen, result.resumedFrom, result.words], [[30], 30, 2]);
    const doc = JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "transcricao.json"), "utf8"));
    assert.deepEqual(doc.words.map((/** @type {any} */ x) => x.text), ["um", "dois"]);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "indice.json"), "utf8")).schema, "video-index@1");
    assert.equal(fs.existsSync(path.join(dir, "trabalho", "transcricao.partial.jsonl")), false);
  } finally {
    clean(path.dirname(dir));
  }
});

test("CP-04: with resume off, or another model, the whole recording is done again", async () => {
  const dir = folder();
  try {
    const crash = engine((o) => {
      o.onEvent(seg(0, "um"));
      o.onEvent({ type: "window", end: 30 });
      throw new EngineError("engine_failed", "caiu");
    });
    /** @type {any[]} */ const seen = [];
    const ok = engine((o) => {
      seen.push(o.resumeFrom);
      o.onEvent(seg(0, "novo"));
    });
    await assert.rejects(go(dir, crash));
    await go(dir, ok, { model: "small" });
    await assert.rejects(go(dir, crash));
    await go(dir, ok, { resume: false });
    assert.deepEqual(seen, [0, 0]);
  } finally {
    clean(path.dirname(dir));
  }
});

const python = resolveWhisper();
const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
test("CP-05: the real worker marks every window and skips the finished ones", { skip: !(python.found && ffmpeg) && "needs the transcription environment" }, () => {
  const dir = tmp("janelas ");
  try {
    const wav = path.join(dir, "a.wav");
    const made = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", "100", "-c:a", "pcm_s16le", wav], { windowsHide: true });
    assert.equal(made.status, 0);
    const ends = (/** @type {string[]} */ extra) => {
      const r = spawnSync(/** @type {string} */ (python.path), [WORKER_SCRIPT, "--audio", wav, "--model", "base", "--language", "pt", "--window-seconds", "30", ...extra], { encoding: "utf8", windowsHide: true });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l)).filter((e) => e.type === "window").map((e) => Math.round(e.end));
    };
    const all = ends([]);
    assert.ok(all.length >= 3 && all.at(-1) === 100, JSON.stringify(all));
    assert.deepEqual(ends(["--resume-from", String(all[1])]), all.slice(2));
  } finally {
    clean(dir);
  }
});
