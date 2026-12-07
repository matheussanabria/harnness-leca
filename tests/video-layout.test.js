// @ts-check
// EP-37.06: vertical layout (frame or fit) and the small facecam window (no ffmpeg, no engine).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const { validateClips, saveClips, readClips } = require("../ui/server/services/video-clips.service");
const batch = require("../ui/server/services/video-batch.service");
const { buildFilter } = require("../ui/server/services/video-compose-plan.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");
const { facecamFilter } = require("../ui/server/services/video-facecam.service");

const LIMITS = { durationMs: 900000 };
const base = { id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 61000, target: "tiktok", title: "Moto" };
const doc = (/** @type {any} */ item) => ({ schema: "video-clips@1", source: "bruto/live.mp4", rev: 0, items: [item] });
const cam = { x: 0.76, y: 0.34, w: 0.2, h: 0.36, corner: "tr", size: 0.28, shape: "circle", borderWidth: 4, borderColor: "#ffcc00" };
const spec = (/** @type {any} */ over = {}) => ({ segments: [{ from: 0, to: 300 }], sourceFrames: 300, fps: 30, size: { w: 1080, h: 1920 }, fit: "cover", hasAudio: false, captions: false, music: null, loudnorm: false, ...over });
const refuse = (/** @type {any} */ target, /** @type {any} */ dest, /** @type {RegExp} */ re) =>
  assert.throws(() => validateClips(doc({ ...base, target, destinations: [{ target, ...dest }] }), LIMITS), re);

test("CP-01: layout and facecam are saved and read back", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness layout "));
  try {
    const destinations = [{ target: "tiktok", layout: "fit", facecam: cam }];
    assert.deepEqual(saveClips(dir, doc({ ...base, destinations }), LIMITS).items[0].destinations, destinations);
    assert.deepEqual(readClips(dir).items[0].destinations, destinations);
  } finally { removeDir(dir); }
});

test("CP-02: invalid layouts and facecams are refused with the reason", () => {
  refuse("tiktok", { layout: "wide" }, /frame ou fit/);
  refuse("tiktok", { facecam: { ...cam, x: 0.9 } }, /dentro da imagem/);
  refuse("tiktok", { facecam: { ...cam, w: 0.01 } }, /pelo menos/);
  refuse("tiktok", { facecam: { ...cam, corner: "mid" } }, /tr, tl, br ou bl/);
  for (const size of [0.1, 0.5, 0.6]) refuse("tiktok", { facecam: { ...cam, size } }, /de 0.15 a 0.4/);
  refuse("tiktok", { facecam: { ...cam, shape: "star" } }, /rect, rounded ou circle/);
  refuse("tiktok", { facecam: { ...cam, borderWidth: 9 } }, /de 0 a 8/);
  refuse("tiktok", { facecam: { ...cam, borderColor: "yellow" } }, /#rrggbb/);
  refuse("tiktok", { facecam: { ...cam, glow: 1 } }, /desconhecido/);
  refuse("youtube", { layout: "fit" }, /destino vertical/);
  refuse("youtube", { facecam: cam }, /destino vertical/);
  refuse("tiktok", { layout: "fit", cropX: 0.3 }, /layout frame/);
  refuse("tiktok", { layout: "fit", cropKeys: [{ atMs: 1000, x: 1 }] }, /layout frame/);
  assert.doesNotThrow(() => validateClips(doc({ ...base, destinations: [{ target: "tiktok", layout: "frame", cropX: 0.3, facecam: cam }] }), LIMITS));
});

test("CP-03: without layout and facecam, or with frame, the video filter is the same as before", () => {
  const plain = buildFilter(spec()).script;
  assert.match(plain, /crop=1080:1920,setsar=1,format=yuv420p\[v\]/);
  assert.ok(!plain.includes("split") && !plain.includes("overlay"));
  assert.equal(buildFilter(spec({ facecam: undefined })).script, plain);
});

test("CP-04: layout fit asks for contain and the picture sits in the width over a blurred copy", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness layout fit "));
  try {
    fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    saveClips(dir, doc({ ...base, destinations: [{ target: "tiktok", layout: "fit" }] }), LIMITS);
    const plan = batch.planBatch(dir, 1);
    assert.equal(batch.clipRequest(plan.clips[0], plan.source).fit, "contain");
    assert.equal(batch.clipRequest({ ...plan.clips[0], layout: "frame" }, plan.source).fit, undefined);
  } finally { removeDir(dir); }
  assert.match(buildFilter(spec({ fit: "contain" })).script, /gblur=[\s\S]*\[fgsrc\]scale=1080:1920:force_original_aspect_ratio=decrease\[fg\];\n\[bg\]\[fg\]overlay=/);
});

