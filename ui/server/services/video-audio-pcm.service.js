// @ts-check
"use strict";
/**
 * Small pure helpers for the audio mix (EP-30.09): read a WAV file into mono floats, resample with a cubic curve,
 * apply fades and a look-ahead peak limiter. No I/O, no randomness: the same input always gives the same samples.
 */

/**
 * @param {Buffer} wav PCM 16-bit, 24-bit or float32 WAV, any channel count (channels are averaged)
 * @returns {{ samples: Float32Array, rate: number }}
 */
function parseWav(wav) {
  if (!Buffer.isBuffer(wav) || wav.length < 44 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") throw new Error("Not a WAV file.");
  /** @type {{ tag: number, channels: number, bits: number, rate: number } | null} */
  let fmt = null;
  let at = 12;
  while (at + 8 <= wav.length) {
    const id = wav.toString("latin1", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === "fmt ") fmt = { tag: wav.readUInt16LE(body), channels: wav.readUInt16LE(body + 2), rate: wav.readUInt32LE(body + 4), bits: wav.readUInt16LE(body + 14) };
    if (id === "data") {
      if (!fmt) throw new Error("WAV data before fmt.");
      return { samples: decode(wav.subarray(body, Math.min(wav.length, body + size)), fmt), rate: fmt.rate };
    }
    at = body + size + (size % 2);
  }
  throw new Error("WAV has no data chunk.");
}

/** @param {Buffer} data @param {{ tag: number, channels: number, bits: number }} fmt @returns {Float32Array} */
function decode(data, fmt) {
  const bytes = fmt.bits / 8;
  const kind = fmt.tag === 3 && fmt.bits === 32 ? "float" : fmt.tag === 1 && [16, 24].includes(fmt.bits) ? "int" : "";
  if (!kind || fmt.channels < 1) throw new Error(`Unsupported WAV format (tag ${fmt.tag}, ${fmt.bits} bits).`);
  const frames = Math.floor(data.length / (bytes * fmt.channels));
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let c = 0; c < fmt.channels; c += 1) {
      const p = (i * fmt.channels + c) * bytes;
      sum += kind === "float" ? data.readFloatLE(p) : fmt.bits === 16 ? data.readInt16LE(p) / 32768 : data.readIntLE(p, 3) / 8388608;
    }
    out[i] = sum / fmt.channels;
  }
  return out;
}

/** @param {Float32Array} x @param {number} from @param {number} to @returns {Float32Array} Catmull-Rom resampling */
function resample(x, from, to) {
  if (from === to) return x;
  const n = Math.round((x.length * to) / from);
  const out = new Float32Array(n);
  const at = (/** @type {number} */ i) => x[Math.min(x.length - 1, Math.max(0, i))];
  for (let i = 0; i < n; i += 1) {
    const pos = (i * from) / to;
    const k = Math.floor(pos);
    const f = pos - k;
    const p0 = at(k - 1); const p1 = at(k); const p2 = at(k + 1); const p3 = at(k + 2);
    out[i] = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  }
  return out;
}

/** Linear fades in place, in samples. @param {Float32Array} x @param {number} inN @param {number} outN @returns {Float32Array} */
function fade(x, inN, outN) {
  const a = Math.min(inN, x.length);
  const b = Math.min(outN, x.length);
  for (let i = 0; i < a; i += 1) x[i] *= i / a;
  for (let i = 0; i < b; i += 1) x[x.length - 1 - i] *= i / b;
  return x;
}

/**
 * Look-ahead limiter: no sample ends above the ceiling. The gain is the sliding minimum over the look-ahead window,
 * smoothed by a moving average of the same length, so it is never above what each sample needs.
 * @param {Float32Array} x @param {number} ceiling linear @param {number} look window in samples @returns {Float32Array}
 */
function limit(x, ceiling, look) {
  const n = x.length;
  const need = new Float32Array(n).fill(1);
  let any = false;
  for (let i = 0; i < n; i += 1) { const a = Math.abs(x[i]); if (a > ceiling) { need[i] = ceiling / a; any = true; } }
  if (!any) return x;
  const mins = new Float32Array(n); // mins[i] = min(need[i .. i+look-1]), monotonic deque
  const dq = new Int32Array(n);
  let head = 0; let tail = 0;
  for (let i = n - 1; i >= 0; i -= 1) {
    while (tail > head && need[dq[tail - 1]] >= need[i]) tail -= 1;
    dq[tail++] = i;
    while (dq[head] > i + look - 1) head += 1;
    mins[i] = need[dq[head]];
  }
  const out = new Float32Array(n);
  let run = 0;
  for (let i = 0; i < n; i += 1) {
    run += mins[i];
    if (i >= look) run -= mins[i - look];
    out[i] = x[i] * (run / Math.min(look, i + 1));
  }
  return out;
}

module.exports = { parseWav, resample, fade, limit };
