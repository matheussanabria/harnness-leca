// EP-37.06: the editor's rules for layout and facecam (ui/web/src/features/video/layout.ts), and that what they write the server accepts.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { validateClips } = require("../ui/server/services/video-clips.service");

const web = (f) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", f)).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 61000, target: "tiktok", title: "A", ...over });
const apply = (c, patch) => ({ ...c, ...patch });
const saves = (c) => validateClips({ schema: "video-clips@1", source: "bruto/live.mp4", rev: 0, items: [c] }, { durationMs: 900000 });

test("Jogo inteiro drops the crop and its keys, Quadro gives the default back", async () => {
  const { setLayout, layoutOf } = await web("layout.ts");
  const { setCrop } = await web("destinations.ts");
  const { addKey } = await web("crop-keys.ts");
  let c = clip();
  c = apply(c, setCrop(c, 0.3));
  c = apply(c, addKey(c, 5000, 1));
  c = apply(c, setLayout(c, "fit"));
  assert.equal(layoutOf(c), "fit");
  assert.deepEqual(c.destinations, [{ target: "tiktok", layout: "fit" }]);
  saves(c);
  c = apply(c, setLayout(c, "frame"));
  assert.equal(layoutOf(c), "frame");
  assert.equal(c.destinations, undefined);
});

test("the facecam starts in the middle of the screen, on the right, and everything the editor writes is accepted by the server", async () => {
  const { setFacecamOn, setLayout, patchFacecam, facecamOf, DEFAULT_FACECAM } = await web("layout.ts");
  let c = clip();
  assert.equal(patchFacecam(c, { size: 0.3 }), null, "off: nothing to change");
  c = apply(c, setFacecamOn(c, true));
  assert.deepEqual(facecamOf(c), DEFAULT_FACECAM);
  assert.equal(DEFAULT_FACECAM.corner, "tr");
  assert.ok(DEFAULT_FACECAM.x > 0.5 && DEFAULT_FACECAM.y > 0.2 && DEFAULT_FACECAM.y < 0.5);
  saves(c);
  c = apply(c, setLayout(c, "fit"));
  assert.ok(facecamOf(c), "the facecam stays with Jogo inteiro");
  saves(c);
  c = apply(c, setFacecamOn(c, false));
  assert.equal(facecamOf(c), null);
  assert.deepEqual(c.destinations, [{ target: "tiktok", layout: "fit" }]);
});

test("changes are kept inside the limits: size 15 to 40%, border 0 to 8, rectangle inside the picture", async () => {
  const { setFacecamOn, patchFacecam, facecamOf } = await web("layout.ts");
  let c = clip();
  c = apply(c, setFacecamOn(c, true));
  const set = (change) => { c = apply(c, patchFacecam(c, change)); return facecamOf(c); };
  assert.equal(set({ size: 0.9 }).size, 0.4);
  assert.equal(set({ size: 0.01 }).size, 0.15);
  assert.equal(set({ borderWidth: 30 }).borderWidth, 8);
  assert.equal(set({ borderWidth: -2 }).borderWidth, 0);
  const moved = set({ x: 0.95, y: 0.99 });
  assert.ok(moved.x + moved.w <= 1.0001 && moved.y + moved.h <= 1.0001);
  const tiny = set({ w: 0, h: 0 });
  assert.ok(tiny.w >= 0.05 && tiny.h >= 0.05);
  saves(c);
});

test("a horizontal destination never carries layout or facecam", async () => {
  const { setFacecamOn, setLayout, hasVertical } = await web("layout.ts");
  const { toggleDestination } = await web("destinations.ts");
  let c = clip();
  c = apply(c, setFacecamOn(c, true));
  c = apply(c, setLayout(c, "fit"));
  c = apply(c, toggleDestination(c, "youtube"));
  const youtube = c.destinations.find((d) => d.target === "youtube");
  assert.deepEqual(youtube, { target: "youtube" });
  assert.equal(youtube.layout, undefined);
  assert.equal(youtube.facecam, undefined);
  assert.equal(hasVertical(clip({ target: "youtube" })), false);
  saves(c);
});
