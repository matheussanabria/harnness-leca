// @ts-check
// EP-30.08: captions timed word by word to the voice. Alignment and caching run with a fake voice and transcriber;
// one test uses the real local voice and transcription and is skipped where they are not available.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { sampleScenes } = require("./helpers/video-scenes-sample");
const { alignWords, scriptWords } = require("../ui/server/services/video-words-align.service");
const { syncScenes, syncAndSave, createLocalTranscriber, captionOf } = require("../ui/server/services/video-scenes-timing.service");
const { speechOnsetMs, speechSpanMs } = require("../ui/server/services/video-audio-onset.service");
const { createVoice } = require("../ui/server/services/video-voice.service");
const { saveVideoScenes, readVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { validateScenes } = require("../ui/server/services/video-scenes-schema.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());
let n = 0;
const newId = () => `tim-${++n}`;

/** A fake voice and transcriber: every word lasts `wordMs`, speech starts at `leadMs`. They count their calls. */
function fakes(wordMs = 500, leadMs = 200) {
  const calls = { speak: 0, transcribe: 0 };
  const voice = { id: "fake:voice", async speak(/** @type {string} */ _t, /** @type {string} */ out) { calls.speak += 1; fs.writeFileSync(out, "RIFFfake"); } };
  let lastText = "";
  const wrapped = { ...voice, async speak(/** @type {string} */ t, /** @type {string} */ out) { lastText = t; return voice.speak(t, out); } };
  const transcriber = {
    id: "fake:engine",
    async transcribe() {
      calls.transcribe += 1;
      return scriptWords(lastText).map((w, i) => ({ text: w, startMs: leadMs + i * wordMs, endMs: leadMs + (i + 1) * wordMs - 40 }));
    },
  };
  return { voice: wrapped, transcriber, calls };
}

test("alignWords: exact words keep the heard times", () => {
  const heard = [{ text: "um", startMs: 100, endMs: 300 }, { text: "video", startMs: 300, endMs: 700 }, { text: "novo", startMs: 700, endMs: 1100 }];
  const out = alignWords(["um", "video", "novo"], heard);
  assert.deepEqual(out.map((w) => [w.startMs, w.endMs, w.source]), [[100, 300, "match"], [300, 700, "match"], [700, 1100, "match"]]);
});

test("alignWords: accents and case do not matter, a misheard word still takes its slot", () => {
  const heard = [{ text: "Volt", startMs: 0, endMs: 400 }, { text: "pede", startMs: 400, endMs: 900 }];
  const out = alignWords(["Você", "pede"], heard);
  assert.deepEqual(out.map((w) => [w.startMs, w.source]), [[0, "substitute"], [400, "match"]]);
});

test("alignWords: a word the engine missed is interpolated", () => {
  const heard = [{ text: "a", startMs: 0, endMs: 200 }, { text: "c", startMs: 800, endMs: 1000 }];
  const out = alignWords(["a", "b", "c"], heard);
  assert.equal(out[1].source, "interpolated");
  assert.ok(out[1].startMs >= 200 && out[1].startMs <= 800);
  assert.deepEqual([out[0].startMs, out[2].startMs], [0, 800]);
});

test("alignWords: an extra heard word is ignored and starts never go back", () => {
  const heard = [{ text: "a", startMs: 0, endMs: 200 }, { text: "b", startMs: 200, endMs: 400 }, { text: "ruido", startMs: 400, endMs: 500 }, { text: "c", startMs: 500, endMs: 900 }];
  const out = alignWords(["a", "b", "c"], heard);
  assert.deepEqual(out.map((w) => [w.startMs, w.source]), [[0, "match"], [200, "match"], [500, "match"]]);
});

test("speechOnsetMs: finds where the sound starts, and says nothing for silence", () => {
  const rate = 16000;
  const pcm = Buffer.alloc(rate * 2); // 1 s
  for (let i = Math.round(rate * 0.25); i < Math.round(rate * 0.6); i += 1) pcm.writeInt16LE(Math.round(Math.sin(i / 8) * 9000), i * 2);
  const wav = (/** @type {Buffer} */ data) => { const h = Buffer.alloc(44); h.write("RIFF", 0); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40); return Buffer.concat([h, data]); };
  const onset = speechOnsetMs(wav(pcm));
  assert.ok(onset !== null && Math.abs(onset - 250) <= 10, String(onset));
  assert.equal(speechOnsetMs(wav(Buffer.alloc(rate * 2))), null);
  assert.equal(speechOnsetMs(Buffer.from("not a wav")), null);
});

test("CP-30: each caption word gets the heard start, and the scene lasts the speech plus the gap", async () => {
  const { voice, transcriber } = fakes(500, 200);
  const doc = sampleScenes();
  const r = await syncScenes(fixture.dir, newId(), doc, { voice, transcriber });
  assert.equal(r.ok, true);
  const first = r.doc.scenes[0];
  const cap = captionOf(first);
  assert.ok(cap);
  const words = scriptWords(cap.text);
  assert.deepEqual(cap.block.props.wordTimes, words.map((_, i) => 200 + i * 500));
  assert.equal(first.dur, Math.ceil((200 + words.length * 500 - 40 + 300) / 100) * 100);
  assert.equal(validateScenes(r.doc).ok, true, JSON.stringify(validateScenes(r.doc).errors));
  assert.equal(doc.scenes[0].dur, 3000, "the input document is not changed");
});

test("CP-31: unchanged text reuses the audio and the times; changed text speaks again", async () => {
  const id = newId();
  const { voice, transcriber, calls } = fakes();
  const doc = sampleScenes();
  const captions = doc.scenes.filter((s) => captionOf(s)).length;
  await syncScenes(fixture.dir, id, doc, { voice, transcriber });
  assert.equal(calls.speak, captions);
  const again = await syncScenes(fixture.dir, id, doc, { voice, transcriber });
  assert.equal(calls.speak, captions, "nothing was spoken again");
  assert.ok(again.scenes.filter((s) => s.spoken).every((s) => s.cached));
  /** @type {any} */ (doc.scenes[0].blocks[0]).props.text = "outro texto agora";
  await syncScenes(fixture.dir, id, doc, { voice, transcriber });
  assert.equal(calls.speak, captions + 1, "only the changed scene was spoken");
});

test("CP-32: a script that speaks 70 s is refused with the overflow and nothing is written", async () => {
  const id = newId();
  const long = { ...sampleScenes(), scenes: Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, dur: 5000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "uma duas tres quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezesseis" } }] })) };
  saveVideoScenes(fixture.dir, id, sampleScenes(), { rev: null });
  const before = readVideoScenes(fixture.dir, id);
  const { voice, transcriber } = fakes(700, 0);
  const r = await syncScenes(fixture.dir, id, long, { voice, transcriber });
  assert.equal(r.ok, false);
  assert.equal(r.error?.code, "total_too_long");
  assert.match(r.error?.message || "", /above the 60000 ms limit by 20000 ms/);
  assert.match(r.error?.message || "", /Nothing was written/);
  const refused = await syncAndSave(fixture.dir, id, { voice, transcriber });
  assert.equal(refused.ok, true, "the stored 26 s video still fits");
  assert.equal(readVideoScenes(fixture.dir, id)?.rev === before?.rev, false, "a video that fits is saved");
});

