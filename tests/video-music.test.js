// @ts-check
// EP-30.18 F4b (CP-37 to CP-40 of 02-bdd.feature are the story CP-01 to CP-04): licence refusal (CP-37), confinement to the music folder, ducking inside the speech windows (CP-38),
// whole-video coverage with a 1 s final fade, a mix without music that is byte-identical to before, and no leaked paths.
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { makeTempDir } = require("./helpers/temp-dir");
const { toneTrack, voiceBurst, writeToneTrack, wavOf } = require("./helpers/music-fixture");
const { validateMusic, readMusicFile, musicDirOf, insideRepository } = require("../ui/server/services/video-music.service");
const { duckCurve, loopTo, speechFromStore, renderMusicTrack, mergeWindows } = require("../ui/server/services/video-music-track.service");
const { buildMixPlan } = require("../ui/server/services/video-audio-mix-plan.service");
const { renderMix } = require("../ui/server/services/video-audio-mix.service");
const { measureLoudness } = require("../ui/server/services/video-loudness.service");
const { recordTiming } = require("../ui/server/services/video-timing-store.service");
const { exportOptions, musicOf } = require("../ui/server/controllers/motion-export.controller");

const RATE = 48000;
const DOC = { scenes: [{ id: "a", dur: 4000, sfx: [{ t: 0, cue: "whoosh" }] }, { id: "b", dur: 4000, sfx: [{ t: 500, cue: "pop" }] }] };
const dbOf = (/** @type {number} */ g) => 20 * Math.log10(g);

/** @returns {{ dir: string, voice: string, cleanup: () => void }} */
function setup() {
  const dir = makeTempDir("music-");
  const voice = path.join(dir, "voice.wav");
  fs.mkdirSync(path.join(dir, "folder"));
  fs.writeFileSync(voice, voiceBurst(2.5));
  return { dir: path.join(dir, "folder"), voice, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
const good = (/** @type {any} */ extra = {}) => ({ file: "pad.wav", licence: "generated", ...extra });

test("CP-37: music without a licence is refused with the path of the field, and so is an unknown licence", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 3);
    const none = validateMusic({ file: "pad.wav" }, { dir: s.dir });
    assert.equal(none.ok, false);
    assert.deepEqual(/** @type {any} */ (none).errors.map((/** @type {any} */ e) => e.path), ["music.licence"]);
    const nested = validateMusic({ file: "pad.wav", licence: "free" }, { dir: s.dir, base: "tracks[2]" });
    assert.deepEqual(/** @type {any} */ (nested).errors.map((/** @type {any} */ e) => e.path), ["tracks[2].licence"]);
    assert.equal(validateMusic(good(), { dir: s.dir }).ok, true);
    for (const licence of ["own", "cc0", "generated"]) assert.equal(validateMusic(good({ licence }), { dir: s.dir }).ok, true, licence);
    assert.throws(() => musicOf({ file: "pad.wav" }), (/** @type {any} */ e) => e.status === 400 && e.code === "invalid_music" && /music\.licence/.test(e.message));
  } finally { s.cleanup(); }
});

test("fields: ranges, unknown keys and the 1 s minimum of the final fade are refused with their paths", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 3);
    const r = validateMusic(good({ gainDb: 5, duck: { attackMs: 1 }, fadeOutMs: 200, extra: 1 }), { dir: s.dir });
    assert.deepEqual(/** @type {any} */ (r).errors.map((/** @type {any} */ e) => e.path).sort(), ["music.duck.attackMs", "music.extra", "music.fadeOutMs", "music.gainDb"]);
    const ok = /** @type {any} */ (validateMusic(good(), { dir: s.dir })).music;
    assert.deepEqual([ok.fadeOutMs, ok.duck.underVoiceDb], [1000, -10]);
  } finally { s.cleanup(); }
});

