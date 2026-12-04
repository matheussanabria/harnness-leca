// @ts-check
"use strict";
/**
 * Reads where the narration of a video stands (EP-30.20), from files only: which scenes have speech to say, which have
 * audio, and which are outdated (the text changed, or the scene became shorter than the recorded speech).
 */
const fs = require("fs");
const path = require("path");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { readVideoScenes, compiledStatsOf } = require("./video-scenes-store.service");
const { readScript, readScriptV2, approvalProblem } = require("./video-script.service");
const { lineFor } = require("./video-scenes-timing-v2.service");
const { captionOf, AUDIO_DIR } = require("./video-scenes-timing.service");
const { readTiming, timingFile } = require("./video-timing-store.service");
const { MAX_SCENE_MS } = require("./video-scenes-schema.service");

/** @param {string} protoDir @param {any} timing @returns {string} the audio file of a timing, or "" when it is not usable */
function wavOf(protoDir, timing) {
  const wav = typeof timing.audio === "string" ? path.join(protoDir, ...timing.audio.split("/")) : "";
  return wav.startsWith(protoDir + path.sep) && fs.existsSync(wav) ? wav : "";
}
const hasAudio = (/** @type {string} */ protoDir, /** @type {any} */ timing) => wavOf(protoDir, timing) !== "";

/** @param {string} protoDir @param {any} timing @returns {string | null} the text that was spoken in the audio of this timing */
function spokenTextOf(protoDir, timing) {
  const wav = wavOf(protoDir, timing);
  try { return JSON.parse(fs.readFileSync(wav.replace(/\.wav$/, ".json"), "utf8")).text; } catch { return null; }
}

/**
 * The scenes that have something to say now. A voice left by a caption that was removed belongs to none of them, so it is
 * neither mixed nor used to duck the music.
 * @param {string} projectDir @param {string} protoId @param {any} doc video-scenes @returns {any[]}
 */
function spokenScenes(projectDir, protoId, doc) {
  const script = readScriptV2(projectDir, protoId);
  return doc.scenes.filter((/** @type {any} */ scene) => captionOf(scene, lineFor(script, scene.id)));
}

/**
 * @param {string} projectDir @param {string} protoId
 * @returns {{ available: boolean, approved: boolean, state: "none" | "stale" | "ready", scenes: { total: number, narrated: number, outdated: number, orphaned: number }, durationMs: number }}
 *   available is false when the prototype has no video made from scenes
 */
function narrationState(projectDir, protoId) {
  const stored = readVideoScenes(projectDir, protoId);
  if (!stored) return { available: false, approved: false, state: "none", scenes: { total: 0, narrated: 0, outdated: 0, orphaned: 0 }, durationMs: 0 };
  const doc = /** @type {any} */ (stored.doc);
  const approved = !approvalProblem(readScript(projectDir, protoId), doc);
  const script = readScriptV2(projectDir, protoId);
  const stats = compiledStatsOf(projectDir, protoId, doc);
  const protoDir = path.join(getPrototypesBaseDir(projectDir), protoId);
  const count = { total: 0, narrated: 0, outdated: 0, orphaned: 0 };
  let durationMs = 0;
  doc.scenes.forEach((/** @type {any} */ scene, /** @type {number} */ i) => {
    const dur = stats ? stats.durs[i] : scene.dur || 0;
    durationMs += dur;
    const cap = captionOf(scene, lineFor(script, scene.id));
    const timing = readTiming(timingFile(path.join(protoDir, AUDIO_DIR), scene.id));
    if (!cap) { if (timing) count.orphaned += 1; return; }
    count.total += 1;
    if (!timing || !hasAudio(protoDir, timing)) return;
    const spoken = spokenTextOf(protoDir, timing); // null (unknown text) counts as outdated: the export would mix that audio
    count.narrated += 1;
    if (spoken !== cap.text || (timing.speechEndMs > dur && dur < MAX_SCENE_MS)) count.outdated += 1;
  });
  const state = count.narrated === 0 ? "none" : count.outdated || count.narrated < count.total ? "stale" : "ready";
  return { available: true, approved, state, scenes: count, durationMs };
}

module.exports = { narrationState, spokenScenes };
