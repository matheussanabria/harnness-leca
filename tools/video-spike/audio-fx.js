// @ts-check
// EP-30.07 spike (throwaway): sound effects made by synthesis, no third-party file, so no licence to carry.
// Usage: node tools/video-spike/audio-fx.js <out-folder>. Writes click, pop, whoosh, typing and stamp as 44.1 kHz mono WAV.
const fs = require("fs");
const path = require("path");

const RATE = 44100;
/** Deterministic noise (no Math.random) so the same call writes the same file. */
function noise(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 0xffffffff) * 2 - 1; };
}
/** @param {number} sec @param {(t: number, i: number) => number} fn */
const make = (sec, fn) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => fn(i / RATE, i));
const env = (/** @type {number} */ t, /** @type {number} */ attack, /** @type {number} */ decay) => Math.min(1, t / attack) * Math.exp(-t / decay);

const EFFECTS = {
  click: () => { const n = noise(1); return make(0.06, (t) => n() * env(t, 0.001, 0.008) * 0.8); },
  pop: () => make(0.14, (t) => Math.sin(2 * Math.PI * (420 - 900 * t) * t) * env(t, 0.002, 0.04) * 0.9),
  whoosh: () => { const n = noise(7); let lp = 0; return make(0.5, (t) => { const k = 0.05 + 0.5 * Math.sin((Math.PI * t) / 0.5); lp += k * (n() - lp); return lp * Math.sin((Math.PI * t) / 0.5) * 1.3; }); },
  typing: () => { const out = new Float32Array(Math.round(0.5 * RATE)); const n = noise(3); for (let k = 0; k < 6; k += 1) { const at = Math.round(k * 0.08 * RATE); for (let i = 0; i < 0.025 * RATE && at + i < out.length; i += 1) out[at + i] += n() * env(i / RATE, 0.0008, 0.005) * 0.6; } return out; },
  stamp: () => { const n = noise(5); return make(0.35, (t) => (Math.sin(2 * Math.PI * 90 * t) * env(t, 0.002, 0.09) + n() * env(t, 0.001, 0.01) * 0.5) * 0.7); },
};

/** @param {Float32Array} samples @returns {Buffer} 16-bit mono WAV */
function toWav(samples) {
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const gain = 0.89 / peak; // every effect peaks at -1 dB, so none clips and levels are comparable
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(v * gain * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

if (require.main === module) {
  const out = process.argv[2];
  if (!out) { console.error("usage: node tools/video-spike/audio-fx.js <out-folder>"); process.exit(2); }
  fs.mkdirSync(out, { recursive: true });
  for (const [name, make1] of Object.entries(EFFECTS)) fs.writeFileSync(path.join(out, `${name}.wav`), toWav(make1()));
  console.log(`wrote ${Object.keys(EFFECTS).join(", ")} to ${out}`);
}
module.exports = { EFFECTS, toWav };
