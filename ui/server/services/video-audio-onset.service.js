// @ts-check
"use strict";
/**
 * Pure: where speech starts and ends in a 16-bit mono PCM WAV, measured on the audio itself (EP-30.08).
 * Word timestamps from the transcriber can be 100 to 200 ms off; the start of the first word can be checked against
 * the audio, so it is snapped to the measured onset. Later words run together and cannot be told apart by energy.
 */

const WINDOW_MS = 10;
const THRESHOLD = 0.12; // of the loudest window, to start
const END_THRESHOLD = 0.05; // to end: a tail is quieter than an onset

/** @param {Buffer} wav @returns {{ samples: Int16Array, rate: number } | null} */
function pcmOf(wav) {
  const fmt = wav.indexOf("fmt ");
  const data = wav.indexOf("data");
  if (fmt < 0 || data < 0 || wav.readUInt16LE(fmt + 10) !== 1 || wav.readUInt16LE(fmt + 22) !== 16) return null;
  const rate = wav.readUInt32LE(fmt + 12);
  const bytes = Math.min(wav.readUInt32LE(data + 4), wav.length - data - 8);
  const samples = new Int16Array(Math.floor(bytes / 2));
  for (let i = 0; i < samples.length; i += 1) samples[i] = wav.readInt16LE(data + 8 + i * 2);
  return { samples, rate };
}

/**
 * @param {Buffer} wav
 * @returns {{ startMs: number, endMs: number } | null} the first window louder than 12 % of the loudest, and the end of the last one louder than 5 %; null for silence or another format
 */
function speechSpanMs(wav) {
  const pcm = pcmOf(wav);
  if (!pcm) return null;
  const win = Math.round((pcm.rate * WINDOW_MS) / 1000);
  /** @type {number[]} */ const rms = [];
  for (let i = 0; i + win <= pcm.samples.length; i += win) {
    let sum = 0;
    for (let k = 0; k < win; k += 1) sum += pcm.samples[i + k] ** 2;
    rms.push(Math.sqrt(sum / win));
  }
  const peak = Math.max(0, ...rms);
  if (peak < 200) return null;
  const first = rms.findIndex((r) => r > peak * THRESHOLD);
  if (first < 0) return null;
  let last = first;
  rms.forEach((r, i) => { if (r > peak * END_THRESHOLD) last = i; });
  return { startMs: first * WINDOW_MS, endMs: (last + 1) * WINDOW_MS };
}

/** @param {Buffer} wav @returns {number | null} */
const speechOnsetMs = (wav) => speechSpanMs(wav)?.startMs ?? null;

module.exports = { speechSpanMs, speechOnsetMs, pcmOf };
