// @ts-check
// EP-30.17 CP-03 ("movement in 85% or more of the time, frozen at most 15%"), measured on the timeline of the benchmark: the share of
// time in which at least one foreground track (a block of a scene) is changing. Tracks of the background (blobs, grid, camera drift),
// the scene visibility and the flash do not count, because a drifting background can hide a frozen foreground. The frame
// difference of the exported MP4 is a second view of the same thing (docs/features/video-do-zero/motion-2/f3a/README.md).
const test = require("node:test");
const assert = require("node:assert/strict");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { validateLinesV2, hashLinesV2 } = require("../ui/server/services/video-script-v2.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");

const BACKGROUND = [/^sc\d+$/, /^sc\d+-flash$/, /^sc\d+-blob\d*$/, /^sc\d+-grid$/, /^sc\d+-cam$/];

/** @param {any} motion @returns {number} share (0 to 1) of the duration with a foreground track changing between two keys (a step-end jump is not motion) */
function foregroundShare(motion) {
  const moving = new Uint8Array(motion.duration);
  for (const track of motion.tracks) {
    if (BACKGROUND.some((re) => re.test(track.target))) continue;
    for (let i = 1; i < track.keys.length; i += 1) {
      const [a, b] = [track.keys[i - 1], track.keys[i]];
      if (b.ease === "step-end" || JSON.stringify(a.props) === JSON.stringify(b.props)) continue;
      for (let ms = Math.max(0, a.t); ms < Math.min(motion.duration, b.t); ms += 1) moving[ms] = 1;
    }
  }
  return moving.reduce((n, v) => n + v, 0) / motion.duration;
}

test("CP-03: a foreground track changes in at least 85% of the 20 s of the benchmark, so it is frozen at most 15%", () => {
  const lines = validateLinesV2(BENCHMARK_LINES);
  const script = { schema: "video-script@2", title: "Benchmark", state: "approved", hash: hashLinesV2(lines), lines };
  const out = /** @type {any} */ (compileScenesV2(benchmarkScenes(script.hash), { script }));
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  const share = foregroundShare(out.motion);
  assert.ok(share >= 0.85, `foreground in motion ${(share * 100).toFixed(1)}% of the time`);
});

test("the measure tells a frozen video from a moving one, and ignores a background that keeps drifting", () => {
  const key = (/** @type {number} */ t, /** @type {number} */ x) => ({ t, props: { transform: `translateX(${x}px)` } });
  const half = { duration: 1000, tracks: [{ target: "s0b0", keys: [key(0, 0), key(500, 40), key(1000, 40)] }] };
  assert.equal(foregroundShare(half), 0.5);
  const drift = { duration: 1000, tracks: [...half.tracks, { target: "sc0-cam", keys: [key(0, 0), key(1000, 5)] }, { target: "sc0-blob1", keys: [key(0, 0), key(1000, 9)] }] };
  assert.equal(foregroundShare(drift), 0.5, "a drifting background does not count as motion");
});
