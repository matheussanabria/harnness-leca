// @ts-check
// EP-35.03: the start of a suggested clip goes back to the premise.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { pullBackToPremise } = require("../ui/server/services/video-suggest-premise.service");
const { selectClips } = require("../ui/server/services/video-suggest-select.service");
const { buildPrompt, parseAnswer } = require("../ui/server/services/video-suggest-prompt.service");
const { readClips, saveClips } = require("../ui/server/services/video-clips.service");
const { writeSuggestions } = require("../ui/server/services/video-suggest-job.service");

/** Words one per second from `from`, grouped in sentences of `size` words, the last word of each ending in a dot. */
function speech(/** @type {string[]} */ texts, from = 0) {
  return texts.map((text, i) => ({ startMs: from + i * 1000, endMs: from + i * 1000 + 800, text }));
}
const filler = (/** @type {number} */ n, from = 0) => speech(Array.from({ length: n }, (_, i) => (i % 5 === 4 ? "fim." : "fala")), from);

// A premise sentence, then a sentence that opens on a loose connective.
const words = [
  ...filler(20),
  ...speech(["O", "que", "sao", "numeros", "afinal?"], 20000),
  ...speech(["Entao", "isso", "significa", "que", "contar", "e", "abstrair."], 25000),
  ...filler(80, 32000),
];

test("CP-01: a clip that opens on a connective goes back to the sentence before", () => {
  const c = { startMs: 25000, endMs: 80000, title: "t", hook: "h", reason: "r", score: 6 };
  assert.equal(pullBackToPremise(c, words).startMs, 20000);
  const open = { ...c, startMs: 21000 };
  assert.equal(pullBackToPremise(open, words).startMs, 21000, "a start that is not a connective stays");
  const { clips } = selectClips([c], { durationMs: 200000, words, count: 3 });
  assert.equal(clips[0].startMs, 20000);
  assert.equal(clips[0].pulledBackMs, 5000, "the clip says how much it went back");
});

test("CP-01: a premise further back than the limit is not reached", () => {
  const far = [...speech(["Entao", "isso."], 0), ...filler(100, 2000)];
  const c = { startMs: 90000, endMs: 140000, title: "t", hook: "h", reason: "r", score: 6, premiseMs: 5000 };
  assert.equal(pullBackToPremise(c, far).startMs, 90000, "5 s is 85 s back, over the 60 s limit");
  assert.equal(pullBackToPremise(c, far, { maxPullbackMs: 100000 }).startMs, 5000);
});

test("CP-02: the pull back keeps the clip inside 3 minutes, the end yields", () => {
  const long = filler(300);
  const c = { startMs: 100000, endMs: 280000, title: "t", hook: "h", reason: "r", score: 6, premiseMs: 60000 };
  const { clips } = selectClips([c], { durationMs: 300000, words: long, count: 3 });
  assert.equal(clips[0].startMs, 60000);
  assert.ok(clips[0].endMs - clips[0].startMs <= 180000 && clips[0].endMs - clips[0].startMs >= 20000);
  assert.equal(clips[0].endMs, 239800, "start moved 40 s back, so the end yields to 240 s, on the word edge");
});

test("CP-03: premissa_em is read from the answer, and an invalid one is ignored", () => {
  const chunk = { startMs: 0, endMs: 600000, lines: "[1] a" };
  const answer = (/** @type {any} */ premissa) => JSON.stringify({ momentos: [{ inicio: 100, fim: 160, premissa_em: premissa, titulo: "T", gancho: "g", por_que_viraliza: "r", nota: 7 }] });
  assert.equal(parseAnswer(answer(80), chunk)[0].premiseMs, 80000);
  assert.equal(parseAnswer(answer(130), chunk)[0].premiseMs, undefined, "after the start");
  assert.equal(parseAnswer(answer("x"), chunk)[0].premiseMs, undefined, "not a number");
  assert.equal(parseAnswer(answer(null), chunk)[0].premiseMs, undefined);
  const c = { startMs: 25000, endMs: 80000, title: "t", hook: "h", reason: "r", score: 6, premiseMs: 21000 };
  assert.equal(pullBackToPremise(c, words).startMs, 21000);
  assert.equal(pullBackToPremise({ ...c, premiseMs: 30000 }, words).startMs, 20000, "a premise after the start is ignored; the connective rule applies");
  assert.equal(pullBackToPremise({ ...c, startMs: 21000, premiseMs: 30000 }, words).startMs, 21000, "ignored, and no connective: stays");
  assert.equal(pullBackToPremise({ ...c, premiseMs: -5 }, words).startMs, 20000, "invalid premise: the connective rule applies");
});

test("CP-04: the prompt asks for the premise and the pull back is kept, a save does not change it", () => {
  const prompt = buildPrompt({ startMs: 0, endMs: 600000, lines: "[1] a", markers: 0 });
  assert.match(prompt, /premissa_em/);
  assert.match(prompt, /Nunca comece em/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness premissa "));
  try {
    const request = /** @type {any} */ ({ engine: "claude", model: "haiku", target: "reels", source: "bruto/a.mp4", durationMs: 600000, count: 5 });
    writeSuggestions(dir, request, [{ startMs: 20000, endMs: 80000, title: "T", hook: "h", reason: "r", score: 6, pulledBackMs: 5000 }]);
    const doc = readClips(dir);
    assert.equal(doc.items[0].suggestion?.pulledBackMs, 5000);
    const tampered = { ...doc, items: [{ ...doc.items[0], suggestion: { ...doc.items[0].suggestion, pulledBackMs: 99000 } }] };
    const saved = saveClips(dir, /** @type {any} */ (tampered), { durationMs: 600000 });
    assert.equal(saved.items[0].suggestion?.pulledBackMs, 5000);
    const bad = { ...doc, items: [{ ...doc.items[0], suggestion: { ...doc.items[0].suggestion, pulledBackMs: -1 } }] };
    assert.throws(() => saveClips(dir, /** @type {any} */ (bad), { durationMs: 600000 }), /pulledBackMs/);
  } finally { removeDir(dir); }
});
