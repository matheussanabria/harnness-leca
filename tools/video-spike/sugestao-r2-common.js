// @ts-check
"use strict";
/**
 * EP-28.10 spike, round 2: shared pieces (output folder, 20-60 s clip fitting, reaction file loading).
 * Round-1 files in trabalho/spike-sugestao/ are never written here.
 */
const fs = require("fs");
const path = require("path");
const { OUT, WORK, readJson, fmt } = require("./sugestao-common");

const OUT2 = path.join(OUT, "rodada-2");
const N2 = 5;
const MIN2 = 20000;
const MAX2 = 60000;

/** @param {string} name @param {any} data */
function writeOut2(name, data) {
  fs.mkdirSync(OUT2, { recursive: true });
  fs.writeFileSync(path.join(OUT2, name), JSON.stringify(data, null, 2), "utf8");
}

/** Fits [startMs, endMs] into 20-60 s around its centre, inside the media. */
function fit2(startMs, endMs, durationMs) {
  const dur = Math.max(MIN2, Math.min(MAX2, endMs - startMs));
  let s = Math.round((startMs + endMs) / 2 - dur / 2);
  if (s < 0) s = 0;
  if (s + dur > durationMs) s = Math.max(0, durationMs - dur);
  return { startMs: s, endMs: s + dur };
}

const overlap = (a, b) => a.startMs < b.endMs && b.startMs < a.endMs;

/**
 * Best scores first, 20-60 s, no overlap with an already chosen clip.
 * @param {{ startMs: number, endMs: number, score: number, reason: string }[]} cands @param {number} durationMs
 */
function pickTop2(cands, durationMs, n = N2) {
  const fitted = cands.map((c) => ({ ...c, ...fit2(c.startMs, c.endMs, durationMs) })).sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of fitted) {
    if (chosen.length >= n) break;
    if (!chosen.some((o) => overlap(o, c))) chosen.push(c);
  }
  return chosen.sort((a, b) => a.startMs - b.startMs);
}

/** @returns {{ events: any[], stats: any }} */
const loadReactions = () => readJson(path.join(OUT2, "reacoes.json"));

module.exports = { OUT2, WORK, N2, MIN2, MAX2, writeOut2, fit2, pickTop2, loadReactions, readJson, fmt };
