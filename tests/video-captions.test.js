// @ts-check
// EP-27.06: pure layout of word captions (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildCaptions, paginate, buildStates, toFrames, HOLD_MS } = require("../ui/server/services/video-captions-layout.service");
const { validateCaptions } = require("../ui/server/services/video-schema-captions");

/** Words 300 ms long, one every 400 ms, unless a gap is given. @param {(string | number)[]} items numbers are extra gaps */
function words(...items) {
  /** @type {{ text: string, startMs: number, endMs: number }[]} */ const out = [];
  let at = 0;
  for (const item of items) {
    if (typeof item === "number") { at += item; continue; }
    out.push({ text: item, startMs: at, endMs: at + 300 });
    at += 400;
  }
  return out;
}

/** @param {ReturnType<typeof buildCaptions>} doc */
const textOf = (doc) => paginate(doc).map((p) => p.lines.map((line) => line.map((i) => doc.words[i].text).join(" ")));

test("CP-01: words become a valid captions@1 with the default layout, and bad input is refused", () => {
  const doc = buildCaptions(words("Olá,", "pessoal"), { language: "pt-BR" });
  assert.equal(validateCaptions(doc).ok, true);
  assert.deepEqual([doc.layout, doc.highlight], [{ maxLines: 2, maxCharsPerLine: 22, position: "bottom" }, "word"]);
  assert.throws(() => buildCaptions(words("<b>"), {}), (e) => /** @type {any} */ (e).code === "invalid_captions");
  assert.throws(() => buildCaptions([], {}), (e) => /** @type {any} */ (e).code === "invalid_captions");
});

test("CP-02: a page never has more than two lines and a line only exceeds the limit with a single long word", () => {
  const long = "inconstitucionalissimamente";
  const doc = buildCaptions(words("Primeiro", "o", "sistema", "transcreve", "a", "fala", "e", "descobre", long, "o", "tempo", "de", "cada", "palavra"), { maxCharsPerLine: 16 });
  const pages = textOf(doc);
  for (const page of pages) {
    assert.ok(page.length <= 2, JSON.stringify(page));
    for (const line of page) assert.ok(line.length <= 16 || !line.includes(" "), line);
  }
  assert.ok(pages.flat().includes(long));
  assert.equal(pages.flat().join(" "), doc.words.map((w) => w.text).join(" "));
  const single = buildCaptions(words("um", "dois", "tres", "quatro"), { maxLines: 1, maxCharsPerLine: 8 });
  assert.ok(textOf(single).every((p) => p.length === 1));
});

test("CP-03: a page also ends at a pause and after the end of a sentence", () => {
  const doc = buildCaptions(words("Olá,", "pessoal.", "Hoje", "vamos", 700, "começar", "já!", "ok"));
  assert.deepEqual(textOf(doc).map((p) => p.join(" ")), ["Olá, pessoal.", "Hoje vamos", "começar já!", "ok"]);
});

test("CP-04: states are contiguous, highlight each word until the next one and clear the screen in long pauses", () => {
  const doc = buildCaptions(words("um", "dois", 1000, "tres"));
  const pages = paginate(doc);
  const states = buildStates(doc, pages, { durationMs: 4000 });
  assert.deepEqual(states.map((s) => [s.startMs, s.endMs, s.page, s.active]), [
    [0, 400, 0, 0],
    [400, 700 + HOLD_MS, 0, 1],
    [1000, 1800, null, null],
    [1800, 2100 + HOLD_MS, 1, 2],
    [2400, 4000, null, null],
  ]);
  const still = buildStates({ ...doc, highlight: "none" }, pages, { durationMs: 4000 });
  assert.deepEqual(still.map((s) => [s.page, s.active]), [[0, null], [null, null], [1, null], [null, null]]);
  const late = buildCaptions([{ text: "oi", startMs: 500, endMs: 800 }]);
  assert.deepEqual(buildStates(late, paginate(late)).map((s) => [s.startMs, s.endMs, s.page]), [[0, 500, null], [500, 1100, 0]]);
});

test("CP-05: overlapping and simultaneous words never create overlapping or empty states", () => {
  const doc = buildCaptions([
    { text: "a", startMs: 0, endMs: 500 }, { text: "b", startMs: 0, endMs: 520 },
    { text: "c", startMs: 480, endMs: 900 }, { text: "d.", startMs: 880, endMs: 1200 }, { text: "e", startMs: 1190, endMs: 1500 },
  ]);
  const states = buildStates(doc, paginate(doc), { durationMs: 1400 });
  let cursor = 0;
  for (const s of states) {
    assert.equal(s.startMs, cursor);
    assert.ok(s.endMs > s.startMs);
    cursor = s.endMs;
  }
  assert.equal(cursor, 1400);
});

test("CP-06: on the frame grid states stay contiguous and a 60 s reel needs far fewer images than frames", () => {
  const many = words(...Array.from({ length: 150 }, (_, i) => (i % 25 === 24 ? "fim." : "palavra")));
  const doc = buildCaptions(many);
  const frames = toFrames(buildStates(doc, paginate(doc), { durationMs: 60000 }), 30);
  assert.equal(frames[0].startFrame, 0);
  assert.equal(frames[frames.length - 1].endFrame, 1800);
  frames.forEach((f, i) => { if (i) assert.equal(f.startFrame, frames[i - 1].endFrame); assert.ok(f.endFrame > f.startFrame); });
  assert.ok(frames.length >= 150 && frames.length <= 200, `${frames.length} states`);
  const tiny = toFrames([{ startMs: 0, endMs: 10, page: 0, active: 0 }, { startMs: 10, endMs: 1000, page: 0, active: 1 }], 30);
  assert.deepEqual(tiny.map((f) => [f.startFrame, f.endFrame, f.active]), [[0, 30, 1]]);
});