test("syncAndSave stores the timed video, recompiles it, and refuses when there is no video", async () => {
  const id = newId();
  const { voice, transcriber } = fakes(400, 100);
  const none = await syncAndSave(fixture.dir, id, { voice, transcriber });
  assert.equal(none.ok, false);
  assert.equal(none.error?.code, "no_video");
  saveVideoScenes(fixture.dir, id, sampleScenes(), { rev: null });
  const done = await syncAndSave(fixture.dir, id, { voice, transcriber });
  assert.equal(done.ok, true);
  const stored = /** @type {any} */ (readVideoScenes(fixture.dir, id)).doc;
  assert.ok(Array.isArray(captionOf(stored.scenes[0])?.block.props.wordTimes));
  const motion = JSON.parse(fs.readFileSync(path.join(fixture.dir, "design", "prototypes", id, "screens", "video.motion.json"), "utf8"));
  assert.equal(motion.duration, stored.scenes.reduce((/** @type {number} */ t, /** @type {any} */ s) => t + s.dur, 0));
});

test("the voice adapter refuses other systems and bad text without running anything", async () => {
  let ran = false;
  const voice = createVoice({ engine: "sapi", platform: "linux", run: /** @type {any} */ (() => { ran = true; }) });
  await assert.rejects(voice.speak("oi", "x.wav"), (e) => /** @type {any} */ (e).code === "voice_unavailable");
  const win = createVoice({ engine: "sapi", platform: "win32", run: /** @type {any} */ (() => { ran = true; }) });
  await assert.rejects(win.speak("", "x.wav"), (e) => /** @type {any} */ (e).code === "text_invalid");
  await assert.rejects(win.speak("a".repeat(601), "x.wav"), (e) => /** @type {any} */ (e).code === "text_invalid");
  assert.equal(ran, false);
});

