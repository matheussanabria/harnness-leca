// @ts-check
"use strict";
/**
 * EP-28.10 round 3, step 2 and 3: candidate windows (local, no model) and their frames.
 * Per 10 s window: reaction strength (round 2), scene-change count plus mean visual activity (cenas.json) and speech
 * (words). Each signal becomes a percentile rank (0..1), combined 0.4 / 0.4 / 0.2 (speech is sparse in this live).
 * The top windows become 40 s candidates (15 s of context before the 10 s window, 15 s after), non-overlapping.
 * Then 4 frames per candidate (start, 1/3, 2/3, end), 480 px wide, JPEG quality 5, one ffmpeg call per frame.
 */
const path = require("path");
const { spawnSync } = require("child_process");
const fs = require("fs");
const { loadInput } = require("./sugestao-common");
const { loadReactions, pickTop2 } = require("./sugestao-r2-common");
const { OUT3, VIDEO, ffmpegPath, readJson, writeOut3, windowText, fmt } = require("./sugestao-r3-common");

const WIN = 10, N_CAND = 15;
const W = { reaction: 0.4, scene: 0.4, speech: 0.2 };

/** Percentile rank of each value inside the array (zero stays zero). @param {number[]} xs */
function ranks(xs) {
  const sorted = [...xs].sort((a, b) => a - b);
  const first = new Map();
  sorted.forEach((v, i) => { if (!first.has(v)) first.set(v, i); });
  return xs.map((v) => (v === 0 ? 0 : (first.get(v) || 0) / Math.max(1, xs.length - 1)));
}

function build() {
  const input = loadInput();
  const { events } = loadReactions();
  const { changes, activity } = readJson(path.join(OUT3, "cenas.json"));
  const n = Math.floor(input.durationMs / 1000 / WIN);
  const reac = new Array(n).fill(0), chg = new Array(n).fill(0), act = new Array(n).fill(0), words = new Array(n).fill(0);
  for (const e of events) { const i = Math.floor(e.peakS / WIN); if (i < n) reac[i] += e.jumpDb * (e.strength === "forte" ? 1.5 : 1) * (e.shoutLike ? 1.3 : 1); }
  for (const t of changes) { const i = Math.floor(t / WIN); if (i < n) chg[i]++; }
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * WIN; k < (i + 1) * WIN; k++) s += activity[k] || 0; act[i] = s / WIN; }
  for (const w of input.words) { const i = Math.floor(w.startMs / 1000 / WIN); if (i < n) words[i]++; }
  const rR = ranks(reac), rC = ranks(chg), rA = ranks(act), rW = ranks(words);
  const cands = reac.map((_, i) => ({
    startMs: i * WIN * 1000 - 15000, endMs: (i + 1) * WIN * 1000 + 15000, reason: "",
    score: W.reaction * rR[i] + W.scene * (0.6 * rC[i] + 0.4 * rA[i]) + W.speech * rW[i],
    sig: { reaction: +reac[i].toFixed(1), changes: chg[i], activity: +act[i].toFixed(3), words: words[i] },
  }));
  return pickTop2(cands, input.durationMs, N_CAND).map((c, k) => {
    const rs = events.filter((e) => e.peakS * 1000 >= c.startMs && e.peakS * 1000 < c.endMs);
    return {
      id: k + 1, startMs: c.startMs, endMs: c.endMs, score: +c.score.toFixed(3), signals: /** @type {any} */ (c).sig,
      text: windowText(input.sentences, c.startMs, c.endMs).slice(0, 1500),
      reactions: rs.map((e) => `[REACAO ${e.strength}, segundo ${e.peakS}, +${e.jumpDb} dB${e.shoutLike ? ", parece grito ou risada" : ""}]`).join("\n"),
      /** @type {string[]} */ frames: [],
    };
  });
}

/** @param {{ id: number, startMs: number, endMs: number }} c */
function extractFrames(c) {
  const dur = c.endMs - c.startMs, names = [];
  [0, 1 / 3, 2 / 3, 1].forEach((f, k) => {
    const t = (c.startMs + Math.min(dur - 500, dur * f)) / 1000;
    const name = `c${String(c.id).padStart(2, "0")}-f${k + 1}.jpg`;
    const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", "-ss", t.toFixed(2), "-i", VIDEO, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "5", path.join(OUT3, name)], { shell: false, windowsHide: true });
    if (r.status === 0) names.push(name); else console.error(`frame failed ${name}`);
  });
  return names;
}

if (require.main === module) {
  fs.mkdirSync(OUT3, { recursive: true });
  const t0 = Date.now();
  const cands = build();
  for (const c of cands) c.frames = extractFrames(c);
  writeOut3("candidatos.json", { weights: W, windowS: WIN, wallMs: Date.now() - t0, candidates: cands });
  for (const c of cands) console.log(`#${c.id} ${fmt(c.startMs)}-${fmt(c.endMs)} score ${c.score} reac ${c.signals.reaction} cenas ${c.signals.changes} palavras ${c.signals.words} frames ${c.frames.length}`);
}
