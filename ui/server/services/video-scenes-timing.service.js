// @ts-check
"use strict";
/**
 * Word-by-word sync of the captions with the voice (EP-30.08, ADR-024). For each scene with a caption, the caption text
 * is spoken by the local voice, the audio is transcribed locally, the recognised words are matched to the script words
 * by order, and the scene gets `wordTimes` and a duration of speech plus a short gap. Voice and transcription are
 * injected, and their result is cached by the hash of voice + engine + text, so an unchanged text is never spoken again.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { compileScenes } = require("./video-scenes-compile.service");
const { saveVideoScenes, readVideoScenes } = require("./video-scenes-store.service");
const { readScriptV2 } = require("./video-script.service");
const { lineFor, narrationOf, timeSceneV2 } = require("./video-scenes-timing-v2.service");
const { boundedCall } = require("./video-bounded-call.service");
const { alignWords, scriptWords } = require("./video-words-align.service");
const { speechSpanMs } = require("./video-audio-onset.service");
const { VoiceError } = require("./video-voice.service");
const { MAX_TOTAL_MS, MIN_SCENE_MS, MAX_SCENE_MS } = require("./video-scenes-schema.service");

const DEFAULT_GAP_MS = 300;
const TRANSCRIBE_TIMEOUT_MS = 180000; // one scene is a few seconds of audio; this also covers loading the model
const MAX_GROW_ROUNDS = 8;
const SNAP_MAX_MS = 400; // the first word is moved to the measured start of speech only when the transcriber was this close
const AUDIO_DIR = "audio/voice"; // outside data/: the history of the prototype does not keep audio files

/**
 * @param {any} scene @param {any} [line] the scene's line of a video-script@2: its narration is what is spoken, the caption is only shown
 * @returns {{ block: any, text: string, line?: any } | null} the caption block of the scene and the text that is spoken
 */
function captionOf(scene, line) {
  if (line) return narrationOf(scene, line);
  const block = (scene.blocks || []).find((/** @type {any} */ b) => b && b.type === "kinetic-caption" && b.props && typeof b.props.text === "string");
  return block ? { block, text: block.props.text.trim() } : null;
}

/** @param {string} voiceId @param {string} engineId @param {string} text */
const hashOf = (voiceId, engineId, text) => crypto.createHash("sha256").update(JSON.stringify([voiceId, engineId, text])).digest("hex").slice(0, 16);

/**
 * Local transcriber: the faster-whisper worker of story 27.04. Returns words in ms, in time order.
 * A transcription is bounded by `timeoutMs` and stops the worker on the caller's `signal`.
 * @param {{ model?: string, timeoutMs?: number, resolveEngine?: () => any }} [opts]
 * @returns {{ id: string, transcribe: (wavFile: string, call?: { signal?: AbortSignal }) => Promise<{ text: string, startMs: number, endMs: number }[]> }}
 */
function createLocalTranscriber(opts = {}) {
  const model = opts.model || "small";
  return {
    id: `whisper:${model}`,
    async transcribe(wavFile, call = {}) {
      const engine = (opts.resolveEngine || require("./video-transcribe-engine.service").resolveLocalEngine)();
      if (!engine) throw new VoiceError("transcriber_unavailable", "The local transcription engine is not installed (see the video doctor).");
      /** @type {any[]} */ const events = [];
      await boundedCall((signal) => engine.run({ audioFile: wavFile, model, language: "pt", vad: true, allowDownload: false, signal, onEvent: (/** @type {any} */ e) => events.push(e) }),
        { timeoutMs: opts.timeoutMs ?? TRANSCRIBE_TIMEOUT_MS, signal: call.signal });
      return events.filter((e) => e.type === "segment").flatMap((e) => e.words.map((/** @type {any} */ w) => ({ text: String(w.text).trim(), startMs: Math.round(w.start * 1000), endMs: Math.round(w.end * 1000) }))).filter((w) => w.text);
    },
  };
}

/**
 * The start of the first word and the end of the speech are checked against the audio; the other words are as heard.
 * The end matters most: a scene must never cut the voice, and the engine ends words early (120 ms in the spike).
 * @param {{ startMs: number, endMs: number }[]} words @param {{ startMs: number, endMs: number } | null} span @param {number} heardEndMs @returns {number} speech end, ms
 */
function snapToAudio(words, span, heardEndMs) {
  if (!span) return heardEndMs;
  if (words.length && Math.abs(words[0].startMs - span.startMs) <= SNAP_MAX_MS) words[0].startMs = words.length > 1 ? Math.min(span.startMs, words[1].startMs) : span.startMs;
  return Math.abs(heardEndMs - span.endMs) <= SNAP_MAX_MS ? Math.max(heardEndMs, span.endMs) : heardEndMs;
}

/** @param {string} dir @param {string} hash */
const cacheFiles = (dir, hash) => ({ json: path.join(dir, `${hash}.json`), wav: path.join(dir, `${hash}.wav`) });

/**
 * @param {{ audioDir: string, voice: import("./video-voice.service").Voice, transcriber: ReturnType<typeof createLocalTranscriber>, text: string }} a
 * @returns {Promise<{ hash: string, cached: boolean, words: { text: string, startMs: number, endMs: number }[], speechMs: number, wav: string }>}
 */
