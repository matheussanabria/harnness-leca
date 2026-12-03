// @ts-check
"use strict";
/**
 * Offline mix of a video's sound (EP-30.09). Runs in Node, not in the headless page: the mix is plain float arithmetic,
 * so Node gives the exact same samples on every run and every machine (an OfflineAudioContext depends on the browser
 * build), it is unit-testable without Chrome, and the loudness measure needs the mixed samples here anyway. The page
 * only encodes the finished PCM (motion-export-encoder.browser.js).
 * Steps: every clip is resampled to the mix rate, faded and gained, summed at its start; then the bus is scaled to the
 * target loudness, held under the true-peak ceiling by a limiter, and padded or cut to exactly the video duration.
 */
const fs = require("fs");
const { renderEffect } = require("./video-sfx.service");
const { measureLoudness } = require("./video-loudness.service");
const { parseWav, resample, fade, limit } = require("./video-audio-pcm.service");
const { renderMusicTrack } = require("./video-music-track.service");

const LOOKAHEAD_MS = 5;
const END_FADE_MS = 120;
const TP_MARGIN_DB = 1.5; // AAC overshoots the samples it is given (measured: 0.7 dB on the first video): aim this far below the requested true peak
const MAX_ROUNDS = 8;
const LUFS_TOLERANCE = 0.1;

const db = (/** @type {number} */ g) => 10 ** (g / 20);

/** @param {any} clip @param {number} rate @returns {Float32Array} the clip's samples at the mix rate, before fades and gain */
function clipSamples(clip, rate) {
  if (clip.kind === "sfx") { const fx = renderEffect(clip.cue); return resample(fx.samples, fx.rate, rate); }
  const wav = parseWav(fs.readFileSync(clip.wav));
  return resample(wav.samples, wav.rate, rate);
}

/**
 * Sums the clips of the plan.
 * @param {ReturnType<typeof import("./video-audio-mix-plan.service").buildMixPlan>} plan @param {string[]} warnings
 * @returns {Float32Array} the bus, exactly the video length
 */
function sumClips(plan, warnings) {
  const length = Math.round((plan.durationMs * plan.rate) / 1000);
  const bus = new Float32Array(length);
  const edge = Math.round((plan.fadeMs * plan.rate) / 1000);
  for (const clip of plan.clips) {
    let samples;
    try { samples = clipSamples(clip, plan.rate); } catch (err) { warnings.push(`Scene "${clip.scene}": ${clip.kind} skipped (${/** @type {Error} */ (err).message}).`); continue; }
    const at = Math.round((clip.startMs * plan.rate) / 1000);
    const room = Math.max(0, length - at); // a clip running past the end of the video is cut there
    const part = fade(samples.slice(0, room), edge, edge);
    const gain = db(clip.gainDb);
    for (let i = 0; i < part.length; i += 1) bus[at + i] += part[i] * gain;
  }
  return bus;
}

/**
 * Scales a bus to the target loudness and keeps it under the true-peak ceiling.
 * @param {Float32Array} bus @param {{ targetLufs: number, truePeakDb: number }} loudness @param {number} rate
 * @returns {{ pcm: Float32Array, lufs: number | null, truePeakDb: number, gainDb: number, silent: boolean }}
 */
function normalise(bus, loudness, rate) {
  const first = measureLoudness(bus).lufs;
  if (first === null) return { pcm: bus, lufs: null, truePeakDb: measureLoudness(bus).truePeakDb, gainDb: 0, silent: true };
  const look = Math.round((LOOKAHEAD_MS * rate) / 1000);
  const goalDb = loudness.truePeakDb - TP_MARGIN_DB;
  let ceilingDb = goalDb - 0.2;
  let gainDb = loudness.targetLufs - first;
  let out = bus;
  let m = { lufs: /** @type {number | null} */ (first), truePeakDb: 0 };
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    out = limit(bus.map((v) => v * db(gainDb)), db(ceilingDb), look);
    m = measureLoudness(out);
    const lufsOff = loudness.targetLufs - /** @type {number} */ (m.lufs);
    const tpOver = m.truePeakDb - goalDb;
    if (tpOver > 0) ceilingDb -= tpOver + 0.05; // the limiter lets inter-sample peaks through: lower the ceiling
    if (Math.abs(lufsOff) > LUFS_TOLERANCE) gainDb += lufsOff; // the limiter took some level: add it back
    if (tpOver <= 0 && Math.abs(lufsOff) <= LUFS_TOLERANCE) break;
  }
  return { pcm: out, lufs: m.lufs, truePeakDb: m.truePeakDb, gainDb, silent: false };
}

/**
 * @param {ReturnType<typeof import("./video-audio-mix-plan.service").buildMixPlan>} plan
 * @returns {{ pcm: Float32Array, rate: number, durationMs: number, lufs: number | null, truePeakDb: number, gainDb: number, silent: boolean, warnings: string[], music?: { file: string, licence: string } }}
 *   mono PCM exactly as long as the video; `silent` when there is nothing to hear (the caller flags it)
 */
function renderMix(plan) {
  /** @type {string[]} */ const warnings = [...plan.warnings];
  const bus = sumClips(plan, warnings);
  /** @type {{ file: string, licence: string } | undefined} */ let music;
  if (plan.music) { // EP-30.18: the bed is set against the voice and effects, so it is rendered after them; the record has the name and the licence only
    const bed = renderMusicTrack(plan.music, plan.rate, bus.length, bus);
    for (let i = 0; i < bed.length; i += 1) bus[i] += bed[i];
    music = { file: plan.music.file, licence: plan.music.licence };
  }
  fade(bus, 0, Math.round((END_FADE_MS * plan.rate) / 1000));
  const n = normalise(bus, plan.loudness, plan.rate);
  if (n.silent) warnings.push("The mix is silent.");
  return { ...n, rate: plan.rate, durationMs: plan.durationMs, warnings, ...(music ? { music } : {}) };
}

module.exports = { renderMix };
