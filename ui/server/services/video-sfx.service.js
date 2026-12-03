// @ts-check
"use strict";
/**
 * Sound effects made by synthesis (EP-30.09, from the EP-30.07 spike): no third-party file, so no licence to carry.
 * Deterministic: the noise comes from a seeded generator (never Math.random), so a name always gives the same samples.
 * Every effect is normalised to a -1 dB peak, so none clips and the levels are comparable.
 */

const RATE = 44100;
const PEAK = 0.89; // -1 dBFS

/** Seeded noise in [-1, 1]. @param {number} [seed] */
function noise(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 0xffffffff) * 2 - 1; };
}

/** @param {number} sec @param {(t: number) => number} fn */
const make = (sec, fn) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => fn(i / RATE));
/** Attack then exponential decay. @param {number} t @param {number} attack @param {number} decay */
const env = (t, attack, decay) => Math.min(1, t / attack) * Math.exp(-t / decay);

/** @type {Record<string, () => Float32Array>} */
const EFFECTS = {
  click: () => { const n = noise(1); return make(0.06, (t) => n() * env(t, 0.001, 0.008) * 0.8); },
  pop: () => make(0.14, (t) => Math.sin(2 * Math.PI * (420 - 900 * t) * t) * env(t, 0.002, 0.04) * 0.9),
  whoosh: () => {
    const n = noise(7);
    let lp = 0;
    return make(0.5, (t) => { const k = 0.05 + 0.5 * Math.sin((Math.PI * t) / 0.5); lp += k * (n() - lp); return lp * Math.sin((Math.PI * t) / 0.5) * 1.3; });
  },
  typing: () => {
    const out = new Float32Array(Math.round(0.5 * RATE));
    const n = noise(3);
    for (let k = 0; k < 6; k += 1) {
      const at = Math.round(k * 0.08 * RATE);
      for (let i = 0; i < 0.025 * RATE && at + i < out.length; i += 1) out[at + i] += n() * env(i / RATE, 0.0008, 0.005) * 0.6;
    }
    return out;
  },
  stamp: () => { const n = noise(5); return make(0.35, (t) => (Math.sin(2 * Math.PI * 90 * t) * env(t, 0.002, 0.09) + n() * env(t, 0.001, 0.01) * 0.5) * 0.7); },
};

const EFFECT_NAMES = Object.freeze(Object.keys(EFFECTS));

/** @param {string} name @returns {boolean} */
const hasEffect = (name) => Object.prototype.hasOwnProperty.call(EFFECTS, name);

/**
 * @param {string} name one of EFFECT_NAMES
 * @returns {{ samples: Float32Array, rate: number }} mono samples peaking at -1 dB
 */
function renderEffect(name) {
  if (!hasEffect(name)) throw new Error(`Unknown sound effect "${name}"; known: ${EFFECT_NAMES.join(", ")}.`);
  const raw = EFFECTS[name]();
  let peak = 0;
  for (const v of raw) peak = Math.max(peak, Math.abs(v));
  const gain = PEAK / (peak || 1);
  return { samples: raw.map((v) => v * gain), rate: RATE };
}

/** @param {string} name @returns {Buffer} the effect as a 16-bit mono WAV */
function effectWav(name) {
  const { samples, rate } = renderEffect(name);
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(v * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8, "latin1"); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36, "latin1"); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

module.exports = { EFFECT_NAMES, hasEffect, renderEffect, effectWav, RATE };