test("CP-30 (real voice): 8 spoken words enter near the moment they are heard", async (t) => {
  const transcriber = createLocalTranscriber();
  if (process.platform !== "win32" || !require("../ui/server/services/video-transcribe-engine.service").resolveLocalEngine()) return t.skip("no local voice or transcription engine");
  const id = newId();
  const doc = { ...sampleScenes(), scenes: [{ id: "fala", dur: 5000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "voce pede e o agente cria o video" } }] }] };
  const r = await syncScenes(fixture.dir, id, doc, { voice: createVoice(), transcriber });
  assert.equal(r.ok, true);
  const times = /** @type {number[]} */ (captionOf(r.doc.scenes[0])?.block.props.wordTimes);
  assert.equal(times.length, 8);
  assert.ok(times.every((x, i) => i === 0 || x >= times[i - 1]));
  // Ground truth for the first word: where the audio first rises above silence.
  const wav = fs.readFileSync(r.scenes[0].wav);
  const dataAt = wav.indexOf("data") + 8;
  let onsetMs = 0;
  for (let i = dataAt; i + 1 < wav.length; i += 2) if (Math.abs(wav.readInt16LE(i)) > 800) { onsetMs = ((i - dataAt) / 2 / 16000) * 1000; break; }
  const drift = Math.abs(times[0] - onsetMs);
  assert.ok(drift <= 80, `first word at ${times[0]} ms, audio onset at ${Math.round(onsetMs)} ms (drift ${Math.round(drift)} ms)`);
  const total = (wav.length - dataAt) / 2 / 16000 * 1000;
  const span = speechSpanMs(wav);
  assert.ok(span && r.scenes[0].speechMs >= span.endMs, `the scene would cut the voice: speech end ${r.scenes[0].speechMs} ms, sound ends at ${span?.endMs} ms`);
  assert.ok(r.scenes[0].speechMs <= total, "the speech end is inside the audio");
  if (process.env.HARNESS_TIMING_REPORT) fs.writeFileSync(process.env.HARNESS_TIMING_REPORT, JSON.stringify({ times, onsetMs, driftMs: drift, speechMs: r.scenes[0].speechMs, audioMs: total }, null, 2));
});

test("CP-33: a short speech never makes a scene shorter than its blocks need", async () => {
  const { voice, transcriber } = fakes(100, 0); // very fast speech: 1 s scenes by speech alone
  const doc = sampleScenes();
  const r = await syncScenes(fixture.dir, newId(), doc, { voice, transcriber });
  assert.equal(r.ok, true);
  const typed = r.scenes.find((s) => s.id === "passo-3");
  assert.ok(typed.grownForBlocks, "the scene with the typed prompt was lengthened");
  assert.ok(typed.dur > typed.speechMs + 300, `passo-3 lasts ${typed.dur} ms for ${typed.speechMs} ms of speech`);
  const compiled = require("../ui/server/services/video-scenes-compile.service").compileScenes(r.doc);
  assert.equal(compiled.ok, true, JSON.stringify(compiled.errors));
  assert.deepEqual(compiled.warnings.filter((w) => w.code === "block_does_not_fit"), [], "every block finishes inside its scene");
});
