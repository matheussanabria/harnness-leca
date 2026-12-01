// EP-28.11: pure rules of the panel while the transcription is unfinished (ui/web/src/features/video/partial-model.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", name)).href);
const W = (text, startMs, endMs) => ({ text, startMs, endMs });

test("CP-02: the status and the percent follow the limit", async () => {
  const m = await load("partial-model.ts");
  assert.equal(m.percentReady(3600000, 10800000), 33);
  assert.equal(m.percentReady(null, 10800000), 100);
  assert.equal(m.percentReady(600000, 0), 0);
  const running = m.partialStatus("running", 3600000, 10800000, 0);
  assert.match(running.title, /texto pronto até 1:00:00 de 3:00:00|texto pronto até 01:00:00 de 03:00:00/);
  assert.equal(m.partialPhase("running", 600000), "running");
  assert.equal(m.partialPhase("done", null), "done");
});

test("CP-03: a point past the limit has no words to snap to", async () => {
  const m = await load("partial-model.ts");
  const { snapToWords } = await load("clips-model.ts");
  const words = [W("fim", 599000, 599800)];
  assert.deepEqual(snapToWords(600200, m.wordsForSnap(words, 600200, 600000), 300), { ms: 600200, index: null });
  assert.equal(m.wordsForSnap(words, 599500, 600000), words);
  assert.equal(m.wordsForSnap(words, 600200, null), words);
  assert.equal(m.textTimeMs(900000, 600000), 600000);
  assert.equal(m.textTimeMs(900000, null), 900000);
});

test("CP-04: an interrupted or failed job keeps the partial view with its limit", async () => {
  const m = await load("partial-model.ts");
  assert.equal(m.partialPhase("interrupted", 600000), "interrupted");
  assert.equal(m.partialPhase("error", 600000), "failed");
  assert.equal(m.partialPhase(undefined, 600000), "stopped");
  assert.match(m.partialStatus("failed", 600000, 0, 0).title, /falhou: texto pronto até/);
  assert.match(m.limitNote(0, 600000, false), /Tente de novo/);
  assert.match(m.limitNote(700000, 600000, true), /marque de ouvido/);
});

test("the early marking card: only for a long recording or a ready window", async () => {
  const m = await load("partial-model.ts");
  assert.equal(m.offersEarlyMarking({ sourceDurationMs: 60000 }, true, null), false);
  assert.equal(m.offersEarlyMarking({ sourceDurationMs: null }, true, null), true);
  assert.equal(m.offersEarlyMarking({ sourceDurationMs: 7200000 }, false, null), false);
  assert.equal(m.offersEarlyMarking(null, false, 600000), true);
});

test("the final status counts the clips kept", async () => {
  const m = await load("partial-model.ts");
  assert.match(m.partialStatus("done", null, 0, 1).note, /^Seu recorte foi mantido/);
  assert.match(m.partialStatus("done", null, 0, 3).note, /^Seus 3 recortes/);
  assert.match(m.partialStatus("done", null, 0, 0).note, /^Gerar, sugerir/);
});