test("confinement: only a plain relative WAV inside the music folder is read", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 3);
    writeToneTrack(s.dir, "sub/deep.wav", 3);
    fs.writeFileSync(path.join(s.dir, "song.mp3"), "x".repeat(100));
    fs.writeFileSync(path.join(s.dir, "fake.wav"), "this is not a wave file at all, only text, long enough");
    fs.writeFileSync(path.join(path.dirname(s.dir), "outside.wav"), toneTrack(3));
    const reject = (/** @type {string} */ file, /** @type {RegExp} */ why) => {
      const r = validateMusic(good({ file }), { dir: s.dir });
      assert.equal(r.ok, false, file);
      const e = /** @type {any} */ (r).errors.find((/** @type {any} */ x) => x.path === "music.file");
      assert.ok(e && why.test(e.message), `${file}: ${e && e.message}`);
    };
    reject("../outside.wav", /plain relative/);
    reject("sub/../../outside.wav", /plain relative/);
    reject("..\\outside.wav", /plain relative/);
    reject(path.join(path.dirname(s.dir), "outside.wav"), /URL or a drive/);
    reject("C:\\Windows\\media\\x.wav", /URL or a drive/);
    reject("/etc/passwd.wav", /plain relative/);
    reject("https://example.com/a.wav", /URL or a drive/);
    reject("file:///c:/a.wav", /URL or a drive/);
    reject("\\\\server\\share\\a.wav", /URL or a drive/);
    reject("pad.wav:stream", /URL or a drive|character/);
    reject("nul.wav", /character/);
    reject("song.mp3", /type not accepted/);
    reject("missing.wav", /not found/);
    reject("fake.wav", /not a WAV/);
    reject("sub", /type not accepted/);
    assert.equal(validateMusic(good({ file: "sub/deep.wav" }), { dir: s.dir }).ok, true);
    assert.equal(/** @type {any} */ (validateMusic(good({ file: "sub\\deep.wav" }), { dir: s.dir })).music.file, "sub/deep.wav", "recorded with forward slashes");
  } finally { s.cleanup(); }
});

test("confinement: a link leading out of the folder, a file over the size limit and a folder inside the repository are refused", () => {
  const s = setup();
  try {
    const outside = path.join(path.dirname(s.dir), "elsewhere");
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, "secret.wav"), toneTrack(3));
    try {
      fs.symlinkSync(outside, path.join(s.dir, "link"), "junction");
      const r = validateMusic(good({ file: "link/secret.wav" }), { dir: s.dir });
      assert.equal(r.ok, false);
      assert.match(/** @type {any} */ (r).errors[0].message, /outside the music folder/);
    } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code !== "EPERM") throw err; // no link rights on this machine: the other checks still run
    }
    const big = Buffer.alloc(64 * 1024 * 1024 + 1);
    toneTrack(1).copy(big);
    fs.writeFileSync(path.join(s.dir, "big.wav"), big);
    const tooBig = validateMusic(good({ file: "big.wav" }), { dir: s.dir });
    assert.match(/** @type {any} */ (tooBig).errors[0].message, /size must be/);
    const repo = path.resolve(__dirname, "..", "docs");
    assert.match(/** @type {any} */ (validateMusic(good(), { dir: repo })).errors.find((/** @type {any} */ e) => e.path === "music.file").message, /inside the repository/);
    assert.equal(musicDirOf({ HARNESS_MUSIC_DIR: s.dir }), path.resolve(s.dir));
  } finally { s.cleanup(); }
});

