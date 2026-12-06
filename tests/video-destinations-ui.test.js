// EP-37.03: pure rules of the destinations and the crop in the editor (ui/web/src/features/video/destinations.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "destinations.ts")).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 0, endMs: 90000, target: "reels", title: "A", ...over });
const apply = (c, patch) => ({ ...c, ...patch });

test("CP-01: the frame is 9:16 over a 16:9 picture, centred until the person moves it", async () => {
  const { FRAME_SHARE, cropOf } = await load();
  assert.ok(Math.abs(FRAME_SHARE - 0.3164) < 0.0001);
  assert.equal(cropOf(clip()), 0.5);
});

test("CP-02: dragging the frame saves the crop on every vertical destination and never on the horizontal one", async () => {
  const { setCrop, toggleDestination, cropOf } = await load();
  let c = apply(clip(), toggleDestination(clip(), "youtube"));
  c = apply(c, setCrop(c, 0.35));
  assert.deepEqual(c.destinations, [{ target: "reels", cropX: 0.35 }, { target: "youtube" }]);
  assert.equal(cropOf(c), 0.35);
  assert.equal(setCrop(c, 7).destinations[0].cropX, 1, "limited to 0..1");
});

test("CP-03: several destinations, the first one stays the main target, the last one cannot be removed, up to four", async () => {
  const { toggleDestination, setMainDestination, destinationsOf } = await load();
  let c = clip();
  assert.equal(toggleDestination(c, "reels"), null, "the only destination stays");
  c = apply(c, toggleDestination(c, "tiktok"));
  c = apply(c, toggleDestination(c, "youtube"));
  assert.deepEqual(destinationsOf(c).map((d) => d.target), ["reels", "tiktok", "youtube"]);
  c = apply(c, toggleDestination(c, "reels"));
  assert.equal(c.target, "tiktok", "removing the main one promotes the next");
  c = apply(c, toggleDestination(c, "shorts"));
  c = apply(c, toggleDestination(c, "reels"));
  assert.equal(destinationsOf(c).length, 4, "all four destinations fit, and four is the contract limit");
  const back = setMainDestination(clip(), "shorts");
  assert.deepEqual([back.target, back.destinations], ["shorts", undefined], "the select swaps a single destination");
});

test("CP-04: a destination with a length outside its range is warned and nothing blocks", async () => {
  const { durationNotes, toggleDestination } = await load();
  const c = apply(clip({ target: "tiktok" }), {});
  assert.deepEqual(durationNotes(c), ["TikTok: 90 s, passa de 60 s."]);
  const both = apply(c, toggleDestination(c, "youtube"));
  assert.equal(durationNotes(both).length, 2, "YouTube asks for at least 300 s");
  assert.deepEqual(durationNotes(clip({ endMs: 60000 })), []);
});

test("CP-05: a clip saved before this story (no list) reads as one destination", async () => {
  const { destinationsOf } = await load();
  assert.deepEqual(destinationsOf(clip()), [{ target: "reels" }]);
});
