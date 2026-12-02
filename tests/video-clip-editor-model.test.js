// EP-37.02 and EP-37.04: pure rules of the editor inside a clip card (ui/web/src/features/video/clip-editor.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "clip-editor.ts")).href);
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 3342100, endMs: 3443000, target: "reels", title: "A", ...over });
const TOTAL = 6820000;
const W = (text, startMs, endMs) => ({ text, startMs, endMs });

test("CP-02 (37.02): opening a card closes the other and opening the same one closes it", async () => {
  const { toggleOpen } = await load();
  assert.equal(toggleOpen(null, "c1"), "c1");
  assert.equal(toggleOpen("c1", "c2"), "c2", "only one card is open");
  assert.equal(toggleOpen("c2", "c2"), null);
});

test("CP-03 (37.02): the transcript of the card has the clip words highlighted and some context around", async () => {
  const { wordsAround, wordAt } = await load();
  const words = [W("a", 1000, 1400), W("b", 8000, 8400), W("c", 9000, 9400), W("d", 12000, 12400), W("e", 30000, 30400)];
  const list = wordsAround(words, { startMs: 8000, endMs: 12000 }, 2000);
  assert.deepEqual(list.map((t) => [t.word.text, t.inside]), [["b", true], ["c", true], ["d", true]], "a and e are too far");
  const wide = wordsAround(words, { startMs: 8000, endMs: 12000 }, 7500);
  assert.deepEqual(wide.map((t) => [t.word.text, t.inside]), [["a", false], ["b", true], ["c", true], ["d", true]]);
  assert.equal(wide[0].index, 0);
  assert.equal(wordAt(wide, 9100), 2, "the word being said");
  assert.equal(wordAt(wide, 20000), -1);
  assert.equal(wordsAround(words, { startMs: 0, endMs: 40000 }, 0, 2).length, 2, "never more than max words");
});

test("CP-01 (37.04): dragging a handle moves the edge to the time under the pointer", async () => {
  const { timeAt, setEdge } = await load();
  const win = { startMs: 3322000, endMs: 3442000 };
  const rect = { left: 100, width: 600 };
  assert.equal(timeAt(100, rect, win), 3322000);
  assert.equal(timeAt(400, rect, win), 3382000);
  assert.equal(timeAt(9999, rect, win), 3442000, "outside the strip it stops at the border");
  assert.equal(timeAt(-50, rect, win), 3322000);
  assert.equal(timeAt(100, { left: 0, width: 0 }, win), 3322000, "a strip with no width does not break");
  const moved = setEdge(clip(), "end", 3400000, TOTAL);
  assert.equal(moved.endMs, 3400000);
  assert.equal(moved.startMs, 3342100);
});

test("CP-01 (37.04): an edge never crosses the other one nor leaves the recording", async () => {
  const { setEdge } = await load();
  assert.equal(setEdge(clip(), "end", 3342200, TOTAL).endMs, 3343100, "keeps one second of clip");
  assert.equal(setEdge(clip(), "start", 9e9, TOTAL).startMs, 3442000);
  assert.equal(setEdge(clip(), "start", -500, TOTAL).startMs, 0);
  assert.equal(setEdge(clip(), "end", 9e9, TOTAL).endMs, TOTAL);
  assert.equal(setEdge(clip(), "end", 3400000.6, TOTAL).endMs, 3400001, "whole milliseconds");
});

test("CP-02 (37.04): the zoom window walks half a window without clicking the strip above", async () => {
  const { panWindow, halfWindow } = await load();
  const win = { startMs: 3322000, endMs: 3442000 };
  assert.equal(halfWindow(win), 60000);
  assert.deepEqual(panWindow(win, halfWindow(win), TOTAL), { startMs: 3382000, endMs: 3502000 });
  assert.deepEqual(panWindow(win, -halfWindow(win), TOTAL), { startMs: 3262000, endMs: 3382000 });
  assert.deepEqual(panWindow({ startMs: 10000, endMs: 130000 }, -60000, TOTAL), { startMs: 0, endMs: 120000 }, "stops at the start");
  assert.deepEqual(panWindow({ startMs: TOTAL - 130000, endMs: TOTAL - 10000 }, 60000, TOTAL), { startMs: TOTAL - 120000, endMs: TOTAL }, "stops at the end");
});

test("CP-03 (37.04): arrows move a handle 1 s and Shift moves it 10 s", async () => {
  const { keyStep } = await load();
  assert.equal(keyStep("ArrowLeft", false), -1000);
  assert.equal(keyStep("ArrowRight", false), 1000);
  assert.equal(keyStep("ArrowLeft", true), -10000);
  assert.equal(keyStep("ArrowRight", true), 10000);
  assert.equal(keyStep("Enter", false), null);
});

test("CP-04 (37.04): centring puts the clip in the middle of the window and keeps it inside the recording", async () => {
  const { windowOfClip } = await load();
  const win = windowOfClip(clip(), TOTAL);
  assert.equal(win.endMs - win.startMs, 120000);
  assert.ok(win.startMs <= 3342100 + 50000 && win.endMs >= 3443000 - 50000);
  assert.equal((win.startMs + win.endMs) / 2, Math.round((3342100 + 3443000) / 2), "centred on the middle of the clip");
  assert.deepEqual(windowOfClip(clip({ startMs: 2000, endMs: 20000 }), TOTAL), { startMs: 0, endMs: 120000 }, "near the start");
  assert.deepEqual(windowOfClip(clip({ startMs: TOTAL - 20000, endMs: TOTAL - 1000 }), TOTAL), { startMs: TOTAL - 120000, endMs: TOTAL }, "near the end");
});
