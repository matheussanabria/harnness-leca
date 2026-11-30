// @ts-check
"use strict";
/**
 * EP-28.10 spike: merges the clips of every mode, joins overlapping ones, shuffles with a fixed seed, and writes
 * revisao.html (blind), chave.json (clip -> modes, kept apart) and resultados.json (per mode numbers).
 */
const fs = require("fs");
const path = require("path");
const { OUT, readJson, writeOut, N } = require("./sugestao-common");
const { renderReview } = require("./sugestao-review-html");

const MODES = ["rules", "rules-audio", "ollama", "external"];
const SEED = 28010;

/** Deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const results = {};
for (const m of MODES) {
  const f = path.join(OUT, `modo-${m}.json`);
  if (fs.existsSync(f)) results[m] = readJson(f);
  else console.warn(`warning: ${f} is missing, mode ${m} is left out`);
}

// Join overlapping clips into one range; remember which modes (and reasons) each range came from.
const all = Object.entries(results).flatMap(([mode, r]) => r.clips.map((c) => ({ ...c, mode })));
all.sort((a, b) => a.startMs - b.startMs);
const groups = [];
for (const c of all) {
  const g = groups[groups.length - 1];
  if (g && c.startMs < g.endMs) { g.endMs = Math.max(g.endMs, c.endMs); g.items.push(c); }
  else groups.push({ startMs: c.startMs, endMs: c.endMs, items: [c] });
}

// Fisher-Yates with the fixed seed.
const rand = rng(SEED);
for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [groups[i], groups[j]] = [groups[j], groups[i]]; }

const clips = groups.map((g, i) => {
  const reasons = g.items.map((x) => x.reason);
  for (let k = reasons.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [reasons[k], reasons[j]] = [reasons[j], reasons[k]]; }
  return { n: i + 1, startMs: g.startMs, endMs: g.endMs, reason: [...new Set(reasons)].join(" | "), modes: [...new Set(g.items.map((x) => x.mode))] };
});

fs.writeFileSync(path.join(OUT, "revisao.html"), renderReview(clips, "../../bruto/live-gta.mp4"), "utf8");
writeOut("chave.json", { note: "Do not open before the review: maps each clip number to the modes that suggested it.", seed: SEED, clips: clips.map(({ n, startMs, endMs, modes }) => ({ n, startMs, endMs, modes })) });

const perMode = {};
for (const [m, r] of Object.entries(results)) {
  const { raw, ...rest } = r;
  perMode[m] = { ...rest, rawChunks: raw ? raw.length : undefined };
}
writeOut("resultados.json", {
  clipsPerMode: N, seed: SEED,
  costNote: "to fill from the official pricing page of the provider (link and date); the CLI-reported value, if any, is in modes.external.reportedCostUsd",
  review: { clipsBeforeMerge: all.length, clipsAfterMerge: clips.length },
  modes: perMode,
});
console.log(`revisao.html: ${clips.length} clips from ${all.length} (modes: ${Object.keys(results).join(", ")})`);
