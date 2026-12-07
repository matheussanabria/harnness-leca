// @ts-check
// EP-37.05: frame position keys over time (no ffmpeg, no engine).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const { validateClips, saveClips, readClips } = require("../ui/server/services/video-clips.service");
const batch = require("../ui/server/services/video-batch.service");
const { positionAt, positionExpression } = require("../ui/server/services/video-crop-keys.service");
const { buildFilter } = require("../ui/server/services/video-compose-plan.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");

const LIMITS = { durationMs: 900000 };
const base = { id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 61000, target: "tiktok", title: "Moto" };
const doc = (/** @type {any} */ item, rev = 0) => ({ schema: "video-clips@1", source: "bruto/live.mp4", rev, items: [item] });
const keys = [{ atMs: 5000, x: 0.38 }, { atMs: 30000, x: 0.5 }];
const spec = (/** @type {any} */ over = {}) => ({ segments: [{ from: 0, to: 300 }], sourceFrames: 300, fps: 30, size: { w: 1080, h: 1920 }, fit: "cover", hasAudio: false, captions: false, music: null, loudnorm: false, ...over });
/** The ffmpeg expression run as JavaScript, with the ffmpeg `clip` function. */
const run = (/** @type {string} */ expr, /** @type {number} */ t) => new Function("t", "clip", `return ${expr};`)(t, (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.min(hi, Math.max(lo, v)));

test("CP-01: valid keys are saved and read back in the same order", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness pontos "));
  try {
    const destinations = [{ target: "tiktok", cropX: 0.2, cropKeys: keys }];
    const saved = saveClips(dir, doc({ ...base, destinations }), LIMITS);
    assert.deepEqual(saved.items[0].destinations, destinations);
    assert.deepEqual(readClips(dir).items[0].destinations, destinations);
  } finally { removeDir(dir); }
});

test("CP-02: keys out of order, repeated, outside the clip, with x outside 0 to 1, over 8, or on a horizontal destination are refused", () => {
  const refused = (/** @type {any} */ target, /** @type {any} */ cropKeys, /** @type {RegExp} */ re) =>
    assert.throws(() => validateClips(doc({ ...base, target, destinations: [{ target, cropKeys }] }), LIMITS), re);
  refused("tiktok", [{ atMs: 9000, x: 0.1 }, { atMs: 5000, x: 0.2 }], /ordem de tempo/);
  refused("tiktok", [{ atMs: 5000, x: 0.1 }, { atMs: 5000, x: 0.2 }], /ordem de tempo/);
  refused("tiktok", [{ atMs: 60000, x: 0.1 }], /duracao do corte/);
  refused("tiktok", [{ atMs: -1, x: 0.1 }], /duracao do corte/);
  refused("tiktok", [{ atMs: 1000, x: 1.2 }], /de 0 a 1/);
  refused("tiktok", [{ atMs: 1000, x: "0.5" }], /de 0 a 1/);
  refused("tiktok", Array.from({ length: 9 }, (_, i) => ({ atMs: i * 1000, x: 0.5 })), /1 a 8/);
  refused("tiktok", [], /1 a 8/);
  refused("tiktok", [{ atMs: 1000, x: 0.5, zoom: 2 }], /so tem atMs e x/);
  refused("youtube", [{ atMs: 1000, x: 0.5 }], /destino vertical/);
});

test("CP-03: without keys the video filter is the same as before", () => {
  assert.match(buildFilter(spec({ cropX: 0.35 })).script, /crop=1080:1920:\(iw-ow\)\*0\.35:\(ih-oh\)\/2,setsar=1/);
  assert.match(buildFilter(spec()).script, /crop=1080:1920,setsar=1/);
  assert.match(buildFilter(spec({ cropKeys: [] })).script, /crop=1080:1920,setsar=1/);
});

test("CP-04: the position changes at the key, in 400 ms, with no jump; the expression and the function agree", () => {
  const ks = [{ atMs: 5000, x: 1 }, { atMs: 30000, x: 0.5 }];
  const expr = positionExpression(0, ks);
  const expected = [[0, 0], [5, 0], [5.2, 0.5], [5.4, 1], [20, 1], [30.4, 0.5]];
  for (const [t, want] of expected) {
    assert.ok(Math.abs(run(expr, t) - want) < 1e-9, `expression at ${t} s`);
    assert.ok(Math.abs(positionAt(0, ks, t * 1000) - want) < 1e-9, `function at ${t} s`);
  }
  assert.equal(positionAt(undefined, ks, 0), 0.5, "no cropX: centred before the first key");
  assert.match(buildFilter(spec({ cropKeys: ks, cropX: 0 })).script, /crop=1080:1920:'\(iw-ow\)\*\(0\+1\*clip\(\(t-5\)\/0\.4,0,1\)\+-0\.5\*clip\(\(t-30\)\/0\.4,0,1\)\)':\(ih-oh\)\/2/);
});

test("CP-05: the batch carries the keys of each destination to its own render request", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness pontos lote "));
  try {
    fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    const destinations = [{ target: "reels", cropKeys: [{ atMs: 2000, x: 1 }] }, { target: "tiktok", cropX: 0.3, cropKeys: keys }];
    saveClips(dir, doc({ ...base, target: "reels", destinations }), LIMITS);
    const plan = batch.planBatch(dir, 1);
    assert.deepEqual(plan.clips.map((c) => [c.target, c.cropKeys]), [["reels", [{ atMs: 2000, x: 1 }]], ["tiktok", keys]]);
    assert.deepEqual(batch.clipRequest(plan.clips[1], plan.source).cropKeys, keys);
    assert.equal(batch.clipRequest(plan.clips[1], plan.source).cropX, 0.3);
  } finally { removeDir(dir); }
});

test("CP-06: parts get the keys that fall in them, counted from their start, and start where the frame was", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness pontos partes "));
  try {
    fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    const clipKeys = [{ atMs: 70000, x: 1 }];
    saveClips(dir, doc({ ...base, startMs: 1000, endMs: 171000, destinations: [{ target: "tiktok", cropX: 0.2, cropKeys: clipKeys }] }), LIMITS);
    const parts = batch.planBatch(dir, 1).clips;
    assert.equal(parts.length, 3);
    assert.equal(parts[0].cropKeys, undefined);
    assert.equal(parts[0].cropX, 0.2);
    const second = parts[1].startMs - 1000, third = parts[2].startMs - 1000;
    assert.deepEqual(parts[1].cropKeys, second <= 70000 ? [{ atMs: 70000 - second, x: 1 }] : undefined);
    assert.equal(parts[1].cropX, second <= 70000 ? 0.2 : 1);
    assert.equal(parts[2].cropX, third <= 70000 ? 0.2 : 1);
    assert.ok(parts.every((p) => (p.cropKeys ?? []).every((k) => k.atMs >= 0 && k.atMs < p.endMs - p.startMs)));
  } finally { removeDir(dir); }
});

test("CP-07: the video-edit contract accepts valid cropKeys and refuses invalid ones with invalid_crop_keys", () => {
  const edit = (/** @type {any} */ cropKeys) => ({ schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/live.mp4", cropKeys });
  const ctx = { sourceDurationMs: 600000 };
  assert.equal(validateVideoEdit(edit(keys), ctx).ok, true);
  const bad = validateVideoEdit(edit([{ atMs: 9, x: 2 }]), ctx);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((/** @type {any} */ e) => e.code === "invalid_crop_keys"));
});
