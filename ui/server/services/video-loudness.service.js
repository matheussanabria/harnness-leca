// @ts-check
"use strict";
/**
 * Loudness of a mono signal at 48 kHz (EP-30.09), pure and deterministic: integrated loudness in LUFS (ITU-R BS.1770-4
 * K-weighting, 400 ms blocks with 75% overlap, absolute gate -70 LUFS and relative gate -10 LU, as in EBU R128) and
 * true peak in dBTP (4x oversampling). A mono signal counts as one front channel with weight 1.
 */

const RATE = 48000;
// K-weighting at 48 kHz: a high shelf (head effect) followed by a high-pass (RLB), coefficients from BS.1770-4.
const SHELF = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [1, -1.69065929318241, 0.73248077421585] };
const RLB = { b: [1, -2, 1], a: [1, -1.99004745483398, 0.99007225036621] };
const BLOCK = Math.round(RATE * 0.4);
const STEP = Math.round(RATE * 0.1);
const OFFSET = -0.691;
const ABSOLUTE_GATE = -70;
const RELATIVE_GATE = -10;
const TAPS = 12; // windowed sinc per phase: reads inter-sample peaks within a fraction of a dB

/** @param {Float32Array} x @param {{ b: number[], a: number[] }} f @returns {Float64Array} direct form I biquad */
function biquad(x, f) {
  const y = new Float64Array(x.length);
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let i = 0; i < x.length; i += 1) {
    const v = f.b[0] * x[i] + f.b[1] * x1 + f.b[2] * x2 - f.a[1] * y1 - f.a[2] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

/** @param {number} meanSquare @returns {number} */
const lufsOf = (meanSquare) => OFFSET + 10 * Math.log10(meanSquare);

/**
 * @param {Float32Array} samples mono at 48 kHz
 * @returns {number | null} integrated loudness in LUFS, null when the signal is shorter than a block or fully gated out
 */
function integratedLufs(samples) {
  if (samples.length < BLOCK) return null;
  const k = biquad(new Float32Array(biquad(samples, SHELF)), RLB);
  const sq = new Float64Array(k.length + 1); // prefix sums of the squares make each block O(1)
  for (let i = 0; i < k.length; i += 1) sq[i + 1] = sq[i] + k[i] * k[i];
  /** @type {number[]} */ const blocks = [];
  for (let at = 0; at + BLOCK <= k.length; at += STEP) blocks.push((sq[at + BLOCK] - sq[at]) / BLOCK);
  const loud = blocks.filter((ms) => ms > 0 && lufsOf(ms) > ABSOLUTE_GATE);
  if (!loud.length) return null;
  const mean = (/** @type {number[]} */ list) => list.reduce((s, v) => s + v, 0) / list.length;
  const relative = lufsOf(mean(loud)) + RELATIVE_GATE;
  const kept = loud.filter((ms) => lufsOf(ms) > relative);
  return kept.length ? lufsOf(mean(kept)) : null;
}

/** Interpolation rows for the three in-between points of 4x oversampling: Hann-windowed sinc, unit DC gain. */
const PHASES = [1, 2, 3].map((p) => {
  const row = Array.from({ length: TAPS }, (_, j) => {
    const d = p / 4 - (j - (TAPS / 2 - 1)); // distance from the new point to the tap, in input samples
    const sinc = Math.sin(Math.PI * d) / (Math.PI * d);
    return sinc * 0.5 * (1 + Math.cos((2 * Math.PI * d) / TAPS));
  });
  const sum = row.reduce((s, v) => s + v, 0);
  return row.map((v) => v / sum);
});

const BLOCK_PEAK = 16; // samples per block of the skip test below
const ROW_L1 = Math.max(1, ...PHASES.map((row) => row.reduce((s, v) => s + Math.abs(v), 0)));

/** @param {Float32Array} samples @returns {number} highest absolute value after 4x oversampling (linear) */
function truePeakLinear(samples) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const blocks = Math.ceil(samples.length / BLOCK_PEAK);
  const top = new Float32Array(blocks);
  for (let i = 0; i < samples.length; i += 1) top[(i / BLOCK_PEAK) | 0] = Math.max(top[(i / BLOCK_PEAK) | 0], Math.abs(samples[i]));
  for (let b = 0; b < blocks; b += 1) {
    // An interpolated point is a weighted sum of 12 neighbours (at most 6 away): when even that bound cannot pass the peak, skip the block.
    const near = Math.max(top[b], b > 0 ? top[b - 1] : 0, b + 1 < blocks ? top[b + 1] : 0);
    if (near * ROW_L1 <= peak) continue;
    const end = Math.min(samples.length, (b + 1) * BLOCK_PEAK);
    for (let i = b * BLOCK_PEAK; i < end; i += 1) {
      for (const row of PHASES) {
        let acc = 0;
        for (let j = 0; j < TAPS; j += 1) {
          const at = i + j - (TAPS / 2 - 1);
          if (at >= 0 && at < samples.length) acc += samples[at] * row[j];
        }
        peak = Math.max(peak, Math.abs(acc));
      }
    }
  }
  return peak;
}

/** @param {number} linear @returns {number} dB, -Infinity for silence */
const toDb = (linear) => (linear > 0 ? 20 * Math.log10(linear) : -Infinity);

/** @param {Float32Array} samples mono at 48 kHz @returns {{ lufs: number | null, truePeakDb: number }} */
function measureLoudness(samples) {
  return { lufs: integratedLufs(samples), truePeakDb: toDb(truePeakLinear(samples)) };
}

module.exports = { measureLoudness, integratedLufs, truePeakLinear, toDb, RATE };