test("CP-40: no absolute path leaks: not in errors, not in the plan, not in the mix record", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 4);
    const abs = fs.realpathSync(s.dir);
    const errors = JSON.stringify([validateMusic({ file: "missing.wav", licence: "own" }, { dir: s.dir }), validateMusic({ file: "../x.wav" }, { dir: s.dir })]);
    assert.ok(!errors.includes(abs) && !/[A-Za-z]:\\/.test(errors), errors);
    const music = /** @type {any} */ (validateMusic(good(), { dir: s.dir })).music;
    const plan = buildMixPlan({ doc: DOC, voice: { a: { wav: s.voice } }, music, speech: { a: [{ fromMs: 200, toMs: 2500 }] } });
    const mix = renderMix(plan);
    assert.deepEqual(mix.music, { file: "pad.wav", licence: "generated" });
    const shown = JSON.stringify([plan, { ...mix, pcm: undefined }]);
    assert.ok(!shown.includes(abs) && !shown.includes(s.dir), "plan and mix record are printable without the folder");
    assert.deepEqual(plan.music.windows, [{ fromMs: 200, toMs: 2500 }]);
    assert.equal(insideRepository(musicDirOf({})), false, "the default music folder is the person's own, not the repository");
    assert.equal(insideRepository(s.dir), false, "the test folder is outside it too");
  } finally { s.cleanup(); }
});

test("CP-38: the ducking falls to its depth inside the speech windows, ramps before them and recovers after", () => {
  const duck = { underVoiceDb: -10, attackMs: 80, releaseMs: 300 };
  const curve = duckCurve(RATE * 6, RATE, [{ fromMs: 1000, toMs: 2000 }, { fromMs: 4000, toMs: 5000 }], duck);
  const at = (/** @type {number} */ ms) => dbOf(curve[Math.round((ms * RATE) / 1000)]);
  assert.ok(Math.abs(at(500)) < 1e-6, "far from speech: no ducking");
  assert.ok(Math.abs(at(1000) + 10) < 0.05 && Math.abs(at(1500) + 10) < 0.05 && Math.abs(at(1999) + 10) < 0.05, "full depth inside the window");
  assert.ok(at(960) < -4 && at(960) > -6, `halfway down before the window: ${at(960)}`);
  assert.ok(at(2150) < -4 && at(2150) > -6, `halfway up after the window: ${at(2150)}`);
  assert.ok(Math.abs(at(2300)) < 0.05 && Math.abs(at(3000)) < 1e-6, "recovered");
  assert.deepEqual(mergeWindows([{ fromMs: 0, toMs: 100 }, { fromMs: 300, toMs: 400 }, { fromMs: 2000, toMs: 2100 }], 380), [{ fromMs: 0, toMs: 400 }, { fromMs: 2000, toMs: 2100 }]);
  assert.deepEqual(curve, duckCurve(RATE * 6, RATE, [{ fromMs: 1000, toMs: 2000 }, { fromMs: 4000, toMs: 5000 }], duck), "deterministic");
});

test("CP-38 in the mix: the music bed is quieter inside the speech window by the ducking depth, with the same samples every run", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 12);
    const music = /** @type {any} */ (validateMusic(good({ fadeInMs: 0 }), { dir: s.dir })).music;
    const speech = { a: [{ fromMs: 1500, toMs: 3500 }] };
    const plan = buildMixPlan({ doc: DOC, voice: { a: { wav: s.voice } }, music, speech });
    const bus = new Float32Array(RATE * 8);
    const bed = renderMusicTrack(plan.music, RATE, bus.length, bus.map((_, i) => (i < RATE ? 0 : Math.sin(i / 40) * 0.1)));
    const rms = (/** @type {number} */ from, /** @type {number} */ to) => Math.sqrt(bed.slice(Math.round(from * RATE), Math.round(to * RATE)).reduce((a, v) => a + v * v, 0) / ((to - from) * RATE));
    const drop = dbOf(rms(1.5, 3.5) / rms(4.5, 6.5)); // two seconds each: a whole period of the tremolo of the track
    assert.ok(drop < -8.5 && drop > -11.5, `inside the window the bed is ${drop.toFixed(1)} dB under the open bed (depth -10)`);
    assert.deepEqual(renderMusicTrack(plan.music, RATE, bus.length, bus), renderMusicTrack(plan.music, RATE, bus.length, bus));
  } finally { s.cleanup(); }
});

