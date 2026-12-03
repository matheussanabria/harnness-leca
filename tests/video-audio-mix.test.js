// @ts-check
// EP-30.09 RF3 and RF5: mix plan, offline mix, loudness (-16 LUFS +/- 1, true peak <= -1 dB) and exact duration.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeTempDir } = require("./helpers/temp-dir");
const { buildMixPlan, voiceFromStore } = require("../ui/server/services/video-audio-mix-plan.service");
const { renderMix } = require("../ui/server/services/video-audio-mix.service");
const { measureLoudness, integratedLufs } = require("../ui/server/services/video-loudness.service");
const { limit, resample } = require("../ui/server/services/video-audio-pcm.service");
const { recordTiming } = require("../ui/server/services/video-timing-store.service");

const RATE = 48000;
const DOC = { scenes: [
  { id: "a", dur: 1500, sfx: [{ t: 0, cue: "whoosh" }] },
  { id: "b", dur: 2500, sfx: [{ t: 2000, cue: "nope" }, { t: 500, cue: "pop" }] },
  { id: "c", dur: 3000, sfx: [{ t: 2000, cue: "stamp" }] },
] };

/** Mono sine of the given length. @param {number} hz @param {number} amp @param {number} sec */
const sine = (hz, amp, sec, phase = 0) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE + phase));

/** 16-bit mono WAV at 16 kHz with a tone burst, a stand-in for a spoken scene. @param {number} sec */
function toneWav(sec) {
  const rate = 16000;
  const n = Math.round(sec * rate);
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i += 1) data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * Math.sin((Math.PI * i) / n) * 0.5 * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8, "latin1"); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36, "latin1"); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

test("loudness: a full-scale sine reads -3.01 LUFS, and a 12 kHz sine at 45 degrees hides its peak between samples", () => {
  const full = sine(997, 1, 3);
  assert.ok(Math.abs(/** @type {number} */ (integratedLufs(full)) + 3.01) < 0.1, `got ${integratedLufs(full)}`);
  const tp = measureLoudness(sine(12000, 1, 1, Math.PI / 4)); // samples are +-0.707: sample peak -3 dB, true peak about 0 dB
  assert.ok(tp.truePeakDb > -0.4 && tp.truePeakDb <= 0.1, `true peak ${tp.truePeakDb}`);
  assert.equal(integratedLufs(new Float32Array(RATE * 2)), null, "silence has no loudness");
  assert.equal(integratedLufs(sine(997, 0.5, 0.2)), null, "shorter than one 400 ms block");
});

test("loudness: the relative gate ignores a much quieter passage", () => {
  const loud = sine(997, 0.5, 3);
  const both = new Float32Array(RATE * 6);
  both.set(loud);
  both.set(sine(997, 0.5 * 10 ** (-25 / 20), 3), RATE * 3);
  assert.ok(Math.abs(/** @type {number} */ (integratedLufs(both)) - /** @type {number} */ (integratedLufs(loud))) < 0.3);
});

test("limiter: no sample ends above the ceiling and quiet audio is untouched", () => {
  const hot = sine(300, 1.5, 0.5);
  const out = limit(hot, 0.5, 240);
  assert.ok(out.every((v) => Math.abs(v) <= 0.5 + 1e-6));
  const quiet = sine(300, 0.2, 0.2);
  assert.equal(limit(quiet, 0.5, 240), quiet);
  assert.equal(resample(quiet, RATE, RATE), quiet);
  assert.equal(resample(sine(300, 0.2, 1), RATE, 16000).length, 16000);
});

test("RF3: the plan puts each scene sound at its start offset, orders clips and skips unknown cues", () => {
  const plan = buildMixPlan({ doc: DOC, voice: { b: { wav: "b.wav" } } });
  assert.equal(plan.schema, "audio-mix@1");
  assert.equal(plan.durationMs, 7000);
  assert.deepEqual(plan.clips.map((c) => [c.kind, c.scene, c.startMs, c.gainDb]), [
    ["sfx", "a", 0, -6], ["voice", "b", 1500, 0], ["sfx", "b", 2000, -6], ["sfx", "c", 6000, -6],
  ]);
  assert.equal(plan.warnings.length, 1);
  assert.match(plan.warnings[0], /"nope".*skipped/);
  assert.deepEqual(plan.loudness, { targetLufs: -16, truePeakDb: -1 });
  assert.deepEqual(buildMixPlan({ doc: DOC, voice: { b: { wav: "b.wav" } } }), plan, "same input, same plan");
  assert.equal(buildMixPlan({ doc: { scenes: [{ id: "x", dur: 1000 }] } }).warnings.length, 1, "nothing to mix is reported");
});

