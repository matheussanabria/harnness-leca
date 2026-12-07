// EP-37.08: rules behind the draggable strips of the editor (crop-keys.ts and clip-editor.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = (/** @type {string} */ f) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", f)).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 100000, endMs: 160000, target: "tiktok", title: "A", ...over });
const apply = (c, patch) => ({ ...c, ...patch });

test("CP-01: a key is moved in time, kept inside the clip, in order, and never onto another key", async () => {
  const { addKey, moveKey, keysOf } = await load("crop-keys.ts");
  let c = clip();
  c = apply(c, addKey(c, 5000, 0.2));
  c = apply(c, addKey(c, 20000, 0.8));
  const times = (x) => keysOf(x).map((k) => [k.atMs, k.x]);
  c = apply(c, moveKey(c, 5000, 12000));
  assert.deepEqual(times(c), [[12000, 0.2], [20000, 0.8]]);
  c = apply(c, moveKey(c, 12000, 70000));
  assert.deepEqual(times(c), [[20000, 0.8], [59999, 0.2]], "past the end is held at the last millisecond, and the list stays in time order");
  c = apply(c, moveKey(c, 59999, -3));
  assert.deepEqual(times(c), [[0, 0.2], [20000, 0.8]]);
  assert.equal(moveKey(c, 0, 20000), null, "onto another key it does not move");
  assert.equal(moveKey(c, 0, 0), null, "nothing changes");
  assert.equal(moveKey(c, 777, 5), null, "a key that does not exist");
});

test("CP-02: walking the overview window keeps its width and stops at the ends of the recording", async () => {
  const { panWindow } = await load("clip-editor.ts");
  const total = 9 * 3600 * 1000;
  const win = { startMs: 600000, endMs: 660000 };
  const left = panWindow(win, -10 * 3600 * 1000, total);
  assert.deepEqual(left, { startMs: 0, endMs: 60000 });
  const right = panWindow(win, 10 * 3600 * 1000, total);
  assert.deepEqual(right, { startMs: total - 60000, endMs: total });
});

test("CP-03: the time under a pointer is proportional to the strip and held inside the window", async () => {
  const { timeAt } = await load("clip-editor.ts");
  const win = { startMs: 100000, endMs: 220000 };
  const rect = { left: 50, width: 600 };
  assert.equal(timeAt(350, rect, win), 160000);
  assert.equal(timeAt(0, rect, win), 100000);
  assert.equal(timeAt(9999, rect, win), 220000);
});
