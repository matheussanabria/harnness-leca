// @ts-check
"use strict";
/**
 * Measurement helper of the F4b demo (EP-30.18): splits the mix of a plan with music into its voice-and-effects part and its
 * music part, both at the gain the final mix applied, and measures them with the product's own loudness meter.
 * The voice-and-effects part is the same plan without music, brought back to its own level (the limiter, which only touches
 * peaks, is not undone), so `maxSumError` states how far the two parts are from the real mix.
 */
const { buildMixPlan } = require("../../ui/server/services/video-audio-mix-plan.service");
const { renderMix } = require("../../ui/server/services/video-audio-mix.service");
const { renderMusicTrack } = require("../../ui/server/services/video-music-track.service");
const { measureLoudness } = require("../../ui/server/services/video-loudness.service");

const db = (/** @type {number} */ g) => 10 ** (g / 20);

/** @param {any} plan a plan with `music` @returns {any} numbers only */
function renderStems(plan) {
  const { music, ...bare } = plan;
  const withMusic = renderMix(plan);
  const without = renderMix(bare);
  const bus = without.pcm.map((v) => v / db(without.gainDb)); // the voice and effects bus before normalisation
  const bed = renderMusicTrack(plan.music, plan.rate, bus.length, bus);
  const g = db(withMusic.gainDb);
  const voiceStem = bus.map((v) => v * g);
  const musicStem = bed.map((v) => v * g);
  let maxSumError = 0;
  for (let i = 0; i < withMusic.pcm.length; i += 1) maxSumError = Math.max(maxSumError, Math.abs(withMusic.pcm[i] - (voiceStem[i] + musicStem[i])));
  const inside = (/** @type {Float32Array} */ x) => {
    const parts = plan.music.windows.map((/** @type {{ fromMs: number, toMs: number }} */ w) => x.slice(Math.round((w.fromMs * plan.rate) / 1000), Math.round((w.toMs * plan.rate) / 1000)));
    const out = new Float32Array(parts.reduce((/** @type {number} */ n, /** @type {Float32Array} */ p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  };
  const voiceIn = measureLoudness(inside(voiceStem)).lufs;
  const musicIn = measureLoudness(inside(musicStem)).lufs;
  const tail = Array.from({ length: 12 }, (_, k) => { // music level in 100 ms steps from 1.2 s before the end
    const from = bed.length - Math.round(((12 - k) * 0.1 * plan.rate)) - Math.round(0.0 * plan.rate);
    const seg = musicStem.slice(from, from + Math.round(0.1 * plan.rate));
    return +(10 * Math.log10(seg.reduce((a, v) => a + v * v, 0) / seg.length + 1e-20)).toFixed(1);
  });
  return {
    voiceInSpeechLufs: voiceIn, musicInSpeechLufs: musicIn, voiceMinusMusicLu: voiceIn !== null && musicIn !== null ? +(voiceIn - musicIn).toFixed(2) : null,
    musicTailDbPer100ms: tail, musicLastSample: musicStem[musicStem.length - 1], maxSumError: +maxSumError.toFixed(6),
  };
}

module.exports = { renderStems };