test("RF3: gains and loudness come from audio-mix@1 when valid, and fall back when not", () => {
  const plan = buildMixPlan({ doc: DOC, voice: { a: { wav: "a.wav" } }, mix: { loudness: { targetLufs: -14, truePeakDb: -2 }, tracks: [{ kind: "sfx", gainDb: -3 }, { kind: "voice", gainDb: 99 }] } });
  assert.deepEqual(plan.loudness, { targetLufs: -14, truePeakDb: -2 });
  assert.equal(plan.clips.find((c) => c.kind === "sfx")?.gainDb, -3);
  assert.equal(plan.clips.find((c) => c.kind === "voice")?.gainDb, 0, "out-of-range gain is ignored");
});

test("CP-02 and CP-05: an effect 2.0 s into scene 3 starts there (40 ms), the mix hits -16 LUFS and -1 dB true peak, and it lasts the video", () => {
  const dir = makeTempDir("audio-mix-");
  const wav = path.join(dir, "v.wav");
  fs.writeFileSync(wav, toneWav(2.5));
  const doc = { scenes: [{ id: "one", dur: 3000 }, { id: "two", dur: 4000 }, { id: "three", dur: 5000, sfx: [{ t: 2000, cue: "stamp" }] }] };
  const plan = buildMixPlan({ doc, voice: { one: { wav } }, durationMs: 12000 });
  const mix = renderMix(plan);
  assert.equal(mix.pcm.length, 12 * RATE, "exactly the video length");
  assert.ok(mix.lufs !== null && Math.abs(mix.lufs + 16) <= 1, `LUFS ${mix.lufs}`);
  assert.ok(mix.truePeakDb <= -1, `true peak ${mix.truePeakDb}`);
  const again = measureLoudness(mix.pcm);
  assert.ok(Math.abs(/** @type {number} */ (again.lufs) - /** @type {number} */ (mix.lufs)) < 1e-9, "the reported measure is of the delivered samples");
  // The stamp is the only sound after 3 s: its first audible sample is at 3000 + 4000 + 2000 = 9000 ms.
  const quiet = mix.pcm.subarray(3 * RATE, 8.9 * RATE).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(quiet < 1e-6, "silence between the voice and the effect");
  const onset = mix.pcm.findIndex((v, i) => i > 8.5 * RATE && Math.abs(v) > 0.01);
  assert.ok(Math.abs((onset / RATE) * 1000 - 9000) <= 40, `onset at ${(onset / RATE) * 1000} ms`);
});

test("RF5: a mix longer than the video is cut and a shorter one is padded with silence; the same plan renders the same samples", () => {
  const doc = { scenes: [{ id: "s", dur: 3000, sfx: [{ t: 2900, cue: "whoosh" }] }] };
  const cut = renderMix(buildMixPlan({ doc, durationMs: 3000 }));
  assert.equal(cut.pcm.length, 3 * RATE);
  const padded = renderMix(buildMixPlan({ doc: { scenes: [{ id: "s", dur: 1000, sfx: [{ t: 0, cue: "click" }] }] }, durationMs: 4000 }));
  assert.equal(padded.pcm.length, 4 * RATE);
  assert.ok(padded.pcm.subarray(2 * RATE).every((v) => v === 0));
  const twice = renderMix(buildMixPlan({ doc, durationMs: 3000 }));
  assert.ok(Buffer.from(cut.pcm.buffer).equals(Buffer.from(twice.pcm.buffer)), "deterministic");
});

test("RF3: an empty plan is silent, and a missing voice file is skipped with a warning", () => {
  const empty = renderMix(buildMixPlan({ doc: { scenes: [{ id: "s", dur: 1000 }] } }));
  assert.equal(empty.silent, true);
  const gone = renderMix(buildMixPlan({ doc: { scenes: [{ id: "s", dur: 1000, sfx: [{ t: 0, cue: "pop" }] }] }, voice: { s: { wav: path.join(makeTempDir("audio-gone-"), "no.wav") } }, durationMs: 1000 }));
  assert.ok(gone.warnings.some((w) => /voice skipped/.test(w)));
});

test("RF3: the voice of a scene is found through its timing@1 file, and a path outside the prototype is ignored", () => {
  const proto = makeTempDir("audio-proto-");
  const audioDir = path.join(proto, "audio", "voice");
  fs.mkdirSync(audioDir, { recursive: true });
  fs.writeFileSync(path.join(audioDir, "abc.wav"), toneWav(1));
  recordTiming(audioDir, { scene: "a", audio: "audio/voice/abc.wav", fileMs: 1000, speechMs: 900, voice: "v", aligner: "x", words: [] });
  recordTiming(audioDir, { scene: "b", audio: "../../../outside.wav", fileMs: 1000, speechMs: 900, voice: "v", aligner: "x", words: [] });
  const found = voiceFromStore(proto, { scenes: [{ id: "a" }, { id: "b" }, { id: "c" }] });
  assert.deepEqual(Object.keys(found), ["a"]);
});
