// @ts-check
// EP-30.16: timing@1 persisted per scene, the voice reading the narration of a video-script@2, and captions timed by span.
// Voice and transcriber are fakes (no Windows, no whisper needed).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { sampleScenes } = require("./helpers/video-scenes-sample");
const { getPrototypesBaseDir } = require("../ui/server/services/prototype-storage.service");
const { syncScenes, captionOf, AUDIO_DIR } = require("../ui/server/services/video-scenes-timing.service");
const { scriptWords } = require("../ui/server/services/video-words-align.service");
const { validateLinesV2, toV2 } = require("../ui/server/services/video-script-v2.service");
const store = require("../ui/server/services/video-timing-store.service");
const { spanWindow, captionWordTimes } = require("../ui/server/services/video-caption-span.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());
let n = 0;
const newId = () => `tms-${++n}`;
const audioDirOf = (/** @type {string} */ id) => path.join(getPrototypesBaseDir(fixture.dir), id, AUDIO_DIR);

/** Fake voice that records what it was asked to read, and a transcriber where every word lasts wordMs. */
function fakes(wordMs = 500, leadMs = 200) {
  /** @type {string[]} */ const spoken = [];
  let last = "";
  const voice = { id: "fake:voice", async speak(/** @type {string} */ t, /** @type {string} */ out) { last = t; spoken.push(t); fs.writeFileSync(out, "RIFFfake"); } };
  const transcriber = { id: "fake:engine", async transcribe() { return scriptWords(last).map((w, i) => ({ text: w, startMs: leadMs + i * wordMs, endMs: leadMs + (i + 1) * wordMs - 40 })); } };
  return { voice, transcriber, spoken };
}

const NARRATION = "O Harness pode publicar um vídeo por dia sem editor.";
const lineV2 = (/** @type {string} */ narration = NARRATION) => validateLinesV2([{ id: "abertura", intent: "hook", narration, screen: [{ text: "um video por dia pra voce postar", span: [4, 7], role: "focal" }] }]);
const scriptOf = (/** @type {any[]} */ lines) => ({ schema: "video-script@2", source: "video-script@2", lines });

test("RF7: captionOf reads the narration of a @2 line and the caption text otherwise", () => {
  const scene = sampleScenes().scenes[0];
  assert.equal(captionOf(scene)?.text, "um video por dia pra voce postar");
  const cap = captionOf(scene, lineV2()[0]);
  assert.ok(cap);
  assert.equal(cap.text, "O Rárnes pode publicar um vídeo por dia sem editor.");
  assert.notEqual(cap.text, "um video por dia pra voce postar");
});

test("RF3/RF7: the voice reads the approved narration, not the caption; the caption keeps the written text", async () => {
  const { voice, transcriber, spoken } = fakes();
  const doc = sampleScenes();
  const r = await syncScenes(fixture.dir, newId(), doc, { voice, transcriber, script: scriptOf(lineV2()) });
  assert.equal(r.ok, true);
  assert.equal(spoken[0], "O Rárnes pode publicar um vídeo por dia sem editor.");
  assert.ok(!spoken.includes("um video por dia pra voce postar"));
  assert.equal(r.doc.scenes[0].blocks[0].props.text, "um video por dia pra voce postar");
  assert.equal(spoken.length, 6, "the other scenes have no @2 line and keep the caption behaviour");
  assert.ok(spoken.includes("instala e pronto"));
});

test("CP-02 (fake engine): the caption is timed by span over the narration words", async () => {
  const { voice, transcriber } = fakes(500, 200);
  const r = await syncScenes(fixture.dir, newId(), sampleScenes(), { voice, transcriber, script: scriptOf(lineV2()) });
  const block = r.doc.scenes[0].blocks[0];
  // Narration words: O(0) Rárnes(1) pode(2) publicar(3) um(4) vídeo(5) por(6) dia(7) sem(8) editor(9). Span [4,7], 7 caption words over 4 words.
  assert.deepEqual(block.props.wordTimes, [4, 4, 5, 5, 6, 6, 7].map((w) => 200 + w * 500));
  const rep = r.scenes[0];
  assert.deepEqual(rep.captionWindow, { startMs: 200 + 4 * 500, endMs: 200 + 8 * 500 - 40 });
  assert.equal(rep.dur, Math.ceil((200 + 10 * 500 - 40 + 300) / 100) * 100, "the scene lasts the whole narration");
});

test("RF6: timing@1 is persisted per scene next to the voice cache", async () => {
  const id = newId();
  const { voice, transcriber } = fakes();
  const r = await syncScenes(fixture.dir, id, sampleScenes(), { voice, transcriber, script: scriptOf(lineV2()) });
  const file = store.timingFile(audioDirOf(id), "abertura");
  const t = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(t.schema, "timing@1");
  assert.equal(t.scene, "abertura");
  assert.equal(t.audio, `audio/voice/${r.scenes[0].hash}.wav`);
  assert.equal(t.words.length, 10);
  assert.deepEqual(t.words[0], { i: 0, text: "O", t0: 200, t1: 660, src: "whisper" });
  assert.equal(t.speechStartMs, 200);
  assert.equal(t.speechEndMs, r.scenes[0].speechMs);
  assert.deepEqual(t.engine, { voice: "fake:voice", aligner: "fake:engine+order" });
  assert.ok(!fs.existsSync(store.timingFile(audioDirOf(id), "passo-1")), "scenes of a @1 behaviour write no timing");
});

test("CP-05: a manual word survives a recomputation; one whose word changed is reported, not moved", async () => {
  const id = newId();
  const { voice, transcriber } = fakes();
  const script = scriptOf(lineV2());
  await syncScenes(fixture.dir, id, sampleScenes(), { voice, transcriber, script });
  const file = store.timingFile(audioDirOf(id), "abertura");
  const t = JSON.parse(fs.readFileSync(file, "utf8"));
  t.words[4] = { ...t.words[4], t0: 2500, t1: 2900, src: "manual" };
  fs.writeFileSync(file, JSON.stringify(t));
  const again = await syncScenes(fixture.dir, id, sampleScenes(), { voice, transcriber, script });
  const kept = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(kept.words[4], { i: 4, text: "um", t0: 2500, t1: 2900, src: "manual" });
  assert.equal(kept.words[3].src, "whisper");
  assert.equal(again.scenes[0].keptManual, 1);
  assert.equal(again.doc.scenes[0].blocks[0].props.wordTimes[0], 2500, "the caption follows the manual mark");
  const other = scriptOf(lineV2("O Harness pode publicar dois vídeos por dia sem editor."));
  const changed = await syncScenes(fixture.dir, id, sampleScenes(), { voice, transcriber, script: other });
  assert.deepEqual(changed.scenes[0].droppedManual, [4]);
});

test("RF2/CP-04: a script read from @1 keeps the caption behaviour and writes no timing", async () => {
  const id = newId();
  const { voice, transcriber, spoken } = fakes();
  const v1 = { schema: "video-script@1", lines: [{ id: "abertura", text: "um video por dia pra voce postar" }] };
  const r = await syncScenes(fixture.dir, id, sampleScenes(), { voice, transcriber, script: toV2(v1) });
  assert.equal(spoken[0], "um video por dia pra voce postar");
  assert.deepEqual(r.doc.scenes[0].blocks[0].props.wordTimes, [0, 1, 2, 3, 4, 5, 6].map((i) => 200 + i * 500));
  assert.ok(!fs.existsSync(store.timingFile(audioDirOf(id), "abertura")));
});

test("timing store: wave length, pauses and merge rules", () => {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + 32000, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(32000, 40);
  assert.equal(store.wavDurationMs(Buffer.concat([h, Buffer.alloc(32000)])), 1000);
  assert.equal(store.wavDurationMs(Buffer.from("RIFFfake")), null);
  assert.deepEqual(store.pausesOf([{ t0: 0, t1: 400 }, { t0: 500, t1: 900 }, { t0: 1200, t1: 1500 }]), [{ from: 900, to: 1200 }]);
  const fresh = store.buildTiming({ scene: "a", audio: "audio/voice/x.wav", fileMs: null, speechMs: 900, voice: "v", aligner: "w", words: [{ text: "oi", startMs: 0, endMs: 400, source: "match" }, { text: "mundo", startMs: 450, endMs: 900, source: "interpolated" }] });
  assert.equal(fresh.fileMs, 900, "unknown file length falls back to the speech end");
  assert.deepEqual(fresh.words.map((/** @type {any} */ w) => w.src), ["whisper", "forced"]);
  const prev = { ...fresh, words: [{ ...fresh.words[0], t0: 10, t1: 300, src: "manual" }, fresh.words[1]] };
  const merged = store.mergeManual(prev, fresh);
  assert.equal(merged.timing.words[0].t0, 10);
  assert.equal(merged.timing.words[0].src, "manual");
  assert.equal(merged.keptManual, 1);
  assert.equal(store.mergeManual(null, fresh).timing, fresh);
});

test("caption span: the window of the words and the reveal across them", () => {
  const words = [0, 1, 2, 3].map((i) => ({ t0: i * 100, t1: i * 100 + 80 }));
  assert.deepEqual(spanWindow(words, [1, 2]), { startMs: 100, endMs: 280 });
  assert.equal(spanWindow([], [0, 1]), null);
  assert.deepEqual(captionWordTimes(words, [1, 3], 3), [100, 200, 300]);
  assert.deepEqual(captionWordTimes(words, [2, 2], 2), [200, 200]);
  assert.deepEqual(captionWordTimes(words, [0, 99], 1), [0], "a span past the words is clamped");
});
