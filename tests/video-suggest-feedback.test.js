// @ts-check
// EP-35.05: the person's adjustment of a suggested clip as a signal.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { readClips, saveClips } = require("../ui/server/services/video-clips.service");
const { writeSuggestions } = require("../ui/server/services/video-suggest-job.service");
const { adjustmentOf, summarizeByModel, pickExamples } = require("../ui/server/services/video-suggest-feedback.service");
const { buildPrompt } = require("../ui/server/services/video-suggest-prompt.service");

const DURATION = 600000;
const mkdir = () => fs.mkdtempSync(path.join(os.tmpdir(), "harness ajuste "));
const request = /** @type {any} */ ({ engine: "claude", model: "haiku", target: "reels", source: "bruto/a.mp4", durationMs: DURATION, count: 5 });
const cand = (/** @type {number} */ startMs, /** @type {number} */ endMs) => ({ startMs, endMs, title: "T", hook: "h", reason: "r", score: 6 });
/** @param {string} model @param {number} ps @param {number} pe @param {number} s @param {number} e @param {string} id @returns {any} */
const accepted = (model, ps, pe, s, e, id) => ({ id, origin: "suggested", state: "accepted", startMs: s, endMs: e, target: "reels", title: "t", suggestion: { hook: "h", reason: "r", score: 5, engine: "claude", model, proposedStartMs: ps, proposedEndMs: pe } });

test("CP-01: the proposed span is written at creation and survives an edit and a save that drops it", () => {
  const dir = mkdir();
  try {
    writeSuggestions(dir, request, [cand(100000, 160000)]);
    const doc = readClips(dir);
    assert.equal(doc.items[0].suggestion?.proposedStartMs, 100000);
    const edited = { ...doc, items: [{ ...doc.items[0], startMs: 90000, endMs: 180000, state: "accepted", suggestion: { hook: "h", reason: "r", score: 6, engine: "claude", model: "haiku" } }] };
    const saved = saveClips(dir, edited, { durationMs: DURATION });
    assert.equal(saved.items[0].startMs, 90000);
    assert.equal(saved.items[0].suggestion?.proposedStartMs, 100000);
    assert.equal(saved.items[0].suggestion?.proposedEndMs, 160000);
    const forged = { ...saved, items: [{ ...saved.items[0], suggestion: { ...saved.items[0].suggestion, proposedStartMs: 1, proposedEndMs: 2 } }] };
    assert.equal(saveClips(dir, forged, { durationMs: DURATION }).items[0].suggestion?.proposedStartMs, 100000, "a forged value is replaced by the stored one");
  } finally { removeDir(dir); }
});

test("CP-01: a proposed span with the start after the end is refused", () => {
  const dir = mkdir();
  try {
    const bad = { schema: "video-clips@1", source: null, rev: 0, items: [accepted("haiku", 5000, 1000, 1000, 5000, "a1")] };
    assert.throws(() => saveClips(dir, bad, { durationMs: DURATION }), /proposedStartMs/);
  } finally { removeDir(dir); }
});

test("CP-02: a clip extended by 20 s at the end shows end +20 s and start 0", () => {
  assert.deepEqual(adjustmentOf(accepted("haiku", 100000, 160000, 100000, 180000, "a1")), { startMs: 0, endMs: 20000, lengthMs: 20000 });
});

test("CP-03: the report gives the median adjustment per model and the share without adjustment", () => {
  const items = [
    accepted("haiku", 10000, 70000, 10000, 70000, "a1"),
    accepted("haiku", 20000, 80000, 15000, 100000, "a2"),
    accepted("haiku", 30000, 90000, 30000, 90000, "a3"),
    accepted("sonnet", 40000, 100000, 50000, 90000, "b1"),
    { ...accepted("sonnet", 1000, 2000, 3000, 4000, "b2"), state: "pending" },
  ];
  const rows = summarizeByModel(items);
  const haiku = rows.find((r) => r.model === "haiku"), sonnet = rows.find((r) => r.model === "sonnet");
  assert.equal(haiku?.accepted, 3);
  assert.equal(haiku?.unchanged, 2);
  assert.ok(Math.abs((haiku?.unchangedShare ?? 0) - 2 / 3) < 1e-9);
  assert.equal(haiku?.medianStartMs, 0);
  assert.equal(haiku?.medianEndMs, 0);
  assert.equal(haiku?.longer, 1, "a2 starts 5 s earlier and ends 20 s later");
  assert.equal(haiku?.shorter, 0);
  assert.equal(sonnet?.accepted, 1, "a pending suggestion is not counted");
  assert.equal(sonnet?.medianStartMs, 10000);
  assert.equal(sonnet?.medianEndMs, -10000);
  assert.equal(sonnet?.shorter, 1);
});

test("CP-04: clips without a proposed span give an unknown adjustment and do not break the report", () => {
  const old = /** @type {any} */ ({ id: "o1", origin: "suggested", state: "accepted", startMs: 1000, endMs: 9000, target: "reels", title: "t", suggestion: { hook: "h", reason: "r", score: 5, engine: "claude", model: "haiku" } });
  const manual = /** @type {any} */ ({ id: "m1", origin: "manual", state: "accepted", startMs: 1000, endMs: 9000, target: "reels", title: "t" });
  assert.equal(adjustmentOf(old), null);
  assert.equal(adjustmentOf(manual), null);
  const [row] = summarizeByModel([old, manual]);
  assert.equal(row.accepted, 1);
  assert.equal(row.unknown, 1);
  assert.equal(row.unchangedShare, 0);
  assert.deepEqual(summarizeByModel([manual]), []);
});

test("CP-05: no example reaches the prompt without consent, and with consent only times do", () => {
  const items = [accepted("haiku", 10000, 70000, 5000, 90000, "a1")];
  assert.deepEqual(pickExamples(items), []);
  assert.deepEqual(pickExamples(items, { consent: false }), []);
  assert.deepEqual(pickExamples(items, /** @type {any} */ ({ consent: "yes" })), []);
  const chunk = { startMs: 0, endMs: 600000, lines: "[1] oi", markers: 0 };
  assert.ok(!buildPrompt(chunk, { examples: pickExamples(items) }).includes("Ajustes que a pessoa fez"));
  const examples = pickExamples(items, { consent: true });
  assert.deepEqual(examples, [{ proposed: [10, 70], approved: [5, 90] }]);
  assert.ok(buildPrompt(chunk, { examples }).includes("10-70 -> 5-90"));
  const many = [1, 2, 3, 4].map((n) => accepted("haiku", n * 1000, n * 1000 + 5000, n * 1000, n * 1000 + 9000, `x${n}`));
  assert.equal(pickExamples(many, { consent: true, max: 2 }).length, 2);
});
