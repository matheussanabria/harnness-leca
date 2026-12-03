// @ts-check
"use strict";
/**
 * F4b demo (EP-30.18): the 20 s benchmark (video-scenes@2) spoken by the default local voice, with the scene sound effects and
 * a synthetic tonal music track (licence "generated"), exported through the product path (musicOf, audioSourceOf, runExport).
 * The track is synthesised into a temporary folder that is the music folder of this run; nothing is downloaded and no music
 * file or MP4 is written inside the repository (the script refuses an output folder inside it).
 *
 *   node tools/video-spike/f4b-render.js <outDir>      writes demo-f4b.mp4 and render.json (stems of the mix, speech windows)
 *   node tools/video-spike/f4b-measure.js <outDir>     measures that MP4 (ffmpeg, measurement only)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createProjectFixture } = require("../../tests/helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes, retitleApproval } = require("../../tests/helpers/benchmark-v2");
const { toneTrack } = require("../../tests/helpers/music-fixture");
const { insideRepository } = require("../../ui/server/services/video-music.service");

const PROTO = "f4b-musica";
const GAP_MS = 300; // silence after the last word of a scene (as syncScenes does)
const TRACK_SECONDS = 24; // shorter than the video on purpose: the loop is part of what is demonstrated

async function main() {
  const out = path.resolve(process.argv[2] || "");
  if (!process.argv[2] || insideRepository(out)) throw new Error("Give an output folder outside the repository.");
  fs.mkdirSync(out, { recursive: true });
  const musicDir = fs.mkdtempSync(path.join(os.tmpdir(), "f4b-music-"));
  fs.writeFileSync(path.join(musicDir, "pad-generated.wav"), toneTrack(TRACK_SECONDS));
  process.env.HARNESS_MUSIC_DIR = musicDir;
  const fixture = createProjectFixture();
  fixture.activate();
  const { executeAtelierTool } = require("../../ui/server/services/atelier-tools.service");
  const { initPrototype, getPrototypesBaseDir } = require("../../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript, readScriptV2 } = require("../../ui/server/services/video-script.service");
  const { compileScenesV2 } = require("../../ui/server/services/video-scenes-compile-v2.service");
  const { runExport } = require("../../ui/server/services/motion-export-run.service");
  const { createVoice } = require("../../ui/server/services/video-voice.service");
  const { spokenForm } = require("../../ui/server/services/video-narration-normalize.service");
  const { speechSpanMs } = require("../../ui/server/services/video-audio-onset.service");
  const { recordTiming, wavDurationMs } = require("../../ui/server/services/video-timing-store.service");
  const { hashOf, AUDIO_DIR } = require("../../ui/server/services/video-scenes-timing.service");
  const { musicOf, audioSourceOf } = require("../../ui/server/controllers/motion-export.controller");
  const { buildMixPlan } = require("../../ui/server/services/video-audio-mix-plan.service");
  const { renderMix } = require("../../ui/server/services/video-audio-mix.service");
  const server = require("../../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });
  try {
    initPrototype(fixture.dir, PROTO, "F4b musica");
    const asked = await run("video_scenes_propose", { title: "Video de 20 segundos com o Harness", lines: BENCHMARK_LINES });
    if (!asked.ok) throw new Error(asked.error);
    if (!approveFromReply(fixture.dir, PROTO, "aprovo")) throw new Error("the script was not approved");
    const doc = benchmarkScenes(readScript(fixture.dir, PROTO).hash);
    const v2 = readScriptV2(fixture.dir, PROTO);
    const protoDir = path.join(getPrototypesBaseDir(fixture.dir), PROTO);
    const voice = createVoice();
    const audioDir = path.join(protoDir, AUDIO_DIR);
    fs.mkdirSync(audioDir, { recursive: true });
    /** @type {any[]} */ const spoken = [];
    for (const scene of doc.scenes) { // the voice of each scene and its timing@1 (one entry covering the speech span: no word aligner here)
      const text = spokenForm(/** @type {any} */ (BENCHMARK_LINES.find((l) => l.id === scene.id)).narration).spoken;
      const hash = hashOf(voice.id, "none", text);
      const wav = path.join(audioDir, `${hash}.wav`);
      await voice.speak(text, wav);
      const bytes = fs.readFileSync(wav);
      const span = speechSpanMs(bytes);
      if (!span) throw new Error(`no speech in the voice of "${scene.id}"`);
      recordTiming(audioDir, { scene: scene.id, audio: `audio/voice/${hash}.wav`, fileMs: wavDurationMs(bytes), speechMs: span.endMs, voice: voice.id, aligner: "none", words: [{ text: "speech", startMs: span.startMs, endMs: span.endMs }] });
      scene.dur = Math.max(scene.dur, Math.ceil((span.endMs + GAP_MS) / 100) * 100);
      spoken.push({ id: scene.id, durMs: scene.dur, speechStartMs: span.startMs, speechEndMs: span.endMs });
    }
    retitleApproval(doc);
    const written = await run("video_scenes_write", { doc });
    if (!written.ok) throw new Error(written.error);
    const stored = JSON.parse(fs.readFileSync(path.join(protoDir, "screens", "video.motion.json"), "utf8"));

    // the product path of a request with music: validated against the music folder, then the audio source of the controller
    const track = musicOf({ file: "pad-generated.wav", licence: "generated" });
    const source = audioSourceOf(fixture.dir, PROTO, "video", track);
    const plan = buildMixPlan({ doc: source.scenes, voice: source.voice, entries: source.entries, durationMs: stored.duration, music: source.music, speech: source.speech });
    const stems = renderMix(plan);
    const renderUrl = `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`;
    const started = Date.now();
    const exp = await runExport({ renderUrl, port, doc: stored, format: "mp4", fps: 30, scale: 1, outFile: path.join(out, "demo-f4b.mp4"), audio: source });
    const starts = doc.scenes.reduce((/** @type {number[]} */ a, /** @type {any} */ s, /** @type {number} */ i) => (a.push(i ? a[i - 1] + doc.scenes[i - 1].dur : 0), a), []);
    const render = { exportSeconds: Math.round((Date.now() - started) / 1000), frames: exp.frames, bytes: exp.bytes, warnings: exp.warnings, audio: exp.audio, durationMs: stored.duration, sceneStartsMs: starts, scenes: spoken, windowsMs: plan.music.windows, music: { file: plan.music.file, licence: plan.music.licence, gainDb: plan.music.gainDb, duck: plan.music.duck, fadeInMs: plan.music.fadeInMs, fadeOutMs: plan.music.fadeOutMs, trackSeconds: TRACK_SECONDS }, mixPlan: { lufs: stems.lufs, truePeakDb: stems.truePeakDb, gainDb: stems.gainDb } };
    fs.writeFileSync(path.join(out, "render.json"), JSON.stringify(render, null, 2) + "\n");
    // the stems for the measurement: the same plan with and without music, so that voice and music can be compared inside the speech windows
    const { renderStems } = require("./f4b-stems");
    fs.writeFileSync(path.join(out, "stems.json"), JSON.stringify(renderStems(plan), null, 2) + "\n");
    console.log(JSON.stringify(render));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fixture.cleanup();
    fs.rmSync(musicDir, { recursive: true, force: true });
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