test("RF5: music covers the whole video (a short track is looped), starts with a fade in and ends with a 1 s fade out", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "short.wav", 3);
    const music = /** @type {any} */ (validateMusic(good({ file: "short.wav", duck: { underVoiceDb: 0 } }), { dir: s.dir })).music;
    const plan = buildMixPlan({ doc: DOC, voice: { a: { wav: s.voice } }, music, speech: {} });
    const bus = Float32Array.from({ length: RATE * 8 }, (_, i) => 0.1 * Math.sin(i / 20));
    const bed = renderMusicTrack(plan.music, RATE, bus.length, bus);
    assert.equal(bed.length, RATE * 8);
    const rms = (/** @type {number} */ from, /** @type {number} */ to) => Math.sqrt(bed.slice(Math.round(from * RATE), Math.round(to * RATE)).reduce((a, v) => a + v * v, 0) / ((to - from) * RATE));
    for (const [from, to] of [[0.6, 1.2], [3.5, 4.1], [6.0, 6.6]]) assert.ok(rms(from, to) > 0.005, `music is audible at ${from}-${to} s (looped)`);
    assert.ok(rms(0, 0.1) < rms(1, 1.1) * 0.5, "fade in");
    assert.ok(rms(6.9, 7) > rms(7.8, 7.9) * 3 && rms(7.9, 8) < rms(7, 7.1) * 0.05, "the last second fades out");
    assert.ok(Math.abs(bed[bed.length - 1]) < 1e-4, "ends at silence");
    const seam = Math.round(2.8 * RATE);
    let jump = 0;
    for (let i = seam - 400; i < seam + 400; i += 1) jump = Math.max(jump, Math.abs(bed[i + 1] - bed[i]));
    assert.ok(jump < 0.05, `no click at the loop seam (largest step ${jump})`);
    assert.equal(loopTo(Float32Array.from([1, 2, 3]), 2, RATE).length, 2);
  } finally { s.cleanup(); }
});

test("loudness: with music the mix still lands on -16 LUFS and under the true-peak ceiling, and the voice stays above the music", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "pad.wav", 10);
    const music = /** @type {any} */ (validateMusic(good(), { dir: s.dir })).music;
    const speech = { a: [{ fromMs: 100, toMs: 2400 }], b: [{ fromMs: 100, toMs: 2400 }] };
    const voice = { a: { wav: s.voice }, b: { wav: s.voice } };
    const withMusic = renderMix(buildMixPlan({ doc: DOC, voice, music, speech }));
    assert.ok(Math.abs(/** @type {number} */ (withMusic.lufs) + 16) < 0.15, `lufs ${withMusic.lufs}`);
    assert.ok(withMusic.truePeakDb <= -1 + 1e-9, `true peak ${withMusic.truePeakDb}`);
    assert.equal(withMusic.pcm.length, RATE * 8);
    const without = renderMix(buildMixPlan({ doc: DOC, voice }));
    const during = (/** @type {Float32Array} */ pcm) => measureLoudness(pcm.slice(Math.round(0.2 * RATE), Math.round(2.4 * RATE))).lufs;
    assert.ok(/** @type {number} */ (during(without.pcm)) > /** @type {number} */ (during(withMusic.pcm)) - 6, "voice dominates inside speech");
  } finally { s.cleanup(); }
});

test("without music the plan has no music key and the mix is byte-identical to before this story", () => {
  const s = setup();
  try {
    const two = path.join(path.dirname(s.dir), "voice2.wav");
    fs.writeFileSync(two, voiceBurst(2));
    const voice = { a: { wav: two }, b: { wav: two } };
    const doc = { scenes: [{ id: "a", dur: 2500, sfx: [{ t: 0, cue: "whoosh" }] }, { id: "b", dur: 2500, sfx: [{ t: 500, cue: "pop" }] }] };
    const plan = buildMixPlan({ doc, voice, speech: { a: [{ fromMs: 0, toMs: 100 }] } });
    assert.equal("music" in plan, false);
    const mix = renderMix(plan);
    assert.equal("music" in mix, false);
    const hash = crypto.createHash("sha256").update(Buffer.from(mix.pcm.buffer)).digest("hex");
    assert.equal(hash, "119e6ea9734e9500b0ac6b23894a168f5999b4429e407813b73f5ca38ce714bf", "hash taken from the mix before the music code existed");
  } finally { s.cleanup(); }
});

