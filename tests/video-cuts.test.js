// @ts-check
// EP-27.05: automatic cuts by pause (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { planCuts, MAX_SEGMENTS } = require("../ui/server/services/video-cuts-plan.service");
const { createCuts, readCuts, parseSilences } = require("../ui/server/services/video-cuts.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");
const { resolveBinary } = require("../tools/lib/video/binaries");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;
/** @param {number} startMs @param {number} endMs */
const w = (startMs, endMs) => ({ text: "oi", startMs, endMs });

test("CP-01: a long pause is cut with padding, including the silent start and end", () => {
  const plan = planCuts([w(1000, 1500), w(1700, 2000), w(4000, 4500)], { sourceMs: 6000 });
  assert.deepEqual(plan.cuts, [{ from: 0, to: 920 }, { from: 2080, to: 3920 }, { from: 4580, to: 6000 }]);
  assert.deepEqual(plan.keep, [{ from: 920, to: 2080 }, { from: 3920, to: 4580 }]);
});

test("CP-02: no cut ever falls inside a word, even with overlapping and unordered words", () => {
  const words = [];
  for (let i = 0; i < 300; i += 1) {
    const start = (i * 7919) % 60000;
    words.push(w(start, start + 50 + ((i * 131) % 900)));
  }
  words.push(w(10000, 30000));
  const plan = planCuts(words, { sourceMs: 60000, minPauseMs: 100, padMs: 0 });
  for (const cut of plan.cuts) {
    for (const word of words) assert.ok(cut.to <= word.startMs || cut.from >= word.endMs, `${cut.from}-${cut.to} inside ${word.startMs}-${word.endMs}`);
  }
});

test("CP-03: the output duration is the sum of the kept segments and the result is a valid manual cut", () => {
  const plan = planCuts([w(500, 900), w(3000, 3400), w(9000, 9400)], { sourceMs: 10000 });
  const sum = plan.keep.reduce((n, k) => n + k.to - k.from, 0);
  assert.deepEqual([plan.outputMs, plan.removedMs], [sum, 10000 - sum]);
  const edit = { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4", cuts: { mode: "manual", keep: plan.keep } };
  assert.deepEqual(validateVideoEdit(edit, { sourceDurationMs: 10000 }).errors, []);
});

test("CP-04: a pause with sound stays: only the silent part of a pause is removed", () => {
  const words = [w(0, 500), w(3000, 3500), w(6000, 6500)];
  const plan = planCuts(words, { sourceMs: 6500, silences: [{ from: 3600, to: 4000 }, { from: 4800, to: 6500 }] });
  assert.deepEqual(plan.cuts, [{ from: 3600, to: 4000 }, { from: 4800, to: 5920 }]);
  assert.deepEqual(planCuts(words, { sourceMs: 6500, silences: [] }).cuts, []);
});

test("CP-05: parameters are validated and the segment limit gives up the shortest cuts first", () => {
  const one = [w(0, 100)];
  assert.throws(() => planCuts(one, { sourceMs: 1000, minPauseMs: 50 }), withCode("invalid_pause"));
  assert.throws(() => planCuts(one, { sourceMs: 1000, padMs: 900 }), withCode("invalid_pad"));
  assert.throws(() => planCuts([], { sourceMs: 1000 }), withCode("no_words"));
  const many = Array.from({ length: 1300 }, (_, i) => w(i * 1000, i * 1000 + 100 + (i % 2) * 200));
  const plan = planCuts(many, { sourceMs: 1300000 });
  assert.ok(plan.keep.length <= MAX_SEGMENTS && plan.dropped > 0);
  assert.ok(Math.min(...plan.cuts.map((c) => c.to - c.from)) >= 540);
});

test("CP-06: silences are read from ffmpeg output and an open one lasts until the end", () => {
  const text = "frame:1\nlavfi.silence_start=-0.01\nframe:2\nlavfi.silence_end=1.5\nlavfi.silence_duration=1.5\nlavfi.silence_start=4.25\n";
  assert.deepEqual(parseSilences(text, 6000), [{ from: 0, to: 1500 }, { from: 4250, to: 6000 }]);
});

/** A 6 s clip with tone between 0-1 s, 2.2-2.8 s (not transcribed) and 5-6 s, plus its transcription. */
function video() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo cortes "));
  fs.mkdirSync(path.join(dir, "bruto"));
  fs.mkdirSync(path.join(dir, "trabalho"));
  const tone = "aevalsrc='if(lt(t,1)+between(t,2.2,2.8)+gte(t,5),0.5*sin(2*PI*440*t),0)':sample_rate=48000:duration=6";
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", "color=black:size=270x480:rate=30:duration=6", "-f", "lavfi", "-i", tone, "-c:v", "libx264", "-c:a", "aac", path.join(dir, "bruto", "a.mp4")], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ source: "bruto/a.mp4", words: [w(0, 1000), w(5000, 5900)] }));
  return dir;
}

test("CP-07: real ffmpeg: cortes.json keeps the untranscribed sound and can be read back", REAL, async () => {
  const dir = video();
  try {
    const result = await createCuts(dir, "bruto/a.mp4");
    assert.equal(result.silence, "used");
    assert.equal(result.cuts, 2);
    assert.equal(result.keep.length, 3);
    assert.ok(result.keep[1].from <= 2250 && result.keep[1].to >= 2750, JSON.stringify(result.keep));
    assert.deepEqual(readCuts(dir, "bruto/a.mp4"), result.keep);
    const wordsOnly = await createCuts(dir, "bruto/a.mp4", { silence: false });
    assert.deepEqual([wordsOnly.silence, wordsOnly.keep.length], ["off", 2]);
    assert.ok(wordsOnly.warnings.some((x) => x.code === "large_removal"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CP-08: missing or foreign transcription and cuts are errors with a code", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cortes-"));
  try {
    await assert.rejects(createCuts(dir, "bruto/a.mp4"), withCode("no_transcription"));
    assert.throws(() => readCuts(dir, "bruto/a.mp4"), withCode("no_cuts"));
    fs.mkdirSync(path.join(dir, "trabalho"));
    fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ source: "bruto/b.mp4", words: [] }));
    await assert.rejects(createCuts(dir, "bruto/a.mp4"), withCode("transcription_mismatch"));
    fs.writeFileSync(path.join(dir, "trabalho", "cortes.json"), JSON.stringify({ schema: "cuts@1", source: "bruto/b.mp4", keep: [{ from: 0, to: 1 }] }));
    assert.throws(() => readCuts(dir, "bruto/a.mp4"), withCode("cuts_mismatch"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
