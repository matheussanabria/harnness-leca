// @ts-check
"use strict";
/**
 * Reaction markers of a recording (EP-28.03): sudden jumps in loudness that often mean a shout, a laugh or an
 * explosion. Local only and always on. Ported from the EP-28.10 spike (`tools/video-spike/sugestao-reacao.js`): per
 * second loudness (dBFS), zero-crossing rate and a brightness proxy are read from the 16 kHz mono WAV as a stream;
 * a reaction is a run of seconds whose loudness is `JUMP_DB` above the median of the previous `BASE_S` seconds.
 * "grito" is a rough cue (zero-crossing and brightness clearly above their own medians), not a classifier.
 * The result is cached in `trabalho/reacoes.json`, keyed by the WAV file stats like the overview cache.
 */
const fs = require("fs");
const path = require("path");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { PanelError } = require("./video-panel-state.service");
const { wavHeader } = require("./video-clips-overview.service");

const BASE_S = 120;
const JUMP_DB = 6;
const FLOOR_DB = -35;
const SILENCE_DB = -60;
const VERSION = 1; // bump when the detection changes, so old caches are rebuilt
const CACHE = "trabalho/reacoes.json";
const AUDIO = "trabalho/audio-16k.wav";

/** @typedef {{ atMs: number, strength: "forte" | "media", kind: "volume" | "grito" }} Marker */

/**
 * Loudness, zero-crossing rate and brightness per whole second, reading the file in chunks.
 * @param {string} file @returns {Promise<{ db: number[], zcr: number[], bright: number[] }>}
 */
async function perSecond(file) {
  const { dataStart, sampleRate } = wavHeader(file);
  /** @type {number[]} */ const db = [], zcr = [], bright = [];
  let k = 0, sq = 0, z = 0, d = 0, prev = 0;
  let spare = Buffer.alloc(0); // an odd trailing byte waits for the next chunk
  for await (const chunk of fs.createReadStream(file, { start: dataStart, highWaterMark: 1 << 20 })) {
    const buf = spare.length ? Buffer.concat([spare, chunk]) : chunk;
    const usable = buf.length - (buf.length % 2);
    spare = buf.subarray(usable);
    for (let off = 0; off < usable; off += 2) {
      const a = buf.readInt16LE(off);
      if (k > 0) {
        if ((a >= 0) !== (prev >= 0)) z++;
        d += (a - prev) * (a - prev);
      }
      sq += a * a;
      prev = a;
      if (++k === sampleRate) {
        db.push(sq ? Math.max(SILENCE_DB, 20 * Math.log10(Math.sqrt(sq / k) / 32768)) : SILENCE_DB);
        zcr.push(z / k);
        bright.push(sq > 0 ? d / sq : 0);
        k = 0; sq = 0; z = 0; d = 0;
      }
    }
  }
  return { db, zcr, bright };
}

/** @param {number[]} xs */
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
/** @param {number[]} xs */
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Rolling median of the previous BASE_S values (never the current one). @param {number[]} xs */
function rolling(xs) {
  return xs.map((_, i) => (i < 30 ? median(xs.slice(0, Math.max(1, i))) : median(xs.slice(Math.max(0, i - BASE_S), i))));
}

/** @param {{ db: number[], zcr: number[], bright: number[] }} s @returns {Marker[]} */
function detect({ db, zcr, bright }) {
  const bDb = rolling(db), bZ = rolling(zcr), bB = rolling(bright);
  const flagged = db.map((v, i) => i >= 30 && v - bDb[i] >= JUMP_DB && v >= FLOOR_DB && bDb[i] >= -50);
  /** @type {Marker[]} */ const markers = [];
  for (let i = 0; i < db.length; i++) {
    if (!flagged[i]) continue;
    let j = i, last = i;
    while (j < db.length && j - last <= 2) { if (flagged[j]) last = j; j++; }
    const idx = [];
    for (let k = i; k <= last; k++) idx.push(k);
    const jumps = idx.map((k) => db[k] - bDb[k]);
    const jump = Math.max(...jumps), peak = idx[jumps.indexOf(jump)], dur = last - i + 1;
    const shoutLike = mean(idx.map((k) => zcr[k] / (bZ[k] || 1e-6))) >= 1.25 && mean(idx.map((k) => bright[k] / (bB[k] || 1e-6))) >= 1.4 && dur >= 2;
    const strong = jump >= 12 || (jump >= 9 && dur >= 3) || (jump >= 8 && shoutLike);
    markers.push({ atMs: peak * 1000, strength: strong ? "forte" : "media", kind: shoutLike ? "grito" : "volume" });
    i = last;
  }
  return markers;
}

/**
 * Reaction markers of a video, from the cache when the WAV did not change.
 * @param {string} dir absolute folder of the video @returns {Promise<{ markers: Marker[] }>}
 */
async function readReactions(dir) {
  const wav = resolveInside(dir, AUDIO);
  let stat;
  try { stat = fs.statSync(wav); } catch { throw new PanelError(404, "no_audio", "O audio deste video ainda nao foi extraido."); }
  const key = { v: VERSION, wavSize: stat.size, wavMtimeMs: Math.round(stat.mtimeMs) };
  const cacheFile = resolveInside(dir, CACHE);
  try {
    const cached = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    if (cached && JSON.stringify(cached.key) === JSON.stringify(key)) return cached.reactions;
  } catch { /* no cache, or unreadable: rebuild */ }
  const reactions = { markers: detect(await perSecond(wav)) };
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify({ key, reactions }));
  fs.renameSync(tmp, cacheFile);
  return reactions;
}

module.exports = { readReactions, detect, perSecond };
