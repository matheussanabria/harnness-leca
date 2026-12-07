// EP-37.07 CP-07: the editor's rules for the visible width (ui/web/src/features/video/layout.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "layout.ts")).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 0, endMs: 60000, target: "tiktok", title: "A", ...over });
const apply = (c, patch) => ({ ...c, ...patch });
const dest = (c) => c.destinations?.[0] ?? { target: c.target };

test("a typed width is stored, the minimum is the plain frame and 100 drops the crop", async () => {
  const { setView, viewOf, setLayout } = await load();
  let c = apply(clip({ destinations: [{ target: "tiktok", cropX: 0.3, cropKeys: [{ atMs: 1000, x: 0.8 }] }] }), {});
  c = apply(c, setView(c, 0.45));
  assert.deepEqual(dest(c), { target: "tiktok", cropX: 0.3, cropKeys: [{ atMs: 1000, x: 0.8 }], view: 0.45 });
  assert.equal(viewOf(c), 0.45);
  c = apply(c, setView(c, 1));
  assert.deepEqual(dest(c), { target: "tiktok", view: 1 });
  c = apply(c, setView(c, 0.32));
  assert.deepEqual(c.destinations, undefined, "the plain frame stores nothing");
  assert.ok(viewOf(c) < 0.32);
  c = apply(c, setView(c, 0.05));
  assert.equal(Object.hasOwn(dest(c), "view"), false, "below the minimum is held at the plain frame");
  c = apply(c, setView(c, 7));
  assert.equal(dest(c).view, 1, "above 100 is held at 100");
  c = apply(c, setLayout(c, "frame"));
  assert.equal(Object.hasOwn(dest(c), "view"), false, "Quadro clears the view");
});

test("the shortcuts and the stored layout agree with the width", async () => {
  const { setLayout, viewOf } = await load();
  const fit = apply(clip(), setLayout(clip(), "fit"));
  assert.equal(viewOf(fit), 1);
  assert.equal(viewOf(clip()), 9 / 16 / (16 / 9));
});
