// EP-28.04: pure rules of manual clip marking (ui/web/src/features/video/clips-model.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", name)).href);
const W = (text, startMs, endMs) => ({ text, startMs, endMs });
const words = [W("um", 10000, 10400), W("dois", 10500, 11000), W("tres", 11100, 11800), W("quatro", 30000, 30500)];
const clip = (over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 0, endMs: 20000, target: "reels", title: "A", ...over });

test("CP-01: a mark near a word snaps to the word edge minus the margin", async () => {
  const { snapToWords } = await load("clips-model.ts");
  assert.deepEqual(snapToWords(9800, words, 300), { ms: 9700, index: 0 });
  assert.deepEqual(snapToWords(10200, words, 300), { ms: 9700, index: 0 }, "inside a word it takes that word");
  assert.deepEqual(snapToWords(11900, words, 300, 1000, "end"), { ms: 12100, index: 2 });
  assert.equal(snapToWords(100, [W("a", 150, 400)], 300).ms, 0, "never below zero");
});

test("CP-02: a mark with no word within 1 s keeps the player time", async () => {
  const { snapToWords } = await load("clips-model.ts");
  assert.deepEqual(snapToWords(20000, words, 300), { ms: 20000, index: null });
  assert.deepEqual(snapToWords(5000, [], 300), { ms: 5000, index: null });
  assert.equal(snapToWords(9000, words, 300, 1000).index, 0, "exactly at the tolerance still snaps");
  assert.equal(snapToWords(8999, words, 300, 1000).index, null);
});

test("CP-03: selecting words makes a clip from the first start to the last end, with the margin", async () => {
  const { clipFromWords } = await load("clips-model.ts");
  assert.deepEqual(clipFromWords(0, 2, words, 300), { startMs: 9700, endMs: 12100 });
  assert.deepEqual(clipFromWords(2, 0, words, 300), { startMs: 9700, endMs: 12100 }, "either order");
  assert.deepEqual(clipFromWords(0, 0, [W("a", 100, 400)], 300, 500), { startMs: 0, endMs: 500 }, "clamped to the source");
  assert.equal(clipFromWords(0, 9, words, 300), null);
});

test("CP-04: a clip outside the destination range only warns", async () => {
  const { clipWarnings } = await load("clips-model.ts");
  const long = clip({ endMs: 200000 });
  const w = clipWarnings(long, "shorts", [long]);
  assert.deepEqual(w.map((x) => x.code), ["too_long"]);
  assert.match(w[0].message, /Shorts.*200,0 s.*180 s/);
  assert.deepEqual(clipWarnings(clip({ endMs: 5000 }), "reels", []).map((x) => x.code), ["too_short"]);
  assert.deepEqual(clipWarnings(clip({ endMs: 30000 }), "reels", []), []);
  assert.deepEqual(clipWarnings(clip({ endMs: 600000 }), "youtube", []), []);
});

test("CP-04b: a Reels clip of 181 s warns and one of 179 s does not (3 min limit); TikTok still warns from 61 s", async () => {
  const { clipWarnings } = await load("clips-model.ts");
  assert.deepEqual(clipWarnings(clip({ endMs: 179000 }), "reels", []), []);
  assert.deepEqual(clipWarnings(clip({ endMs: 181000 }), "reels", []).map((x) => x.code), ["too_long"]);
  assert.deepEqual(clipWarnings(clip({ endMs: 61000 }), "tiktok", []).map((x) => x.code), ["too_long"]);
});

test("CP-04c: the destination label reads 15 s a 3 min for Reels and Shorts and keeps 15 s a 60 s for TikTok", async () => {
  const { targetRangeText, TARGETS } = await load("model.ts");
  const label = (/** @type {string} */ id) => targetRangeText(TARGETS.find((t) => t.id === id));
  assert.equal(label("reels"), "15 s a 3 min");
  assert.equal(label("shorts"), "15 s a 3 min");
  assert.equal(label("tiktok"), "15 s a 60 s");
  assert.equal(label("youtube"), "5 min a 15 min");
});

test("CP-05: overlapping clips both stay and each warns about the other", async () => {
  const { clipWarnings } = await load("clips-model.ts");
  const a = clip({ id: "a", startMs: 0, endMs: 30000, title: "A" });
  const b = clip({ id: "b", startMs: 20000, endMs: 50000, title: "B" });
  const c = clip({ id: "c", startMs: 30000, endMs: 60000, title: "C" });
  const list = [a, b, c];
  assert.deepEqual(clipWarnings(a, "reels", list).map((x) => [x.code, x.otherId]), [["overlap", "b"]]);
  assert.deepEqual(clipWarnings(b, "reels", list).map((x) => [x.code, x.otherId]), [["overlap", "a"], ["overlap", "c"]]);
  assert.deepEqual(clipWarnings(c, "reels", list).map((x) => x.otherId), ["b"], "touching edges do not overlap");
});

