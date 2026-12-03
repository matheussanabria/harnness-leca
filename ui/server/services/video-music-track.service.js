// @ts-check
"use strict";
/**
 * The music bed of a video (EP-30.18): the file looped to the video length, set to a level relative to the voice,
 * lowered under the speech (ducking) and faded in and out. The ducking comes from the speech windows of timing@1 (where
 * the voice really is), not from a detector, so the same inputs always give the same samples: no sidechain compressor.
 * The curve falls in dB over `attackMs` before a window starts and rises over `releaseMs` after it ends.
 */
const { parseWav, resample } = require("./video-audio-pcm.service");
const { measureLoudness } = require("./video-loudness.service");
const { readMusicFile } = require("./video-music.service");
const { readTiming, timingFile } = require("./video-timing-store.service");
const path = require("path");

const MIN_TRACK_MS = 2000;
const LOOP_FADE_MS = 200;
const REFERENCE_LUFS = -23; // music level when the video has no voice and no effect to follow

const db = (/** @type {number} */ g) => 10 ** (g / 20);

/**
 * Speech windows of each scene from the timing@1 files: from the speech start to the speech end, split at the pauses.
 * @param {string} protoDir @param {any} doc video-scenes @returns {Record<string, { fromMs: number, toMs: number }[]>} per scene id, relative to the scene start
 */
function speechFromStore(protoDir, doc) {
  /** @type {Record<string, { fromMs: number, toMs: number }[]>} */ const out = {};
  const audioDir = path.join(protoDir, "audio", "voice");
  for (const scene of doc.scenes || []) {
    const t = readTiming(timingFile(audioDir, scene.id));
    if (!t || !(t.speechEndMs > t.speechStartMs)) continue;
    /** @type {{ fromMs: number, toMs: number }[]} */ const windows = [];
    let from = t.speechStartMs;
    for (const p of Array.isArray(t.pauses) ? t.pauses : []) { if (p.from > from) windows.push({ fromMs: from, toMs: p.from }); from = Math.max(from, p.to); }
    if (t.speechEndMs > from) windows.push({ fromMs: from, toMs: t.speechEndMs });
    out[scene.id] = windows;
  }
  return out;
}

/** Joins windows closer than `gapMs`: the music does not pump up for a breath between two words. @param {{ fromMs: number, toMs: number }[]} windows @param {number} gapMs */
function mergeWindows(windows, gapMs) {
  /** @type {{ fromMs: number, toMs: number }[]} */ const out = [];
  for (const w of [...windows].sort((a, b) => a.fromMs - b.fromMs)) {
    const last = out[out.length - 1];
    if (last && w.fromMs - last.toMs < gapMs) last.toMs = Math.max(last.toMs, w.toMs); else out.push({ ...w });
  }
  return out;
}

/**
 * Gain curve of the ducking, one value per sample (1 outside speech, `underVoiceDb` inside, linear in dB on the ramps).
 * @param {number} length samples @param {number} rate @param {{ fromMs: number, toMs: number }[]} windows
 * @param {{ underVoiceDb: number, attackMs: number, releaseMs: number }} duck @returns {Float32Array}
 */
function duckCurve(length, rate, windows, duck) {
  const depth = new Float32Array(length); // 0 = no ducking, 1 = fully ducked
  const att = Math.max(1, Math.round((duck.attackMs * rate) / 1000));
  const rel = Math.max(1, Math.round((duck.releaseMs * rate) / 1000));
  for (const w of mergeWindows(windows, duck.attackMs + duck.releaseMs)) {
    const a = Math.round((w.fromMs * rate) / 1000);
    const b = Math.round((w.toMs * rate) / 1000);
    for (let i = Math.max(0, a - att); i < Math.min(length, b + rel); i += 1) {
      const v = i < a ? (i - (a - att)) / att : i < b ? 1 : 1 - (i - b) / rel;
      if (v > depth[i]) depth[i] = v;
    }
  }
  return depth.map((d) => db(duck.underVoiceDb * d));
}

/** @param {Float32Array} src @param {number} length @param {number} rate @returns {Float32Array} the source repeated to the length, with a short crossfade at each seam */
function loopTo(src, length, rate) {
  if (src.length >= length) return src.slice(0, length);
  const x = Math.min(Math.round((LOOP_FADE_MS * rate) / 1000), Math.floor(src.length / 4));
  const out = new Float32Array(length);
  for (let at = 0; at < length; at += src.length - x) {
    const last = at + src.length >= length;
    for (let i = 0; i < src.length && at + i < length; i += 1) {
      const wIn = at > 0 && i < x ? i / x : 1;
      const wOut = !last && src.length - i <= x ? (src.length - i) / x : 1;
      out[at + i] += src[i] * wIn * wOut;
    }
    if (last) break; // the segment that reaches the end is the last: a further one would fade in over it
  }
  return out;
}

/**
 * @param {any} music plan.music @param {number} rate @param {number} length samples
 * @param {Float32Array} bus the voice and effects already summed: the level the music is set against
 * @returns {Float32Array} the music bed, ready to add to the bus
 */
function renderMusicTrack(music, rate, length, bus) {
  const wav = parseWav(readMusicFile(music));
  if ((wav.samples.length * 1000) / wav.rate < MIN_TRACK_MS) throw new Error(`Music "${music.file}" is shorter than ${MIN_TRACK_MS / 1000} s.`);
  const bed = loopTo(resample(wav.samples, wav.rate, rate), length, rate);
  const own = measureLoudness(bed).lufs;
  if (own === null) throw new Error(`Music "${music.file}" is silent.`);
  const target = (measureLoudness(bus).lufs ?? REFERENCE_LUFS) + music.gainDb; // gainDb is relative to the voice and effects
  const gain = db(target - own);
  const duck = duckCurve(length, rate, music.windows, music.duck);
  const fadeIn = Math.round((music.fadeInMs * rate) / 1000);
  const fadeOut = Math.round((music.fadeOutMs * rate) / 1000);
  for (let i = 0; i < length; i += 1) {
    const rise = fadeIn > 0 && i < fadeIn ? Math.sin((Math.PI / 2) * (i / fadeIn)) ** 2 : 1;
    const left = length - 1 - i;
    const fall = left < fadeOut ? Math.sin((Math.PI / 2) * (left / fadeOut)) ** 2 : 1; // reaches 0 at the last sample
    bed[i] *= gain * duck[i] * rise * fall;
  }
  return bed;
}

module.exports = { speechFromStore, mergeWindows, duckCurve, loopTo, renderMusicTrack };