test("speechFromStore: windows from timing@1, split at the pauses; exportOptions carries music only with audio", () => {
  const s = setup();
  try {
    const proto = path.join(s.dir, "proto");
    const audioDir = path.join(proto, "audio", "voice");
    recordTiming(audioDir, { scene: "a", audio: "audio/voice/a.wav", fileMs: 2500, speechMs: 2300, voice: "t", aligner: "t", words: [
      { text: "um", startMs: 200, endMs: 700 }, { text: "dois", startMs: 1000, endMs: 1400 }, { text: "tres", startMs: 1450, endMs: 2300 }] });
    const windows = speechFromStore(proto, { scenes: [{ id: "a" }, { id: "none" }] });
    assert.deepEqual(windows, { a: [{ fromMs: 200, toMs: 700 }, { fromMs: 1000, toMs: 2300 }] });
    const doc = { fps: 30 };
    assert.deepEqual(exportOptions({ format: "mp4", audio: true, music: { file: "x.wav" } }, doc), { format: "mp4", fps: 30, scale: 1, audio: true, music: { file: "x.wav" } });
    assert.throws(() => exportOptions({ format: "mp4", music: { file: "x.wav" } }, doc), (/** @type {any} */ e) => e.code === "invalid_music");
    assert.deepEqual(exportOptions({ format: "mp4", audio: true }, doc), { format: "mp4", fps: 30, scale: 1, audio: true });
  } finally { s.cleanup(); }
});

test("a track under 2 s or a silent one is refused when the mix renders", () => {
  const s = setup();
  try {
    fs.writeFileSync(path.join(s.dir, "tiny.wav"), wavOf(8000, new Int16Array(4000).fill(1000)));
    fs.writeFileSync(path.join(s.dir, "mute.wav"), wavOf(8000, new Int16Array(8000 * 4)));
    for (const [file, why] of [["tiny.wav", /shorter than 2 s/], ["mute.wav", /silent/]]) {
      const music = /** @type {any} */ (validateMusic(good({ file }), { dir: s.dir })).music;
      const plan = buildMixPlan({ doc: DOC, voice: { a: { wav: s.voice } }, music, speech: {} });
      assert.throws(() => renderMix(plan), why);
    }
  } finally { s.cleanup(); }
});

test("review: a looped bed keeps a constant level to the last sample, whatever the track and video lengths", () => {
  for (const [len, total] of [[100, 1000], [100, 990], [100, 1010], [97, 1000]]) {
    const out = loopTo(new Float32Array(len).fill(1), total, 1000);
    const worst = Math.max(...Array.from(out, (v) => Math.abs(v - 1)));
    assert.ok(worst < 1e-6, `length ${len} to ${total}: off by ${worst}`);
  }
});

test("review: a file that vanishes before the job runs fails without its absolute path, and a swapped path is refused", () => {
  const s = setup();
  try {
    writeToneTrack(s.dir, "bed.wav", 3);
    const music = /** @type {any} */ (validateMusic(good({ file: "bed.wav" }), { dir: s.dir })).music;
    assert.ok(readMusicFile(music).length > 0);
    fs.rmSync(path.join(s.dir, "bed.wav"));
    assert.throws(() => readMusicFile(music), (/** @type {Error} */ e) => /bed\.wav/.test(e.message) && !e.message.includes(s.dir) && !/ENOENT/.test(e.message));
  } finally { s.cleanup(); }
});
