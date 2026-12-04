// @ts-check
"use strict";
/**
 * timing@1 per scene, next to the voice cache (EP-30.16, contract in motion-2-contracts.md section 6):
 * the length of the audio file, where the speech starts and ends, the pauses and every word with its time and its
 * source (`whisper` heard, `forced` placed by the order alignment, `manual` set by a person). A recomputation keeps
 * every manual word whose text did not change; a manual mark on a word that is gone is reported, never silently kept
 * on another word. The file is plain JSON in the audio folder, which the prototype history does not track.
 */
const fs = require("fs");
const path = require("path");
const { norm } = require("./video-words-align.service");

const SCHEMA = "timing@1";
const MIN_PAUSE_MS = 150;

/** @param {string} sceneId @returns {string} a file-safe name */
const safeName = (sceneId) => String(sceneId).replace(/[^a-z0-9-]/gi, "_").slice(0, 64);

/** @param {string} audioDir @param {string} sceneId @returns {string} */
const timingFile = (audioDir, sceneId) => path.join(audioDir, `${safeName(sceneId)}.timing.json`);

/** @param {Buffer} wav @returns {number | null} duration of a PCM wave file in ms, or null when it is not one */
function wavDurationMs(wav) {
  if (!Buffer.isBuffer(wav) || wav.length < 44 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") return null;
  const byteRate = wav.readUInt32LE(28);
  let at = 12;
  while (at + 8 <= wav.length) {
    const id = wav.toString("latin1", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === "data") return byteRate ? Math.round((Math.min(size, wav.length - at - 8) / byteRate) * 1000) : null;
    at += 8 + size + (size % 2);
  }
  return null;
}

/** @param {{ t0: number, t1: number }[]} words @returns {{ from: number, to: number }[]} silences between words of at least MIN_PAUSE_MS */
function pausesOf(words) {
  /** @type {{ from: number, to: number }[]} */ const out = [];
  for (let i = 1; i < words.length; i += 1) if (words[i].t0 - words[i - 1].t1 >= MIN_PAUSE_MS) out.push({ from: words[i - 1].t1, to: words[i].t0 });
  return out;
}

/** @param {"match" | "substitute" | "interpolated" | undefined} source @returns {"whisper" | "forced"} */
const srcOf = (source) => (source === "interpolated" ? "forced" : "whisper");

/**
 * @param {{ scene: string, audio: string, fileMs: number | null, speechMs: number, voice: string, aligner: string,
 *   words: { text: string, startMs: number, endMs: number, source?: "match" | "substitute" | "interpolated" }[] }} a
 * @returns {any} a timing@1 document
 */
function buildTiming(a) {
  const words = a.words.map((w, i) => ({ i, text: w.text, t0: w.startMs, t1: w.endMs, src: srcOf(w.source) }));
  return {
    schema: SCHEMA, scene: a.scene, audio: a.audio, fileMs: a.fileMs ?? a.speechMs,
    speechStartMs: words.length ? words[0].t0 : 0, speechEndMs: a.speechMs, pauses: pausesOf(words), words,
    engine: { voice: a.voice, aligner: a.aligner },
  };
}

/** @param {string} file @returns {any | null} the stored timing, or null when missing or not timing@1 */
function readTiming(file) {
  try {
    const doc = JSON.parse(fs.readFileSync(file, "utf8"));
    return doc && doc.schema === SCHEMA && Array.isArray(doc.words) ? doc : null;
  } catch { return null; }
}

/**
 * Carries the manual words of the stored timing over to a recomputed one.
 * @param {any | null} previous stored timing @param {any} fresh recomputed timing
 * @returns {{ timing: any, keptManual: number, droppedManual: number[] }} droppedManual: indexes of manual marks whose word changed
 */
function mergeManual(previous, fresh) {
  if (!previous) return { timing: fresh, keptManual: 0, droppedManual: [] };
  const words = fresh.words.map((/** @type {any} */ w) => ({ ...w }));
  const dropped = [];
  let kept = 0;
  for (const old of previous.words) {
    if (old.src !== "manual") continue;
    const now = words[old.i];
    if (now && norm(now.text) === norm(old.text)) { now.t0 = old.t0; now.t1 = old.t1; now.src = "manual"; kept += 1; } else dropped.push(old.i);
  }
  const timing = { ...fresh, words, pauses: pausesOf(words), speechStartMs: words.length ? words[0].t0 : fresh.speechStartMs };
  return { timing, keptManual: kept, droppedManual: dropped };
}

/** @param {string} file @param {any} timing */
function writeTiming(file, timing) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(timing, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
}

/**
 * Builds the timing of a scene, keeps the stored manual words and saves the result.
 * @param {string} audioDir @param {Parameters<typeof buildTiming>[0]} input
 * @returns {{ timing: any, keptManual: number, droppedManual: number[] }}
 */
function recordTiming(audioDir, input) {
  const file = timingFile(audioDir, input.scene);
  const merged = mergeManual(readTiming(file), buildTiming(input));
  writeTiming(file, merged.timing);
  return merged;
}

module.exports = { SCHEMA, timingFile, wavDurationMs, pausesOf, buildTiming, readTiming, mergeManual, writeTiming, recordTiming };
