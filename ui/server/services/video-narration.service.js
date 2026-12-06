// @ts-check
"use strict";
/**
 * Narration of a video from the app (EP-30.20): runs `syncAndSave` with the default local voice and transcription, one at
 * a time per project, only for an approved script. Nothing leaves the machine and no model is downloaded. A failed run
 * restores the timing@1 files, so the video (scenes and voice used by the export) stays as it was.
 */
const fs = require("fs");
const path = require("path");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { readVideoScenes } = require("./video-scenes-store.service");
const { readScript, approvalProblem } = require("./video-script.service");
const { syncAndSave, createLocalTranscriber, AUDIO_DIR } = require("./video-scenes-timing.service");
const { readTiming, timingFile, recordTiming, wavDurationMs } = require("./video-timing-store.service");
const { createVoice } = require("./video-voice.service");
const { narrationState } = require("./video-narration-state.service");
const { boundedCall } = require("./video-bounded-call.service");
const { publicError, fallbackText } = require("./video-narration-messages.service");

/** Engines of the run. Tests replace them with fakes; the app never changes them. */
const engines = { createVoice: () => createVoice(), createTranscriber: () => createLocalTranscriber(), callTimeoutMs: 180000 };

/** @type {Map<string, string>} project folder to the prototype being narrated */
const running = new Map();
/** @type {Map<string, { code: string, message: string }>} last failure per prototype, kept in memory */
const failures = new Map();

/** @param {string} projectDir @param {string} protoId */
const keyOf = (projectDir, protoId) => `${path.resolve(projectDir)}::${protoId}`;

/** @param {string} dir @returns {() => void} puts the timing@1 files back as they are now */
function snapshotTimings(dir) {
  const list = () => { try { return fs.readdirSync(dir).filter((n) => n.endsWith(".timing.json")); } catch { return []; } };
  const before = new Map(list().map((n) => [n, fs.readFileSync(path.join(dir, n))]));
  return () => {
    for (const n of list()) if (!before.has(n)) fs.rmSync(path.join(dir, n), { force: true });
    for (const [n, bytes] of before) fs.writeFileSync(path.join(dir, n), bytes);
  };
}

/**
 * The export finds the voice of a scene through timing@1. The sync writes it only for a video-script@2, so the app adds it
 * for the scenes of a v1 script (the sync itself keeps its EP-30.16 behaviour).
 * @param {string} audioDir @param {any[]} scenes report of the sync @param {string} aligner
 */
function recordMissingTimings(audioDir, scenes, aligner) {
  for (const s of scenes) {
    if (!s.spoken) continue;
    const audio = `audio/voice/${s.hash}.wav`;
    if (readTiming(timingFile(audioDir, s.id))?.audio === audio) continue;
    const cache = JSON.parse(fs.readFileSync(path.join(audioDir, `${s.hash}.json`), "utf8"));
    recordTiming(audioDir, { scene: s.id, audio, fileMs: wavDurationMs(fs.readFileSync(s.wav)), speechMs: s.speechMs, voice: cache.voice, aligner, words: cache.words });
  }
}

/**
 * The engines of one run, each call bounded in time and tied to the abort signal, so the project lock is always released.
 * @param {AbortSignal} [signal]
 */
function boundedEngines(signal) {
  const voice = engines.createVoice();
  const transcriber = /** @type {any} */ (engines.createTranscriber());
  const limits = { timeoutMs: engines.callTimeoutMs, signal };
  return {
    voice: { ...voice, speak: (/** @type {string} */ text, /** @type {string} */ out) => boundedCall(() => voice.speak(text, out), limits) },
    transcriber: { id: transcriber.id, transcribe: (/** @type {string} */ wav) => boundedCall((own) => transcriber.transcribe(wav, { signal: own }), limits) },
  };
}

/** @param {string} projectDir @param {string} protoId @param {string} author @param {AbortSignal} [signal] */
async function run(projectDir, protoId, author, signal) {
  const audioDir = path.join(getPrototypesBaseDir(projectDir), protoId, AUDIO_DIR);
  const restore = snapshotTimings(audioDir);
  try {
    const deps = boundedEngines(signal);
    const out = await syncAndSave(projectDir, protoId, deps, { author });
    if (out.ok) {
      recordMissingTimings(audioDir, out.scenes, `${deps.transcriber.id}+order`);
      return { ok: /** @type {const} */ (true), totalMs: out.totalMs };
    }
    restore();
    return { ok: /** @type {const} */ (false), error: publicError(out.error) };
  } catch (err) {
    restore();
    return { ok: /** @type {const} */ (false), error: publicError(err) };
  }
}

/**
 * Starts a narration. Refusals (no video, not approved, one already running) are immediate and write nothing.
 * @param {string} projectDir @param {string} protoId @param {{ author?: string, signal?: AbortSignal }} [opts]
 * @returns {{ ok: false, code: string, message: string } | { ok: true, done: ReturnType<typeof run> }}
 */
function startNarration(projectDir, protoId, opts = {}) {
  const project = path.resolve(projectDir);
  if (running.has(project)) return { ok: false, code: "narration_running", message: "Já há uma narração em andamento neste projeto. Espere ela terminar." };
  const stored = readVideoScenes(projectDir, protoId);
  if (!stored) return { ok: false, code: "no_video", message: "Ainda não há vídeo gravado para narrar." };
  const problem = approvalProblem(readScript(projectDir, protoId), stored.doc);
  if (problem) return { ok: false, code: "script_not_approved", message: problem };
  const key = keyOf(projectDir, protoId);
  running.set(project, protoId);
  failures.delete(key);
  // never rejects: an unexpected failure (a file that cannot be read, for instance) is recorded like any other
  const done = Promise.resolve().then(() => run(projectDir, protoId, opts.author || "user", opts.signal))
    .catch((err) => ({ ok: /** @type {const} */ (false), error: publicError(err) }))
    .then((result) => {
      running.delete(project);
      if (!result.ok) failures.set(key, result.error);
      return result;
    });
  return { ok: true, done };
}

/**
 * Why an export with audio must be refused now, or null. A video without any narration exports effects and music as before.
 * @param {string} projectDir @param {string} protoId @returns {{ code: string, message: string } | null}
 */
function audioRefusal(projectDir, protoId) {
  if (running.has(path.resolve(projectDir))) return { code: "narration_running", message: "Há uma narração em andamento neste projeto. Espere ela terminar para exportar com áudio." };
  const { state, approved } = narrationState(projectDir, protoId);
  if (state === "none") return null;
  if (!approved) return { code: "script_not_approved", message: "O roteiro não está aprovado. Aprove no chat e gere a narração antes de exportar com áudio." };
  if (state === "stale") return { code: "narration_stale", message: "A narração está desatualizada. Gere a narração de novo antes de exportar com áudio." };
  return null;
}

/** @returns {{ id: string, fallbackReason: string | null } | null} the voice a narration would use now */
function voiceInfo() {
  try {
    const voice = engines.createVoice();
    return { id: voice.id, fallbackReason: voice.fellBackFrom ? fallbackText(voice.fallbackReason) : null };
  } catch { return null; }
}

/** @param {string} projectDir @param {string} protoId public status: no paths */
function narrationStatus(projectDir, protoId) {
  const base = narrationState(projectDir, protoId);
  return {
    ...base,
    running: running.get(path.resolve(projectDir)) === protoId,
    error: failures.get(keyOf(projectDir, protoId)) || null,
    voice: base.available ? voiceInfo() : null,
  };
}

module.exports = { startNarration, narrationStatus, audioRefusal, engines };
