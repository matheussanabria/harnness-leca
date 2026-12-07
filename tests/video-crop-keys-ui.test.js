// EP-37.05: the editor's rules for the frame position keys (ui/web/src/features/video/crop-keys.ts) and their agreement with the server curve.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const server = require("../ui/server/services/video-crop-keys.service");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "crop-keys.ts")).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 10000, endMs: 70000, target: "tiktok", title: "A", ...over });
const apply = (c, patch) => ({ ...c, ...patch });

test("the editor curve equals the curve of the render for any time", async () => {
  const { positionAt } = await load();
  const keys = [{ atMs: 5000, x: 1 }, { atMs: 9000, x: 0.2 }, { atMs: 30000, x: 0.5 }];
  for (const base of [0, 0.35, 0.5]) for (let t = 0; t <= 40000; t += 137) assert.ok(Math.abs(positionAt(base, keys, t) - server.positionAt(base, keys, t)) < 1e-9, `${base} ${t}`);
});

test("adding a key keeps the list in time order, a key at the same time is moved, and there are at most 8", async () => {
  const { addKey, keysOf, MAX_KEYS } = await load();
  let c = clip();
  c = apply(c, addKey(c, 30000, 1));
  c = apply(c, addKey(c, 5000, 0.2));
  assert.deepEqual(keysOf(c), [{ atMs: 5000, x: 0.2 }, { atMs: 30000, x: 1 }]);
  c = apply(c, addKey(c, 5000, 0.9));
  assert.deepEqual(keysOf(c).map((k) => k.x), [0.9, 1]);
  for (let i = 0; i < 10; i++) { const p = addKey(c, 1000 * (i + 6), 0.5); if (p) c = apply(c, p); }
  assert.equal(keysOf(c).length, MAX_KEYS);
  assert.equal(addKey(c, 59000, 0.5), null);
});

test("keys never go on a horizontal destination, and removing the last key leaves none", async () => {
  const { addKey, removeKey, keysOf } = await load();
  const { toggleDestination } = await import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "destinations.ts")).href);
  let c = clip();
  c = apply(c, addKey(c, 5000, 1));
  assert.equal(c.destinations.length, 1);
  c = apply(c, toggleDestination(c, "youtube"));
  assert.equal(c.destinations.find((d) => d.target === "youtube").cropKeys, undefined);
  c = apply(c, removeKey(c, 5000));
  assert.deepEqual(keysOf(c), []);
});

test("dragging the frame moves the key in force at that time, or the starting position before the first key", async () => {
  const { addKey, movePositionAt, keysOf } = await load();
  let c = clip();
  c = apply(c, movePositionAt(c, 1000, 0.2));
  assert.equal(c.destinations[0].cropX, 0.2);
  c = apply(c, addKey(c, 20000, 1));
  c = apply(c, movePositionAt(c, 25000, 0.6));
  assert.deepEqual(keysOf(c), [{ atMs: 20000, x: 0.6 }]);
  c = apply(c, movePositionAt(c, 5000, 0.1));
  assert.equal(c.destinations[0].cropX, 0.1);
});

test("keys past the end of a shortened clip are dropped before saving", async () => {
  const { addKey, fitCropKeys, keysOf } = await load();
  let c = clip();
  c = apply(c, addKey(c, 5000, 1));
  c = apply(c, addKey(c, 50000, 0));
  const [fit] = fitCropKeys([{ ...c, endMs: 40000 }]);
  assert.deepEqual(keysOf(fit), [{ atMs: 5000, x: 1 }]);
  const [gone] = fitCropKeys([{ ...c, endMs: 10100 }]);
  assert.deepEqual(keysOf(gone), []);
});

test("a typed percentage sets the position of one key, and the neighbours stay", async () => {
  const { addKey, setKeyX, keysOf } = await load();
  let c = clip();
  c = apply(c, addKey(c, 5000, 0.5));
  c = apply(c, addKey(c, 9000, 1));
  c = apply(c, setKeyX(c, 5000, 0.38));
  assert.deepEqual(keysOf(c).map((k) => [k.atMs, k.x]), [[5000, 0.38], [9000, 1]]);
  c = apply(c, setKeyX(c, 9000, 1.7));
  assert.equal(keysOf(c)[1].x, 1, "above 100% is held at 100%");
});