test("CP-09: an accepted suggestion keeps its origin; a discarded one leaves the list", async () => {
  const { acceptSuggested, discardClip } = await load("clips-model.ts");
  const list = [clip({ id: "s", origin: "suggested", state: "pending" }), clip({ id: "m", startMs: 50000, endMs: 70000 })];
  const accepted = acceptSuggested(list, "s");
  assert.equal(accepted[0].state, "accepted");
  assert.equal(accepted[0].origin, "suggested");
  assert.equal(list[0].state, "pending", "input is not mutated");
  assert.equal(acceptSuggested(list, "m")[1].state, "accepted");
  assert.deepEqual(discardClip(list, "s").map((c) => c.id), ["m"]);
});

test("CP-10: the zoom window has the level size and never leaves the source", async () => {
  const { zoomWindow, ZOOM_LEVELS } = await load("clips-model.ts");
  const total = 2 * 3600_000;
  const ten = 600_000;
  assert.deepEqual(zoomWindow(3600_000, ten, total), { startMs: 3300_000, endMs: 3900_000 });
  assert.deepEqual(zoomWindow(60_000, ten, total), { startMs: 0, endMs: ten });
  assert.deepEqual(zoomWindow(total - 1000, ten, total), { startMs: total - ten, endMs: total });
  assert.deepEqual(zoomWindow(1000, ZOOM_LEVELS[0].ms, total), { startMs: 0, endMs: total }, "all");
  assert.deepEqual(zoomWindow(1000, ten, 120_000), { startMs: 0, endMs: 120_000 }, "short source");
});

test("CP-03: nudges and snapping keep at least one second and stay inside the source", async () => {
  const { nudge, snapEdge, newManualClip, nextId } = await load("clips-model.ts");
  const c = clip({ startMs: 10000, endMs: 12000 });
  assert.equal(nudge(c, "start", 1000, 60000).startMs, 11000);
  assert.equal(nudge(c, "start", 5000, 60000).startMs, 11000, "keeps one second");
  assert.equal(nudge(c, "end", 99999, 15000).endMs, 15000);
  assert.equal(nudge(c, "start", -99999, 60000).startMs, 0);
  const snapped = snapEdge(clip({ startMs: 9500, endMs: 12000 }), "start", words, 300, 60000);
  assert.equal(snapped.startMs, 9700);
  assert.equal(snapEdge(clip({ startMs: 20000, endMs: 25000 }), "start", words, 300, 60000), null);
  assert.equal(newManualClip([], 0, 500), null);
  assert.equal(nextId([clip({ id: "c2" })]), "c3");
});

test("CP-10: bars average the buckets of a window and mark silent stretches", async () => {
  const { barsFor, firstWordAt, paragraphs } = await load("clips-view.ts");
  const overview = { bucketMs: 5000, durationMs: 20000, speech: [0, 4, 2, 0], dbfs: [-60, -30, -30, -60] };
  const bars = barsFor(overview, 0, 20000, 4);
  assert.deepEqual(bars.map((b) => b.silent), [true, false, false, true]);
  assert.equal(bars[1].speech, 1);
  assert.equal(bars[1].loud, 0.5);
  assert.equal(firstWordAt(words, 11000), 1);
  assert.equal(firstWordAt(words, 99999), 4);
  const paras = paragraphs(words, 0, 4);
  assert.deepEqual(paras.map((p) => [p.from, p.to]), [[0, 3], [3, 4]]);
  assert.deepEqual(paras[1].silence, { startMs: 11800, endMs: 30000 });
});

test("EP-28.04: the client reads and saves the list, accepting both answer shapes, and reports stale_clips", async () => {
  const { createVideoApi, VideoApiError } = await load("api.ts");
  const doc = { schema: "video-clips@1", source: null, rev: 0, items: [] };
  const calls = [];
  const fake = async (url, init) => {
    calls.push([url, init?.method ?? "GET"]);
    if (init?.method === "POST" && JSON.parse(init.body).rev === 9) return new Response(JSON.stringify({ error: "Velha", code: "stale_clips" }), { status: 409 });
    if (url.endsWith("/overview")) return new Response(JSON.stringify({ ok: true, overview: { bucketMs: 5000, durationMs: 10000, speech: [], dbfs: [] } }));
    return new Response(JSON.stringify({ ok: true, clips: { ...doc, rev: init?.method === "POST" ? 1 : 0 } }));
  };
  const api = createVideoApi("p", fake);
  assert.equal((await api.clips("v")).rev, 0);
  assert.equal((await api.saveClips("v", doc)).rev, 1);
  assert.equal((await api.overview("v")).bucketMs, 5000);
  assert.deepEqual(calls.map((c) => c[1]), ["GET", "POST", "GET"]);
  await assert.rejects(api.saveClips("v", { ...doc, rev: 9 }), (e) => e instanceof VideoApiError && e.code === "stale_clips");
});