test("CP-05: the facecam becomes a small window in the corner, 24 px from the edges, in both layouts", () => {
  for (const fit of ["cover", "contain"]) {
    const script = buildFilter(spec({ fit, facecam: cam })).script;
    assert.match(script, /split=2\[main0\]\[cam0\]/);
    assert.match(script, /crop='iw\*0\.2':'ih\*0\.36':'iw\*0\.76':'ih\*0\.34'/);
    assert.match(script, /scale=302:302/, "28% of 1080, even");
    assert.match(script, /overlay=W-w-24:24:format=auto,setsar=1,format=yuv420p\[v\]/);
    assert.match(script, /\[main0\](scale=|split=2)/);
  }
  const at = (/** @type {string} */ corner) => facecamFilter({ ...cam, corner }, { w: 1080, h: 1920 }).position;
  assert.deepEqual(["tr", "tl", "br", "bl"].map(at), ["W-w-24:24", "24:24", "W-w-24:H-h-24", "24:H-h-24"]);
  assert.match(facecamFilter({ ...cam, size: 0.4 }, { w: 1080, h: 1920 }).window, /scale=432:432/, "never over 40%");
});

test("CP-06: the batch carries layout and facecam of each destination, also in the parts of a split clip", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness layout lote "));
  try {
    fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    const destinations = [{ target: "reels", layout: "fit", facecam: cam }, { target: "tiktok", layout: "frame" }];
    saveClips(dir, doc({ ...base, target: "reels", endMs: 171000, destinations }), LIMITS);
    const clips = batch.planBatch(dir, 1).clips;
    assert.deepEqual(clips.filter((c) => c.target === "reels").map((c) => [c.layout, c.facecam]), [["fit", cam]]);
    const tiktok = clips.filter((c) => c.target === "tiktok");
    assert.equal(tiktok.length, 3);
    assert.ok(tiktok.every((c) => c.layout === "frame" && c.facecam === undefined));
    const reels = batch.planBatch(dir, 1);
    assert.deepEqual(batch.clipRequest(reels.clips[0], reels.source).facecam, cam);
  } finally { removeDir(dir); }
});

test("CP-07: the video-edit contract accepts a valid facecam and refuses an invalid one with invalid_facecam", () => {
  const edit = (/** @type {any} */ facecam) => ({ schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/live.mp4", facecam });
  const ctx = { sourceDurationMs: 600000 };
  assert.equal(validateVideoEdit(edit(cam), ctx).ok, true);
  const bad = validateVideoEdit(edit({ ...cam, size: 0.6 }), ctx);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((/** @type {any} */ e) => e.code === "invalid_facecam"));
});

test("CP-09: the window takes the shape, the border width and the colour asked for", () => {
  const f = (/** @type {any} */ over) => facecamFilter({ ...cam, ...over }, { w: 1080, h: 1920 }).window;
  assert.match(f({ shape: "circle" }), /crop='min\(iw,ih\)':'min\(iw,ih\)',scale=302:302/);
  assert.match(f({ shape: "circle" }), /min\(W,H\)\/2/);
  assert.match(f({ shape: "rounded" }), /scale=302:-2/);
  assert.match(f({ shape: "rounded" }), /\(0\.12\*W\)/);
  assert.match(f({ shape: "rect" }), /\(W\/2-0\)/, "radius 0");
  assert.match(f({ borderColor: "#ffcc00", borderWidth: 4 }), /r='if\(gt\(.*,-4\),255,r\(X,Y\)\)':g='if\(gt\(.*,-4\),204,g\(X,Y\)\)':b='if\(gt\(.*,-4\),0,b\(X,Y\)\)'/);
  const none = f({ borderWidth: 0 });
  assert.match(none, /geq=r='r\(X,Y\)':g='g\(X,Y\)':b='b\(X,Y\)':a=/, "no border paints nothing");
});
