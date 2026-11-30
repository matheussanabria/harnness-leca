// @ts-check
"use strict";
/**
 * EP-28.10 round 3: merges the top-5 clips of the visual modes, joins overlaps, shuffles with a fixed seed and writes
 * rodada-3/revisao.html (blind; mode hidden, reasons collapsed), chave.json and resultados.json.
 */
const fs = require("fs");
const path = require("path");
const { OUT3, writeOut3, readJson } = require("./sugestao-r3-common");
const { loadInput } = require("./sugestao-common");
const { fit2 } = require("./sugestao-r2-common");
const { renderReview } = require("./sugestao-review-html");

const MODES = ["haiku-vision", "qwen-vision"];
const SEED = 28103;

/** @param {number} seed */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const { durationMs } = loadInput();
/** @type {Record<string, any>} */
const results = {};
for (const m of MODES) {
  const f = path.join(OUT3, `modo-${m}.json`);
  if (fs.existsSync(f)) results[m] = readJson(f); else console.warn(`warning: ${f} missing, mode ${m} left out`);
}

const all = Object.entries(results).flatMap(([mode, r]) => r.top.map((/** @type {any} */ t) => {
  const f = fit2(t.startMs, t.endMs, durationMs);
  return { ...f, mode, reason: `O que acontece: ${t.what || "(sem descrição)"} Gancho: ${t.hook || "(sem)"} Nota do modelo: ${t.score}/10.` };
})).sort((a, b) => a.startMs - b.startMs);
/** @type {{ startMs: number, endMs: number, items: any[] }[]} */
const groups = [];
for (const c of all) {
  const g = groups[groups.length - 1];
  if (g && c.startMs < g.endMs) { g.endMs = Math.max(g.endMs, c.endMs); g.items.push(c); }
  else groups.push({ startMs: c.startMs, endMs: c.endMs, items: [c] });
}
const rand = rng(SEED);
for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [groups[i], groups[j]] = [groups[j], groups[i]]; }
const clips = groups.map((g, i) => {
  const reasons = g.items.map((x) => x.reason);
  for (let k = reasons.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [reasons[k], reasons[j]] = [reasons[j], reasons[k]]; }
  return { n: i + 1, startMs: g.startMs, endMs: g.endMs, reason: [...new Set(reasons)].join(" | "), modes: [...new Set(g.items.map((x) => x.mode))] };
});

const opts = { storageKey: "avaliacao-spike-r3-rascunho", fileName: "avaliacao-spike-r3.json", fallback: true };
fs.writeFileSync(path.join(OUT3, "revisao.html"), renderReview(clips, "../../../bruto/live-gta.mp4", opts), "utf8");
writeOut3("chave.json", { note: "Do not open before the review: maps each clip number to the modes that suggested it.", seed: SEED, clips: clips.map(({ n, startMs, endMs, modes }) => ({ n, startMs, endMs, modes })) });
/** @type {Record<string, any>} */
const perMode = {};
for (const [m, r] of Object.entries(results)) { const { per, ...rest } = r; perMode[m] = rest; }
writeOut3("resultados.json", { seed: SEED, review: { clipsBeforeMerge: all.length, clipsAfterMerge: clips.length }, modes: perMode });
console.log(`revisao.html: ${clips.length} clips from ${all.length} (modes: ${Object.keys(results).join(", ")})`);
