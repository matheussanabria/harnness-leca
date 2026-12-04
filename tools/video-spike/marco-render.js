// @ts-check
"use strict";
/**
 * Milestone render (EP-30.17 visuals + EP-30.09 sound): the 20 s benchmark as video-scenes@2, spoken by the default local
 * SAPI voice, with the scene sound effects, exported through the real audio path (audio-mix@1 plan, offline mix at
 * -16 LUFS, AAC in the encoder page). No music (EP-30.18) and no external voice.
 * The narration is longer than the 20 s of the benchmark, so each scene lasts its narration plus a gap (never less than
 * the benchmark scene), as syncScenes does for @1: the video is as long as the speech needs, not sped up.
 *
 *   node tools/video-spike/marco-render.js     writes marco.mp4 and render.json in docs/.../marco-visual-e-som/ (about 5 minutes)
 *   node tools/video-spike/marco-measure.js    measures that MP4 (ffprobe, loudness, silences, one frame per scene)
 */
const fs = require("fs");
const path = require("path");
const { createProjectFixture } = require("../../tests/helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes, retitleApproval } = require("../../tests/helpers/benchmark-v2");

const OUT = path.resolve(__dirname, "..", "..", "docs", "features", "video-do-zero", "motion-2", "marco-visual-e-som");
const PROTO = "marco-visual-e-som";
const GAP_MS = 300; // silence after the last word of a scene (same default as syncScenes)

/** First key time (ms from the scene start) of a motion track, or null. @param {any} motion @param {string} target @param {number} start */
const keyAt = (motion, target, start) => {
  const track = motion.tracks.find((/** @type {any} */ t) => t.target === target);
  return track ? track.keys[0].t - start : null;
};

/**
 * Sound cues of the scenes, placed on the visuals: a whoosh on each cut, a pop or click when the focal block enters, typing
 * with the prompt card, click and stamp with the approval toggle. Uses block anchors where the grammar has them, else the
 * first key of the block's own tracks (read from the compiled timeline).
 * @param {any} doc @param {any} motion @param {number[]} starts
 */
function addCues(doc, motion, starts) {
  const cues = {
    abertura: [{ at: "focal-in", name: "pop" }],
    pedido: [{ at: 0, name: "whoosh" }, { at: "focal-in", name: "click" }, { at: keyAt(motion, "s1b2-t0", starts[1]) ?? "secondary-in:1", name: "typing" }],
    roteiro: [{ at: 0, name: "whoosh" }, { at: "focal-in", name: "pop" }],
    aprovacao: [{ at: 0, name: "whoosh" }, { at: keyAt(motion, "s3b2-k", starts[3]) ?? "secondary-in:1", name: "click" }, { at: keyAt(motion, "s3b2-s", starts[3]) ?? "secondary-in:1", name: "stamp" }],
    chamada: [{ at: 0, name: "whoosh" }, { at: "focal-in", name: "pop" }],
  };
  for (const scene of doc.scenes) scene.sfx = /** @type {any} */ (cues)[scene.id];
}

async function main() {
  const fixture = createProjectFixture();
  fixture.activate();
  const { executeAtelierTool } = require("../../ui/server/services/atelier-tools.service");
  const { initPrototype, getPrototypesBaseDir } = require("../../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript, readScriptV2 } = require("../../ui/server/services/video-script.service");
  const { compileScenesV2 } = require("../../ui/server/services/video-scenes-compile-v2.service");
  const { voiceFromStore } = require("../../ui/server/services/video-audio-mix-plan.service");
  const { runExport } = require("../../ui/server/services/motion-export-run.service");
  const { createVoice } = require("../../ui/server/services/video-voice.service");
  const { spokenForm } = require("../../ui/server/services/video-narration-normalize.service");
  const { speechSpanMs } = require("../../ui/server/services/video-audio-onset.service");
  const { recordTiming, wavDurationMs } = require("../../ui/server/services/video-timing-store.service");
  const { hashOf, AUDIO_DIR } = require("../../ui/server/services/video-scenes-timing.service");
  const server = require("../../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });
  try {
    initPrototype(fixture.dir, PROTO, "Marco visual e som");
    const asked = await run("video_scenes_propose", { title: "Vídeo de 20 segundos com o Harness", lines: BENCHMARK_LINES });
    if (!asked.ok) throw new Error(asked.error);
    if (!approveFromReply(fixture.dir, PROTO, "aprovo")) throw new Error("the script was not approved");
    const script = readScript(fixture.dir, PROTO);
    const v2 = readScriptV2(fixture.dir, PROTO);
    const doc = benchmarkScenes(script.hash);
    const protoDir = path.join(getPrototypesBaseDir(fixture.dir), PROTO);

    // 1. the voice of each scene: the narration of the approved line, read by the default local voice and cached with its timing@1
    const voice = createVoice();
    const audioDir = path.join(protoDir, AUDIO_DIR);
    fs.mkdirSync(audioDir, { recursive: true });
    /** @type {any[]} */ const spoken = [];
    for (const scene of doc.scenes) {
      const line = BENCHMARK_LINES.find((l) => l.id === scene.id);
      const text = spokenForm(/** @type {any} */ (line).narration).spoken;
      const hash = hashOf(voice.id, "none", text);
      const wav = path.join(audioDir, `${hash}.wav`);
      await voice.speak(text, wav);
      const bytes = fs.readFileSync(wav);
      const span = speechSpanMs(bytes);
      if (!span) throw new Error(`no speech in the voice of "${scene.id}"`);
      recordTiming(audioDir, { scene: scene.id, audio: `audio/voice/${hash}.wav`, fileMs: wavDurationMs(bytes), speechMs: span.endMs, voice: voice.id, aligner: "none", words: [] });
      const dur = Math.max(scene.dur, Math.ceil((span.endMs + GAP_MS) / 100) * 100);
      spoken.push({ id: scene.id, text, fileMs: wavDurationMs(bytes), speechStartMs: span.startMs, speechEndMs: span.endMs, benchmarkDurMs: scene.dur, durMs: dur });
      scene.dur = dur;
    }

    // 2. cues placed on the timeline of the re-timed scenes; the approval card states the real length
    retitleApproval(doc);
    const starts = doc.scenes.reduce((/** @type {number[]} */ a, /** @type {any} */ s, i) => (a.push(i ? a[i - 1] + doc.scenes[i - 1].dur : 0), a), []);
    const first = compileScenesV2(doc, { script: v2 });
    if (!first.ok) throw new Error(JSON.stringify(first.errors));
    addCues(doc, first.motion, starts);
    const written = await run("video_scenes_write", { doc });
    if (!written.ok) throw new Error(written.error);
    const stored = JSON.parse(fs.readFileSync(path.join(protoDir, "screens", "video.motion.json"), "utf8"));
    const entries = /** @type {any} */ (compileScenesV2(doc, { script: v2 }).stats).entries;

    // 3. the export through the product path, with audio
    const renderUrl = `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`;
    fs.mkdirSync(OUT, { recursive: true });
    const outFile = path.join(OUT, "marco.mp4");
    const started = Date.now();
    const exp = await runExport({ renderUrl, port, doc: stored, format: "mp4", fps: 30, scale: 1, outFile, audio: { scenes: doc, voice: voiceFromStore(protoDir, doc), entries } });
    const render = { exportSeconds: Math.round((Date.now() - started) / 1000), frames: exp.frames, bytes: exp.bytes, width: exp.width, height: exp.height, warnings: exp.warnings, audio: exp.audio, voice: voice.id, gapMs: GAP_MS, sceneStartsMs: starts, durationMs: stored.duration, scenes: spoken, sfx: doc.scenes.map((/** @type {any} */ s) => ({ id: s.id, cues: s.sfx })) };
    fs.writeFileSync(path.join(OUT, "render.json"), JSON.stringify(render, null, 2) + "\n");
    console.log(JSON.stringify(render));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fixture.cleanup();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
