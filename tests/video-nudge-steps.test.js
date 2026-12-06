// @ts-check
// EP-37.01: steps of 5 s and 10 s in the fine adjustment of a clip edge.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (/** @type {string} */ file) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", file)).href);
const clip = (/** @type {number} */ startMs, /** @type {number} */ endMs) => ({ id: "c1", origin: "manual", state: "accepted", startMs, endMs, target: "reels", title: "t" });

test("CP-01: every edge offers -10, -5, -1, +1, +5 and +10 seconds and the end moves by 5 s", async () => {
  const { NUDGE_SECONDS, stepText } = await load("nudge-steps.ts");
  assert.deepEqual([...NUDGE_SECONDS], [-10, -5, -1, 1, 5, 10]);
  assert.deepEqual(NUDGE_SECONDS.map(stepText), ["−10 s", "−5 s", "−1 s", "+1 s", "+5 s", "+10 s"]);
  const { nudge } = await load("clips-model.ts");
  assert.equal(nudge(clip(10000, 40000), "end", 5000, 600000).endMs, 45000);
  assert.equal(nudge(clip(10000, 40000), "start", -10000, 600000).startMs, 0);
});

test("CP-02: a big step stops at the limits: the start never passes the end, nothing leaves the video", async () => {
  const { nudge } = await load("clips-model.ts");
  const near = clip(10000, 13000);
  assert.equal(nudge(near, "start", 10000, 600000).startMs, 12000, "keeps one second of clip");
  assert.equal(nudge(clip(10000, 595000), "end", 10000, 600000).endMs, 600000, "stops at the end of the video");
  assert.equal(nudge(clip(4000, 30000), "start", -10000, 600000).startMs, 0, "stops at zero");
});

test("CP-03: each button name says the edge, the amount and the direction", async () => {
  const { stepName, NUDGE_SECONDS } = await load("nudge-steps.ts");
  assert.equal(stepName("start", -5), "Início 5 segundos antes");
  assert.equal(stepName("end", 10), "Fim 10 segundos depois");
  assert.equal(stepName("end", 1), "Fim 1 segundo depois");
  const names = ["start", "end"].flatMap((e) => NUDGE_SECONDS.map((s) => stepName(/** @type {any} */ (e), s)));
  assert.equal(new Set(names).size, names.length, "no two buttons share a name");
});
