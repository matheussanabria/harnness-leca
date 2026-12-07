// EP-35.07: the card shows how many videos each destination makes; the count must be the one the server plans.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { splitSpans } = require("../ui/server/services/video-platform-split.service");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "platform-split.ts")).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 0, endMs: 170000, target: "reels", title: "A", ...over });

test("the card count matches the parts the server plans, for every vertical destination", async () => {
  const { outputsOf } = await load();
  for (const seconds of [30, 60, 61, 125, 170, 181, 400, 1200]) {
    const c = clip({ endMs: seconds * 1000, destinations: [{ target: "reels" }, { target: "tiktok" }, { target: "shorts" }, { target: "youtube" }] });
    for (const o of outputsOf(c)) {
      const server = splitSpans({ startMs: 0, endMs: seconds * 1000 }, o.target, []);
      assert.equal(o.parts, server.spans.length, `${o.target} ${seconds} s`);
      assert.equal(o.leftOut, server.leftOut, `${o.target} ${seconds} s left out`);
    }
  }
});

test("the outputs show only with more than one destination or a split", async () => {
  const { outputsOf, showsOutputs } = await load();
  assert.equal(showsOutputs(outputsOf(clip({ endMs: 90000 }))), false);
  assert.equal(showsOutputs(outputsOf(clip({ target: "tiktok", endMs: 170000 }))), true);
  assert.equal(showsOutputs(outputsOf(clip({ endMs: 90000, destinations: [{ target: "reels" }, { target: "tiktok" }] }))), true);
});
