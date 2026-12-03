// @ts-check
// EP-30.04: the scene compiler (pure part): validators, determinism, track budget, errors with paths.
const test = require("node:test");
const assert = require("node:assert/strict");
const { compileScenes } = require("../ui/server/services/video-scenes-compile.service");
const { validateMotion, extractPids } = require("../ui/server/services/motion-schema.service");
const { sampleScenes } = require("./helpers/video-scenes-sample");

test("CP-15: six valid scenes compile to a screen and a timeline that pass the motion validator", () => {
  const out = compileScenes(sampleScenes());
  assert.deepEqual(out.errors, []);
  assert.equal(out.ok, true);
  const motion = /** @type {any} */ (out.motion);
  assert.equal(motion.duration, 26000, "duration is the sum of the scenes");
  assert.deepEqual(motion.size, { w: 1080, h: 1920 });
  assert.equal(motion.fps, 30);
  const check = validateMotion(motion, { pids: [...extractPids(/** @type {string} */ (out.html))] });
  assert.deepEqual(check, { ok: true, errors: [], warnings: [] }, "no orphan track");
  assert.equal(/** @type {any} */ (out.stats).scenes, 6);
  assert.equal(/** @type {any} */ (out.stats).tracks, motion.tracks.length);
  assert.ok(/** @type {string} */ (out.html).startsWith('<link rel="stylesheet" href="https://fonts.googleapis.com/'));
});

test("CP-16: compiling the same document twice gives identical output", () => {
  const a = compileScenes(sampleScenes());
  const b = compileScenes(structuredClone(sampleScenes()));
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test("CP-17: a video that needs more than 200 tracks fails naming the first scene to pass the limit", () => {
  const words = Array.from({ length: 20 }, (_, i) => `p${i}`).join(" ");
  const scenes = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, dur: 6000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: words } }] }));
  const out = compileScenes(sampleScenes({ scenes }));
  assert.equal(out.ok, false);
  assert.deepEqual(out.errors.map((e) => e.code), ["track_budget"]);
  assert.equal(out.errors[0].path, "scenes[9]");
  assert.ok(/needs 2\d\d tracks, the limit is 200/.test(out.errors[0].message), out.errors[0].message);
});

test("each scene is visible only inside its own interval, with step-end hard cuts", () => {
  const out = compileScenes(sampleScenes());
  const tracks = /** @type {any[]} */ (/** @type {any} */ (out.motion).tracks);
  const sc = (/** @type {number} */ i) => tracks.find((t) => t.target === `sc${i}`);
  assert.equal(sc(0).keys.length, 2, "the first scene has only the trailing hide");
  assert.deepEqual(sc(1).keys, [
    { t: 2999, props: { opacity: 0 } }, { t: 3000, props: { opacity: 1 }, ease: "step-end" },
    { t: 7999, props: { opacity: 1 } }, { t: 8000, props: { opacity: 0 }, ease: "step-end" },
  ]);
  assert.equal(sc(5).keys.length, 2, "the last scene has only the leading show");
});

test("a block with bad props is reported with the scene, block and prop path", () => {
  const d = sampleScenes();
  /** @type {any} */ (d).scenes[1].blocks[0] = { type: "step-number", props: { number: "12345" } };
  const out = compileScenes(d);
  assert.deepEqual(out.errors.map((e) => [e.path, e.code]), [["scenes[1].blocks[0].props.number", "prop_too_long"]]);
});

test("a wrong document, an unknown style and an unknown token are rejected before compiling", () => {
  assert.equal(compileScenes(sampleScenes({ style: "nope" })).errors[0].code, "profile_unknown");
  const d = sampleScenes();
  /** @type {any} */ (d).scenes[0].background = "bg-z";
  assert.equal(compileScenes(d).errors[0].code, "background_unknown");
  assert.equal(compileScenes({ schema: "x" }).ok, false);
  assert.equal(compileScenes(null).ok, false);
});

test("a scene too short for its block compiles with a warning, not an error", () => {
  const d = sampleScenes();
  /** @type {any} */ (d).scenes[4].dur = 1500;
  const out = compileScenes(d);
  assert.equal(out.ok, true);
  assert.ok(out.warnings.some((w) => w.code === "block_does_not_fit" && w.path === "scenes[4].blocks[1]"), JSON.stringify(out.warnings));
});

test("the frame follows the format: 1:1 is 1080 by 1080 and 16:9 is 1920 by 1080", () => {
  assert.deepEqual(/** @type {any} */ (compileScenes(sampleScenes({ format: "1:1" })).motion).size, { w: 1080, h: 1080 });
  assert.deepEqual(/** @type {any} */ (compileScenes(sampleScenes({ format: "16:9" })).motion).size, { w: 1920, h: 1080 });
});

test("the timeline stays under the 64 KB motion store limit with room to spare for the sample", () => {
  assert.ok(/** @type {any} */ (compileScenes(sampleScenes()).stats).bytes < 32 * 1024);
});
