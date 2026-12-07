// @ts-check
// EP-37.07: visible width of the vertical (server side: save, batch, edit contract, ffmpeg filter).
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

const LIMITS = { durationMs: 900000 };
const base = { id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 61000, target: "tiktok", title: "Moto" };
const doc = (/** @type {any} */ item) => ({ schema: "video-clips@1", source: "bruto/live.mp4", rev: 0, items: [item] });
const spec = (/** @type {any} */ over = {}) => ({ segments: [{ from: 0, to: 300 }], sourceFrames: 300, fps: 30, size: { w: 1080, h: 1920 }, fit: "cover", hasAudio: false, captions: false, music: null, loudnorm: false, ...over });
const refuse = (/** @type {any} */ target, /** @type {any} */ dest, /** @type {RegExp} */ re) =>
  assert.throws(() => validateClips(doc({ ...base, target, destinations: [{ target, ...dest }] }), LIMITS), re);

test("CP-01: a view crops that share of the width, scales it to the width and centres it with bars", () => {
  const { script } = buildFilter(spec({ view: 0.6 }));
  assert.match(script, /crop='trunc\(iw\*0\.6\/2\)\*2':ih,split=2\[bgsrc\]\[fgsrc\]/);
  assert.match(script, /\[bgsrc\][^;]*gblur[^;]*\[bg\];\n\[fgsrc\]scale=1080:1920:force_original_aspect_ratio=decrease\[fg\];\n\[bg\]\[fg\]overlay=\(W-w\)\/2:\(H-h\)\/2/);
  assert.doesNotMatch(script, /color=black/);
  assert.doesNotMatch(script, /crop=1080:1920/);
});

test("CP-02: view 1 is the whole picture (as fit) and no view is the plain frame", () => {
  const fit = buildFilter(spec({ fit: "contain" })).script;
  assert.equal(buildFilter(spec({ fit: "contain", view: 1 })).script, fit);
  assert.match(buildFilter(spec({ view: 0.32 })).script, /crop='trunc\(iw\*0\.32\/2\)\*2':ih/);
});

test("CP-03: without a view the filter is the one it always was", () => {
  assert.match(buildFilter(spec()).script, /scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,/);
});

test("CP-04: the position moves over the slack, and view 1 refuses a crop", () => {
  const moved = buildFilter(spec({ view: 0.6, cropX: 0.5, cropKeys: [{ atMs: 2000, x: 1 }] })).script;
  assert.match(moved, /crop='trunc\(iw\*0\.6\/2\)\*2':ih:'\(iw-ow\)\*\(/);
  assert.match(buildFilter(spec({ view: 0.6, cropX: 0.25 })).script, /:\(iw-ow\)\*0\.25:/);
  refuse("tiktok", { view: 1, cropX: 0.3 }, /view 1/);
  refuse("tiktok", { view: 1, cropKeys: [{ atMs: 1000, x: 0.2 }] }, /view 1/);
  assert.doesNotThrow(() => validateClips(doc({ ...base, destinations: [{ target: "tiktok", view: 0.6, cropX: 0.3 }] }), LIMITS));
});

test("CP-05: a bad view is refused, a good one is saved and read back", () => {
  for (const view of [0.2, 1.2, "0.6", Number.NaN]) refuse("tiktok", { view }, /view/);
  refuse("tiktok", { view: 0.6, layout: "fit" }, /layout ou view/);
  refuse("youtube", { view: 0.6 }, /vertical/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness view "));
  try {
    const destinations = [{ target: "tiktok", view: 0.6, cropX: 0.4 }];
    assert.deepEqual(saveClips(dir, doc({ ...base, destinations }), LIMITS).items[0].destinations, destinations);
    assert.deepEqual(readClips(dir).items[0].destinations, destinations);
  } finally { removeDir(dir); }
});

test("CP-06: the batch carries the view of each destination, also into the parts, and the edit contract checks it", () => {
  const clip = validateClips(doc({ ...base, endMs: 181000, destinations: [{ target: "tiktok", view: 0.6 }, { target: "reels" }] }), LIMITS).items[0];
  const units = batch.unitsOf(clip);
  assert.deepEqual(units.map((u) => [u.id, u.view]), [["c1", 0.6], ["c1-reels", undefined]]);
  assert.deepEqual(batch.clipRequest(units[0], "bruto/live.mp4").view, 0.6);
  assert.equal(Object.hasOwn(batch.clipRequest(units[1], "bruto/live.mp4"), "view"), false);
  assert.equal(batch.clipRequest({ ...units[0], view: 1 }, "bruto/live.mp4").fit, "contain");
  assert.equal(Object.hasOwn(batch.clipRequest({ ...units[0], view: 1 }, "bruto/live.mp4"), "view"), false);
  const { splitUnit } = require("../ui/server/services/video-platform-split.service");
  const parts = splitUnit(units[0], []).units;
  assert.ok(parts.length > 1 && parts.every((p) => p.view === 0.6));
  const edit = { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/live.mp4", fit: "cover", view: 0.6 };
  assert.equal(validateVideoEdit(edit, { maxDurationMs: 60000 }).ok, true);
  const bad = validateVideoEdit({ ...edit, view: 1.4 }, { maxDurationMs: 60000 });
  assert.equal(bad.ok, false);
  assert.equal(bad.ok ? "" : bad.errors[0].code, "invalid_view");
});