async function speechFor({ audioDir, voice, transcriber, text }) {
  const hash = hashOf(voice.id, transcriber.id, text);
  const files = cacheFiles(audioDir, hash);
  try {
    const hit = JSON.parse(fs.readFileSync(files.json, "utf8"));
    if (fs.existsSync(files.wav) && Array.isArray(hit.words)) return { hash, cached: true, words: hit.words, speechMs: hit.speechMs, wav: files.wav };
  } catch { /* not cached */ }
  fs.mkdirSync(audioDir, { recursive: true });
  await voice.speak(text, files.wav);
  const heard = await transcriber.transcribe(files.wav);
  if (!heard.length) throw new VoiceError("no_speech", `No speech was recognised for: "${text}"`);
  const words = alignWords(scriptWords(text), heard);
  const speechMs = snapToAudio(words, speechSpanMs(fs.readFileSync(files.wav)), heard[heard.length - 1].endMs);
  fs.writeFileSync(files.json, JSON.stringify({ voice: voice.id, engine: transcriber.id, text, speechMs, words }, null, 2));
  return { hash, cached: false, words, speechMs, wav: files.wav };
}

/**
 * A scene lasts the speech, but never less than its blocks need to finish (a typed prompt, a chip): the scenes whose
 * blocks need more are lengthened up to the scene limit. Skipped when the document does not compile yet.
 * @param {any} doc @param {any[]} report
 */
function growToFitBlocks(doc, report) {
  // A block spreads its animation over the scene, so what it needs depends on the duration: repeat until nothing grows.
  for (let round = 0; round < MAX_GROW_ROUNDS; round += 1) {
    const out = compileScenes(doc);
    const needs = out.ok && out.stats ? out.stats.needs : [];
    let grew = false;
    doc.scenes.forEach((/** @type {any} */ scene, i) => {
      const want = Math.min(MAX_SCENE_MS, Math.ceil((needs[i] || 0) / 100) * 100);
      if (want > scene.dur) { scene.dur = want; report[i].dur = want; report[i].grownForBlocks = true; grew = true; }
    });
    if (!grew) return;
  }
}

/**
 * Times every captioned scene. Does not write anything.
 * @param {string} projectDir @param {string} protoId @param {any} doc video-scenes@1
 * @param {{ voice: import("./video-voice.service").Voice, transcriber: ReturnType<typeof createLocalTranscriber>, gapMs?: number, script?: any }} deps script: the stored script read as v2; a native video-script@2 makes the voice read its narration
 * @returns {Promise<{ ok: boolean, doc?: any, scenes: any[], totalMs: number, error?: { code: string, message: string } }>}
 */
async function syncScenes(projectDir, protoId, doc, deps) {
  const gap = deps.gapMs === undefined ? DEFAULT_GAP_MS : deps.gapMs;
  const audioDir = path.join(getPrototypesBaseDir(projectDir), protoId, AUDIO_DIR);
  const next = structuredClone(doc);
  /** @type {any[]} */ const report = [];
  for (const scene of next.scenes) {
    const line = lineFor(deps.script, scene.id);
    const cap = captionOf(scene, line);
    if (!cap) { report.push({ id: scene.id, spoken: false, dur: scene.dur }); continue; }
    const sp = await speechFor({ audioDir, voice: deps.voice, transcriber: deps.transcriber, text: cap.text });
    const dur = Math.min(MAX_SCENE_MS, Math.max(MIN_SCENE_MS, Math.ceil((sp.speechMs + gap) / 100) * 100));
    scene.dur = dur;
    if (cap.line) {
      const t = timeSceneV2({ audioDir, scene, cap: /** @type {any} */ (cap), sp, voiceId: deps.voice.id, alignerId: deps.transcriber.id, dur });
      report.push({ id: scene.id, spoken: true, text: cap.text, hash: sp.hash, cached: sp.cached, speechMs: sp.speechMs, dur, wav: sp.wav, ...t });
      continue;
    }
    cap.block.props.wordTimes = sp.words.map((w) => Math.min(dur, w.startMs));
    report.push({ id: scene.id, spoken: true, text: cap.text, hash: sp.hash, cached: sp.cached, speechMs: sp.speechMs, dur, wav: sp.wav });
  }
  growToFitBlocks(next, report);
  const totalMs = next.scenes.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + s.dur, 0);
  if (totalMs > MAX_TOTAL_MS) {
    const longest = [...report].sort((a, b) => b.dur - a.dur).slice(0, 3).map((r) => `${r.id} (${r.dur} ms)`).join(", ");
    return { ok: false, scenes: report, totalMs, error: { code: "total_too_long", message: `The speech makes the video ${totalMs} ms long, above the ${MAX_TOTAL_MS} ms limit by ${totalMs - MAX_TOTAL_MS} ms. Nothing was written. Shorten or remove a scene; the longest are ${longest}.` } };
  }
  return { ok: true, doc: next, scenes: report, totalMs };
}

/**
 * Times the stored video and saves it (which recompiles the screen and the timeline). Writes nothing when the sync fails.
 * @param {string} projectDir @param {string} protoId @param {Parameters<typeof syncScenes>[3]} deps @param {{ author?: string }} [opts]
 */
async function syncAndSave(projectDir, protoId, deps, opts = {}) {
  const current = readVideoScenes(projectDir, protoId);
  if (!current) return { ok: false, scenes: [], totalMs: 0, error: { code: "no_video", message: "There is no video to time yet." } };
  const script = deps.script === undefined ? readScriptV2(projectDir, protoId) : deps.script;
  const result = await syncScenes(projectDir, protoId, current.doc, { ...deps, script });
  if (!result.ok) return result;
  const saved = saveVideoScenes(projectDir, protoId, result.doc, { rev: current.rev, author: opts.author || "agent", message: "Captions timed to the voice" });
  return { ...result, rev: saved.rev, warnings: saved.warnings };
}

module.exports = { syncScenes, syncAndSave, createLocalTranscriber, captionOf, hashOf, DEFAULT_GAP_MS, AUDIO_DIR };
