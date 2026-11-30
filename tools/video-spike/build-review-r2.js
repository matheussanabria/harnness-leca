// @ts-check
"use strict";
/**
 * EP-28.10 round 2: merges the clips of both round-2 modes, joins overlaps, shuffles with a fixed seed and writes
 * rodada-2/revisao.html (blind; Blob download plus a copyable textarea), chave.json and resultados.json.
 */
const fs = require("fs");
const path = require("path");
const { OUT2, readJson, writeOut2, N2 } = require("./sugestao-r2-common");
const { renderReview } = require("./sugestao-review-html");

const MODES = ["rules-audio-v2", "haiku-viral"];
const SEED = 28102;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const results = {};
for (const m of MODES) {
  const f = path.join(OUT2, `modo-${m}.json`);
  if (fs.existsSync(f)) results[m] = readJson(f); else console.warn(`warning: ${f} missing, mode ${m} left out`);
}

const all = Object.entries(results).flatMap(([mode, r]) => r.clips.map((c) => ({ ...c, mode }))).sort((a, b) => a.startMs - b.startMs);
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

const opts = { storageKey: "avaliacao-spike-r2-rascunho", fileName: "avaliacao-spike-r2.json", fallback: true };
fs.writeFileSync(path.join(OUT2, "revisao.html"), renderReview(clips, "../../../bruto/live-gta.mp4", opts), "utf8");
writeOut2("chave.json", { note: "Do not open before the review: maps each clip number to the modes that suggested it.", seed: SEED, clips: clips.map(({ n, startMs, endMs, modes }) => ({ n, startMs, endMs, modes })) });
const perMode = {};
for (const [m, r] of Object.entries(results)) { const { raw, allCandidates, ...rest } = r; perMode[m] = rest; }
writeOut2("resultados.json", { clipsPerMode: N2, seed: SEED, review: { clipsBeforeMerge: all.length, clipsAfterMerge: clips.length }, modes: perMode });
console.log(`revisao.html: ${clips.length} clips from ${all.length} (modes: ${Object.keys(results).join(", ")})`);
