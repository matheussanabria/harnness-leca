// @ts-check
// EP-30.26 (phase D of the video Atelier): volumes, muted voices, sound effects and music saved with the video, and the mix
// the export and the preview are built from.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { initPrototype, getPrototypesBaseDir } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript } = require("../ui/server/services/video-script.service");
const { saveVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { readEditable, editScene } = require("../ui/server/services/video-scene-edit.service");
const { readAudio } = require("../ui/server/services/video-audio-read.service");
const { saveSettings, readSettings, AudioSettingsError } = require("../ui/server/services/video-audio-settings.service");
const { audioSourceOf, renderPreview, savedMusicOf } = require("../ui/server/services/video-audio-source.service");
const { encodeWav16 } = require("../ui/server/services/video-audio-wav.service");
const { parseWav } = require("../ui/server/services/video-audio-pcm.service");

const fixture = createProjectFixture();
fixture.activate();
const musicDir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-music-"));
const before = process.env.HARNESS_MUSIC_DIR;
process.env.HARNESS_MUSIC_DIR = musicDir;
test.after(() => { fixture.cleanup(); fs.rmSync(musicDir, { recursive: true, force: true }); if (before === undefined) delete process.env.HARNESS_MUSIC_DIR; else process.env.HARNESS_MUSIC_DIR = before; });
let n = 0;

const LINES = [
  { id: "a", intent: "hook", narration: "Veja pelo método 5W2H.", screen: [{ text: "Uma skill com instruções", span: [0, 3], role: "focal" }] },
  { id: "b", intent: "emphasize", narration: "Cada pergunta vira um passo.", screen: [{ text: "Cada pergunta vira um passo", span: [0, 4], role: "focal" }] },
];
/** @returns {string} a two-scene video of 6 s each, with no narration recorded */
function video() {
  const id = `aud-${++n}`;
  initPrototype(fixture.dir, id, "Áudio");
  proposeScript(fixture.dir, id, "Vídeo", LINES);
  approveScript(fixture.dir, id, { by: "chat" });
  saveVideoScenes(fixture.dir, id, { schema: "video-scenes@2", title: "T", format: "9:16", fps: 30, style: "editorial", script_hash: readScript(fixture.dir, id).hash,
    scenes: LINES.map((l) => ({ id: l.id, intent: l.intent, layout: "illustrated", background: "bg-a", dur: 6000, blocks: [{ type: "headline", role: "focal", slot: "lead", screen: 0 }] })) }, { rev: null });
  return id;
}
const protoDir = (/** @type {string} */ id) => path.join(getPrototypesBaseDir(fixture.dir), id);
const ids = ["a", "b"];
/** @param {string} id @param {any} changes @param {string} [sceneId] */
const change = (id, changes, sceneId = "a") => editScene(fixture.dir, id, { rev: readEditable(fixture.dir, id).rev, sceneId, changes, by: "Ana" });
/** @param {() => unknown} fn @param {string} code */
const refused = (fn, code) => assert.throws(fn, (/** @type {any} */ e) => e.code === code, `expected ${code}`);
const writeMusic = (name = "trilha.wav") => fs.writeFileSync(path.join(musicDir, name), encodeWav16(Float32Array.from({ length: 48000 * 2 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / 48000)), 48000));

test("CP-01: the volumes saved reach the mix plan of the export", () => {
  const id = video();
  assert.deepEqual(audioSourceOf(fixture.dir, id, "video").mix.tracks, [{ kind: "voice", gainDb: 0 }, { kind: "sfx", gainDb: -6 }]);
  saveSettings(protoDir(id), { gains: { voice: -6, sfx: -12 } }, ids);
  assert.deepEqual(audioSourceOf(fixture.dir, id, "video").mix.tracks, [{ kind: "voice", gainDb: -6 }, { kind: "sfx", gainDb: -12 }]);
});

test("CP-02: a volume out of range names the field and writes nothing", () => {
  const id = video();
  saveSettings(protoDir(id), { gains: { voice: -3 } }, ids);
  assert.throws(() => saveSettings(protoDir(id), { gains: { voice: 20 }, duck: -30 }, ids), (/** @type {any} */ e) => e instanceof AudioSettingsError && e.fields.map((/** @type {any} */ f) => f.path).join() === "gains.voice,duck");
  assert.equal(readSettings(protoDir(id)).gains.voice, -3);
});

test("CP-03: an effect added at 1.2 s is stored in the scene and placed at that time in the audio panel", () => {
  const id = video();
  change(id, { sfx: [{ name: "pop", at: 1200 }] });
  const scene = readAudio(fixture.dir, id).scenes[0];
  assert.deepEqual(scene.sfx, [{ name: "pop", at: 1200, t: 1200 }]);
  assert.equal(readAudio(fixture.dir, id).scenes[1].start, 6000);
  const wav = parseWav(renderPreview(fixture.dir, id).wav);
  assert.equal(Math.round((wav.samples.length / wav.rate) * 1000), 12000);
});

test("CP-04: an effect with no place to fall, an unknown sound or a time outside the scene is refused and nothing is written", () => {
  const id = video();
  const rev = readEditable(fixture.dir, id).rev;
  refused(() => change(id, { sfx: [{ name: "pop", at: "word:3" }] }), "sfx_anchor_unplaceable");
  refused(() => change(id, { sfx: [{ name: "pop", at: 7000 }] }), "sfx_time_invalid");
  refused(() => change(id, { sfx: [{ name: "explosao", at: 100 }] }), "sfx_unknown");
  assert.equal(readEditable(fixture.dir, id).rev, rev);
});

test("CP-05: music without a licence is refused; with one it enters the mix and the saved gain and duck", () => {
  const id = video();
  writeMusic();
  assert.throws(() => saveSettings(protoDir(id), { music: { file: "trilha.wav" } }, ids), (/** @type {any} */ e) => e.fields.some((/** @type {any} */ f) => f.path === "music.licence"));
  assert.equal(savedMusicOf(fixture.dir, id), undefined);
  saveSettings(protoDir(id), { music: { file: "trilha.wav", licence: "own" }, gains: { music: -14 }, duck: -8 }, ids);
  const track = savedMusicOf(fixture.dir, id);
  assert.deepEqual([track.gainDb, track.duck.underVoiceDb, track.licence], [-14, -8, "own"]);
  change(id, { sfx: [{ name: "click", at: 500 }] });
  assert.equal(renderPreview(fixture.dir, id).music.file, "trilha.wav");
  saveSettings(protoDir(id), { music: null }, ids);
  assert.equal(savedMusicOf(fixture.dir, id), undefined);
});

test("CP-06: the preview is a WAV as long as the video, at the target loudness", () => {
  const id = video();
  change(id, { sfx: [{ name: "pop", at: 300 }, { name: "whoosh", at: 6000 }] });
  const out = renderPreview(fixture.dir, id);
  assert.equal(out.durationMs, 12000);
  assert.ok(Math.abs(out.lufs - -16) < 0.5, `lufs ${out.lufs}`);
  assert.equal(out.wav.toString("latin1", 0, 4), "RIFF");
});

test("CP-07: a muted scene keeps its time and loses its voice; unknown scenes are refused", () => {
  const id = video();
  refused(() => { try { saveSettings(protoDir(id), { muted: ["zzz"] }, ids); } catch (e) { throw Object.assign(e, { code: e.fields[0].path }); } }, "muted");
  saveSettings(protoDir(id), { muted: ["a"] }, ids);
  assert.equal(readAudio(fixture.dir, id).scenes[0].muted, true);
  assert.equal(audioSourceOf(fixture.dir, id, "video").voice.a, undefined);
  assert.equal(readAudio(fixture.dir, id).totalMs, 12000);
});

test("a video with no voice and no effect has nothing to hear", () => {
  const id = video();
  refused(() => renderPreview(fixture.dir, id), "audio_empty");
});
