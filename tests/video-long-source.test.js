// @ts-check
// EP-28.07: video sources of several hours (limits of the source, output limit kept, free space before extraction).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { sourceLimits } = require("../tools/lib/video/source-limits");
const { maxOutputMs } = require("../tools/lib/video/limits");
const { checkLimits, ProbeError } = require("../ui/server/services/video-probe.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");
const { audioBytesFor, assertFreeSpace } = require("../ui/server/services/video-disk-space.service");
const { transcribeVideo } = require("../ui/server/services/video-transcribe.service");

const HOUR = 3600 * 1000;
const MB = 1024 * 1024;
const refused = (/** @type {string} */ code) => (/** @type {any} */ e) => e instanceof ProbeError && e.code === code;

test("CP-01 a 9 h source passes with the 12 h default", () => {
  const limits = sourceLimits({});
  assert.equal(limits.maxDurationMs, 12 * HOUR);
  assert.equal(limits.maxBytes, 8192 * MB);
  assert.deepEqual(limits.warnings, []);
  assert.doesNotThrow(() => checkLimits({ sizeBytes: 1000 * MB, durationMs: 9 * HOUR }, { maxDurationMs: limits.maxDurationMs }));
  assert.doesNotThrow(() => checkLimits({ sizeBytes: 1000 * MB, durationMs: 12 * HOUR }, { maxDurationMs: limits.maxDurationMs }));
});

test("CP-02 a configured 10 h limit accepts a 9 h source", () => {
  const limits = sourceLimits({ HARNESS_VIDEO_MAX_SOURCE_S: String(10 * 3600) });
  assert.equal(limits.maxDurationMs, 10 * HOUR);
  assert.doesNotThrow(() => checkLimits({ sizeBytes: 1, durationMs: 9 * HOUR }, limits));
});

test("CP-03 a 13 h source over the 12 h limit is refused with a message that names the limit and the variable", () => {
  const previous = process.env.HARNESS_VIDEO_MAX_SOURCE_S;
  delete process.env.HARNESS_VIDEO_MAX_SOURCE_S;
  try {
    assert.throws(() => checkLimits({ sizeBytes: 1, durationMs: 13 * HOUR }), (e) => {
      assert.ok(refused("too_long")(e));
      assert.match(e.message, /13,0 h/);
      assert.match(e.message, /12,0 h/);
      assert.match(e.message, /HARNESS_VIDEO_MAX_SOURCE_S/);
      assert.match(e.message, /12 h/);
      return true;
    });
  } finally {
    if (previous !== undefined) process.env.HARNESS_VIDEO_MAX_SOURCE_S = previous;
  }
  assert.throws(() => checkLimits({ sizeBytes: 3 * MB, durationMs: 1000 }, { maxBytes: 2 * MB }), (e) => refused("too_large")(e) && /3 MB/.test(e.message) && /HARNESS_VIDEO_MAX_SOURCE_MB/.test(e.message));
  assert.throws(() => checkLimits({ sizeBytes: 1, durationMs: 13 * HOUR }, { maxDurationMs: Number.MAX_SAFE_INTEGER }), refused("too_long"));
});

test("CP-04 a value above the ceiling or invalid is refused, the default is used and a warning names the ceiling", () => {
  for (const value of [String(13 * 3600), "abc", "-5", "0", "Infinity"]) {
    const limits = sourceLimits({ HARNESS_VIDEO_MAX_SOURCE_S: value });
    assert.equal(limits.maxDurationMs, 12 * HOUR, value);
    assert.equal(limits.warnings.length, 1, value);
    assert.match(limits.warnings[0], /HARNESS_VIDEO_MAX_SOURCE_S/);
  }
  assert.match(sourceLimits({ HARNESS_VIDEO_MAX_SOURCE_S: String(13 * 3600) }).warnings[0], /12 h/);
  const size = sourceLimits({ HARNESS_VIDEO_MAX_SOURCE_MB: "70000" });
  assert.equal(size.maxBytes, 8192 * MB);
  assert.match(size.warnings[0], /HARNESS_VIDEO_MAX_SOURCE_MB.*65536/);
  assert.equal(sourceLimits({ HARNESS_VIDEO_MAX_SOURCE_S: String(12 * 3600) }).maxDurationMs, 12 * HOUR);
});

test("CP-05 a 7 h source still has its output limited by HARNESS_VIDEO_MAX_DURATION_S", () => {
  const limit = maxOutputMs({});
  const edit = { schema: "video-edit@1", fps: 30, size: { w: 1280, h: 720 }, source: "bruto/live.mp4" };
  const check = validateVideoEdit(edit, { sourceDurationMs: 7 * HOUR, maxDurationMs: limit });
  assert.equal(check.ok, false);
  assert.ok(check.errors.some((e) => e.code === "duration_too_long"));
  const cut = validateVideoEdit({ ...edit, cuts: { mode: "manual", keep: [{ from: 0, to: 20 * 60 * 1000 }] } }, { sourceDurationMs: 7 * HOUR, maxDurationMs: limit });
  assert.deepEqual(cut.errors, []);
});

test("CP-06 little free space refuses before the extraction and reports needed and free MB", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fonte-longa-"));
  try {
    fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    /** @type {string[][]} */ const calls = [];
    const run = async (/** @type {string} */ f, /** @type {string[]} */ args) => { calls.push([f, ...args]); return { code: 0, stdout: "", stderr: "", timedOut: false }; };
    const probe = async () => ({ probe: { durationMs: 7 * HOUR } });
    const statfs = () => ({ bavail: 100, bsize: MB });
    const engine = { name: "fake", remote: false, run: async () => undefined };
    await assert.rejects(
      () => transcribeVideo(dir, "bruto/live.mp4", { engine, ffmpeg: "f", run, probe, statfs, model: "base" }),
      (e) => {
        assert.equal(/** @type {any} */ (e).code, "disk_full");
        assert.match(/** @type {Error} */ (e).message, /preciso de \d+ MB e ha 100 MB/);
        return true;
      },
    );
    assert.equal(calls.length, 0);
    assert.equal(fs.existsSync(path.join(dir, "trabalho", "audio-16k.wav")), false);
    assert.equal(audioBytesFor(HOUR), Math.ceil((HOUR * 32 + 44) * 1.1));
    assert.doesNotThrow(() => assertFreeSpace(dir, 1e12, { statfs: () => { throw new Error("ENOSYS"); } }));
    assert.doesNotThrow(() => assertFreeSpace(dir, 10, { statfs: () => ({ bavail: 10, bsize: 10 }) }));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
