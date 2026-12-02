// @ts-check
// EP-35.01: a dense moment becomes ordered vertical parts plus one horizontal candidate.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { selectClips } = require("../ui/server/services/video-suggest-select.service");
const { planSeries, MAX_PART_MS } = require("../ui/server/services/video-suggest-series.service");
const { buildPrompt, parseAnswer } = require("../ui/server/services/video-suggest-prompt.service");
const { readClips, saveClips } = require("../ui/server/services/video-clips.service");
const { writeSuggestions } = require("../ui/server/services/video-suggest-job.service");

// One word per second for 20 minutes; every 8th word ends a sentence.
const words = Array.from({ length: 1200 }, (_, i) => ({ startMs: i * 1000, endMs: i * 1000 + 800, text: i % 8 === 7 ? "fim." : "fala" }));
const durationMs = 1200000;
const dense = (/** @type {any} */ extra = {}) => ({ startMs: 60000, endMs: 480000, title: "Newton", hook: "h", reason: "r", score: 7, ...extra });
const endsOnSentence = (/** @type {number} */ endMs) => words.some((w) => w.endMs === endMs && w.text.endsWith("."));

test("CP-01: a 7 minute moment becomes ordered parts of up to 3 minutes and a horizontal one", () => {
  const { clips } = selectClips([dense()], { durationMs, words, count: 3 });
  const parts = clips.filter((c) => c.series?.part);
  const horizontal = clips.filter((c) => !c.series?.part);
  assert.equal(horizontal.length, 1);
  assert.equal(horizontal[0].target, "youtube");
  assert.ok(horizontal[0].endMs - horizontal[0].startMs >= 419000, "the horizontal one holds the whole moment");
  assert.ok(parts.length >= 3);
  assert.deepEqual(parts.map((p) => p.series?.part), parts.map((_, i) => i + 1));
  for (const [i, p] of parts.entries()) {
    assert.ok(p.endMs - p.startMs <= MAX_PART_MS && p.endMs - p.startMs >= 20000, "each part fits a vertical clip");
    assert.equal(p.series?.parts, parts.length);
    assert.equal(p.target, undefined, "the vertical parts keep the destination of the request");
    if (i < parts.length - 1) {
      assert.ok(endsOnSentence(p.endMs), "a part ends where a sentence ends");
      assert.ok(parts[i + 1].startMs >= p.endMs, "in order, no overlap");
    }
  }
  assert.equal(new Set(clips.map((c) => c.series?.id)).size, 1, "one series id ties them");
});

test("CP-02: a moment inside the range is not split", () => {
  const { clips } = selectClips([dense({ startMs: 60000, endMs: 270000 }), dense({ startMs: 600000, endMs: 660000 })], { durationMs, words, count: 3 });
  assert.equal(clips.length, 2);
  assert.ok(clips.every((c) => !c.series), "3 to 4 minutes is trimmed as before, not a series");
  assert.ok(clips.every((c) => c.endMs - c.startMs <= MAX_PART_MS));
});

test("CP-03: parts beyond the limit are flagged, not cut in silence", () => {
  const total = planSeries(dense({ startMs: 0, endMs: 900000 }), { words }).length - 1;
  assert.equal(total, 6, "15 minutes need six parts of about 2.5 minutes");
  const plan = planSeries(dense({ startMs: 0, endMs: 900000 }), { words, maxParts: 2 });
  const parts = plan.filter((c) => c.series.part);
  assert.equal(parts.length, 2);
  assert.ok(parts.every((p) => p.series.leftOut === 4 && p.series.parts === 2));
  const last = plan[plan.length - 1];
  assert.equal(last.series.leftOut, 4);
  assert.equal(last.endMs - last.startMs, 900000, "the horizontal one still covers everything");
});

test("CP-04: the parts of the answer keep their title, a long one is split again, one outside is ignored", () => {
  const chunk = { startMs: 0, endMs: 600000, lines: "[1] a" };
  const answer = JSON.stringify({ momentos: [{ inicio: 60, fim: 480, titulo: "Newton", gancho: "g", por_que_viraliza: "r", nota: 7, partes: [{ inicio: 60, fim: 150, titulo: "A" }, { inicio: 200, fim: 440, titulo: "B" }, { inicio: 500, fim: 560, titulo: "C" }, { inicio: "x", fim: 3 }] }] });
  const [candidate] = parseAnswer(answer, chunk);
  assert.equal(candidate.parts?.length, 3, "an invalid part is dropped when the answer is read");
  const { clips } = selectClips([candidate], { durationMs, words, count: 3 });
  const parts = clips.filter((c) => c.series?.part);
  assert.deepEqual(parts.map((p) => p.title), ["A", "B (parte 1 de 2)", "B (parte 2 de 2)"]);
  assert.ok(parts.every((p) => p.endMs - p.startMs <= MAX_PART_MS));
  const prompt = buildPrompt({ startMs: 0, endMs: 600000, lines: "[1] a", markers: 0 });
  assert.match(prompt, /"partes":\[/);
  assert.match(prompt, /arco fechado/, "the horizontal moment closes its arc");
  assert.match(prompt, /Descarte: trecho que comeca no meio de uma frase/);
});

test("CP-05: the series is saved with the list and a bad value is refused", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness serie "));
  try {
    const request = /** @type {any} */ ({ engine: "claude", model: "haiku", target: "reels", source: "bruto/a.mp4", durationMs, count: 5 });
    writeSuggestions(dir, request, selectClips([dense({ startMs: 0, endMs: 900000 })], { durationMs, words, count: 3, minScore: 1 }).clips.map((c) => ({ ...c })));
    const doc = readClips(dir);
    const horizontal = doc.items.find((i) => i.target === "youtube");
    assert.ok(horizontal && !horizontal.suggestion?.part, "the horizontal one has no part number");
    const first = doc.items.find((i) => i.suggestion?.part === 1);
    assert.ok(first && first.target === "reels");
    assert.equal(first.suggestion?.seriesId, horizontal.suggestion?.seriesId);
    assert.equal(first.suggestion?.parts, doc.items.length - 1);
    const reread = saveClips(dir, /** @type {any} */ (doc), { durationMs });
    assert.equal(reread.items[0].suggestion?.seriesId, doc.items[0].suggestion?.seriesId, "the fields survive a save");
    const edit = (/** @type {any} */ patch) => ({ ...doc, rev: reread.rev, items: [{ ...doc.items[0], suggestion: { ...doc.items[0].suggestion, ...patch } }] });
    assert.throws(() => saveClips(dir, edit({ part: 99 }), { durationMs }), /part/);
    assert.throws(() => saveClips(dir, edit({ seriesId: "a b" }), { durationMs }), /seriesId/);
    const { seriesId: _s, ...alone } = /** @type {any} */ (doc.items[0].suggestion);
    assert.throws(() => saveClips(dir, { ...doc, rev: reread.rev, items: [{ ...doc.items[0], suggestion: alone }] }, { durationMs }), /exigem seriesId/);
  } finally { removeDir(dir); }
});
