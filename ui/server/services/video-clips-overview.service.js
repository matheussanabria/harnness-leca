// @ts-check
"use strict";
/**
 * Overview of a long recording for the marking screen (EP-28.04): per block of 5 s, how much of it has speech (the
 * share of the block covered by transcribed words, 0 to 1) and how loud it is (RMS in dBFS, read from the 16 kHz mono
 * 16-bit WAV as a stream, never whole). The result is cached in `trabalho/visao-geral.json` and rebuilt when the WAV
 * or the transcription changes. While the transcription runs (EP-28.11) the speech covers the finished windows only.
 */
const fs = require("fs");
const path = require("path");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { PanelError } = require("./video-panel-state.service");
const { readTranscriptView } = require("./video-transcribe-progress.service");

const BUCKET_MS = 5000;
const SILENCE_DBFS = -100;
const CACHE = "trabalho/visao-geral.json";
const AUDIO = "trabalho/audio-16k.wav";

/** Where the samples start and their rate. @param {string} file @returns {{ dataStart: number, sampleRate: number }} */
function wavHeader(file) {
  const fd = fs.openSync(file, "r");
  try {
    const head = Buffer.alloc(4096);
    const n = fs.readSync(fd, head, 0, head.length, 0);
    if (n < 12 || head.toString("latin1", 0, 4) !== "RIFF" || head.toString("latin1", 8, 12) !== "WAVE") throw new PanelError(400, "invalid_audio", "O audio extraido nao e um WAV valido.");
    let sampleRate = 16000;
    for (let pos = 12; pos + 8 <= n;) {
      const id = head.toString("latin1", pos, pos + 4);
      const size = head.readUInt32LE(pos + 4);
      if (id === "fmt " && pos + 16 <= n) sampleRate = head.readUInt32LE(pos + 12);
      if (id === "data") return { dataStart: pos + 8, sampleRate };
      pos += 8 + size + (size % 2);
    }
    throw new PanelError(400, "invalid_audio", "O audio extraido nao tem dados.");
  } finally { fs.closeSync(fd); }
}

/** @param {number} sumSquares @param {number} count */
function toDbfs(sumSquares, count) {
  if (!count || !sumSquares) return SILENCE_DBFS;
  const db = 20 * Math.log10(Math.sqrt(sumSquares / count) / 32768);
  return Math.max(SILENCE_DBFS, Math.round(db * 10) / 10);
}

/** RMS in dBFS per block, reading the file in chunks. @param {string} file @param {number} buckets @returns {Promise<number[]>} */
async function loudness(file, buckets) {
  const { dataStart, sampleRate } = wavHeader(file);
  const perBucket = Math.round((sampleRate * BUCKET_MS) / 1000);
  const sums = new Array(buckets).fill(0);
  const counts = new Array(buckets).fill(0);
  let sample = 0;
  let spare = Buffer.alloc(0); // an odd trailing byte waits for the next chunk
  for await (const chunk of fs.createReadStream(file, { start: dataStart, highWaterMark: 1 << 20 })) {
    const buf = spare.length ? Buffer.concat([spare, chunk]) : chunk;
    const usable = buf.length - (buf.length % 2);
    spare = buf.subarray(usable);
    for (let off = 0; off < usable; off += 2, sample++) {
      const b = Math.floor(sample / perBucket);
      if (b >= buckets) break;
      const v = buf.readInt16LE(off);
      sums[b] += v * v;
      counts[b]++;
    }
  }
  return sums.map((s, i) => toDbfs(s, counts[i]));
}

/** Share of each block covered by words. @param {{ startMs: number, endMs: number }[]} words @param {number} buckets */
function speechDensity(words, buckets) {
  const covered = new Array(buckets).fill(0);
  for (const w of words) {
    for (let b = Math.max(0, Math.floor(w.startMs / BUCKET_MS)); b < buckets && b * BUCKET_MS < w.endMs; b++) {
      covered[b] += Math.min(w.endMs, (b + 1) * BUCKET_MS) - Math.max(w.startMs, b * BUCKET_MS);
    }
  }
  return covered.map((ms) => Math.round(Math.min(1, ms / BUCKET_MS) * 1000) / 1000);
}

/** @typedef {{ bucketMs: number, durationMs: number, speech: number[], dbfs: number[], partial?: true, transcribedUntilMs?: number }} Overview */

/** @param {string} dir @param {number} durationMs @returns {Promise<Overview>} */
async function readOverview(dir, durationMs) {
  const { words, partial, transcribedUntilMs } = readTranscriptView(dir);
  const wav = resolveInside(dir, AUDIO);
  let wavStat;
  try { wavStat = fs.statSync(wav); } catch { throw new PanelError(404, "no_audio", "O audio deste video ainda nao foi extraido."); }
  // A partial view changes only when a window ends, so its key is the limit and not the file that keeps growing.
  const text = partial ? { untilMs: transcribedUntilMs } : { transcriptMtimeMs: Math.round(fs.statSync(resolveInside(dir, "trabalho/transcricao.json")).mtimeMs) };
  const key = { wavSize: wavStat.size, wavMtimeMs: Math.round(wavStat.mtimeMs), ...text, durationMs };
  const cacheFile = resolveInside(dir, CACHE);
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(cacheFile, "utf8")); } catch { /* no cache, or unreadable: rebuild */ }
  if (cached && JSON.stringify(cached.key) === JSON.stringify(key)) return cached.overview;
  const buckets = Math.max(1, Math.ceil(durationMs / BUCKET_MS));
  // The loudness depends on the audio alone: a new window or the final text reuses it instead of reading the WAV again.
  const sameAudio = cached?.key?.wavSize === key.wavSize && cached.key.wavMtimeMs === key.wavMtimeMs && cached.key.durationMs === durationMs;
  const dbfs = sameAudio ? cached.overview.dbfs : await loudness(wav, buckets);
  /** @type {Overview} */
  const overview = { bucketMs: BUCKET_MS, durationMs, speech: speechDensity(words, buckets), dbfs, ...(partial ? { partial, transcribedUntilMs } : {}) };
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify({ key, overview }));
  fs.renameSync(tmp, cacheFile);
  return overview;
}

module.exports = { readOverview, BUCKET_MS, wavHeader };
