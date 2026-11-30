// @ts-check
"use strict";
/**
 * EP-28.10 round 2: audio reaction detector, computed in Node from the 16 kHz mono PCM (no ffmpeg, no shell).
 * Per second: loudness (reused from sugestao-audio), zero-crossing rate (ZCR) and a brightness proxy
 * (energy of the first difference / energy of the signal, which grows with high-frequency content).
 * A reaction is a run of seconds whose loudness jumps above the median of the previous 120 s.
 * "Shout/laugh-like" = jump plus ZCR and brightness clearly above their own rolling medians (rough cue, not a classifier).
 */
const fs = require("fs");
const path = require("path");
const { loudnessPerSecond } = require("./sugestao-audio");
const { WORK, OUT2, writeOut2, fmt } = require("./sugestao-r2-common");

const BASE_S = 120;
const JUMP_DB = 6;
const FLOOR_DB = -35;

/** ZCR and brightness per second. @param {string} file @returns {{ zcr: number[], bright: number[] }} */
function spectralPerSecond(file) {
  const fd = fs.openSync(file, "r");
  try {
    const head = Buffer.alloc(4096);
    fs.readSync(fd, head, 0, 4096, 0);
    const at = head.indexOf("data");
    const offset = at + 8, rate = 16000;
    const block = Buffer.alloc(rate * 2 * 30);
    const zcr = [], bright = [];
    let pos = offset;
    for (;;) {
      const n = fs.readSync(fd, block, 0, block.length, pos);
      if (n < rate * 2) break;
      pos += n;
      const x = new Int16Array(block.buffer, block.byteOffset, Math.floor(n / 2));
      for (let s = 0; s + rate <= x.length; s += rate) {
        let z = 0, e = 0, d = 0;
        for (let i = s + 1; i < s + rate; i++) {
          const a = x[i], b = x[i - 1];
          if ((a >= 0) !== (b >= 0)) z++;
          e += a * a; d += (a - b) * (a - b);
        }
        zcr.push(z / rate);
        bright.push(e > 0 ? d / e : 0);
      }
    }
    return { zcr, bright };
  } finally { fs.closeSync(fd); }
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Rolling median of the previous BASE_S values (excludes the current one). */
function rolling(xs) {
  return xs.map((_, i) => (i < 30 ? median(xs.slice(0, Math.max(1, i))) : median(xs.slice(Math.max(0, i - BASE_S), i))));
}

function detect() {
  const wav = path.join(WORK, "audio-16k.wav");
  const db = loudnessPerSecond(wav).map((v) => Math.max(v, -60)); // clamp digital silence
  const { zcr, bright } = spectralPerSecond(wav);
  const bDb = rolling(db), bZ = rolling(zcr), bB = rolling(bright);
  const flagged = db.map((v, i) => i >= 30 && v - bDb[i] >= JUMP_DB && v >= FLOOR_DB && bDb[i] >= -50);
  const events = [];
  for (let i = 0; i < db.length; i++) {
    if (!flagged[i]) continue;
    let j = i, last = i;
    while (j < db.length && j - last <= 2) { if (flagged[j]) last = j; j++; }
    const idx = [];
    for (let k = i; k <= last; k++) idx.push(k);
    const jumps = idx.map((k) => db[k] - bDb[k]);
    const peakAt = idx[jumps.indexOf(Math.max(...jumps))];
    const zr = mean(idx.map((k) => zcr[k] / (bZ[k] || 1e-6)));
    const br = mean(idx.map((k) => bright[k] / (bB[k] || 1e-6)));
    const jump = Math.max(...jumps), dur = last - i + 1;
    const shoutLike = zr >= 1.25 && br >= 1.4 && dur >= 2;
    const strong = jump >= 12 || (jump >= 9 && dur >= 3) || (jump >= 8 && shoutLike);
    events.push({ startS: i, endS: last + 1, peakS: peakAt, durS: dur, jumpDb: +jump.toFixed(1), peakDb: +db[peakAt].toFixed(1), zcrRatio: +zr.toFixed(2), brightRatio: +br.toFixed(2), shoutLike, strength: strong ? "forte" : "media" });
    i = last;
  }
  return { events, secs: db.length };
}

if (require.main === module) {
  const t0 = Date.now();
  const { events, secs } = detect();
  const strong = events.filter((e) => e.strength === "forte");
  const stats = { seconds: secs, events: events.length, strong: strong.length, shoutLike: events.filter((e) => e.shoutLike).length, jumpDb: JUMP_DB, baselineS: BASE_S, floorDb: FLOOR_DB, wallMs: Date.now() - t0 };
  writeOut2("reacoes.json", { stats, events });
  console.log(JSON.stringify(stats));
  for (const e of strong.slice(0, 15)) console.log(`  ${fmt(e.peakS * 1000)} +${e.jumpDb} dB dur ${e.durS}s zcr x${e.zcrRatio} bright x${e.brightRatio}`);
  console.log(`out: ${OUT2}`);
}

module.exports = { detect };
