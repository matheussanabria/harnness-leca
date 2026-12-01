// @ts-check
"use strict";
/**
 * EP-28.12: merges the top clips of every model (both arms), joins windows that overlap in half or more, shuffles with a
 * fixed seed and writes modelos/revisao.html (blind), chave.json and resultados.json.
 * With `--score <avaliacao.json>` it joins the person's answers with chave.json and prints the acceptance per model.
 */
const fs = require("fs");
const path = require("path");
const { renderReview } = require("./sugestao-review-html");
const { OUT_MODELS, TOP, writeModels, readResults, isComplete } = require("./sugestao-modelos-common");

const SEED = 28120;

function rng(/** @type {number} */ seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const same = (/** @type {any} */ a, /** @type {any} */ b) =>
  Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs) >= 0.5 * Math.min(a.endMs - a.startMs, b.endMs - b.startMs);

function build() {
  const everything = readResults();
  const results = everything.filter(isComplete);
  const incomplete = everything.filter((r) => !isComplete(r)).map((r) => ({ mode: r.mode, answered: r.answered, chunks: r.chunks }));
  const all = results.flatMap((r) => r.clips.map((/** @type {any} */ c) => ({ ...c, mode: r.mode }))).sort((a, b) => a.startMs - b.startMs);
  if (!all.length) throw new Error("no clips yet: run run-modelos.js first");
  /** @type {any[]} */ const groups = [];
  for (const c of all) {
    const g = groups.find((x) => same(x, c));
    if (g) g.items.push(c);
    else groups.push({ startMs: c.startMs, endMs: c.endMs, items: [c] });
  }
  // The page shows the span that covers every merged clip, so no model is judged on a cut-off version of its own.
  for (const g of groups) {
    g.startMs = Math.min(...g.items.map((/** @type {any} */ x) => x.startMs));
    g.endMs = Math.max(...g.items.map((/** @type {any} */ x) => x.endMs));
  }
  const rand = rng(SEED);
  for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [groups[i], groups[j]] = [groups[j], groups[i]]; }
  const clips = groups.map((g, i) => ({
    n: i + 1, startMs: g.startMs, endMs: g.endMs, reason: [...new Set(g.items.map((/** @type {any} */ x) => x.reason))].join(" | "),
    modes: [...new Set(g.items.map((/** @type {any} */ x) => x.mode))],
  }));
  const opts = { storageKey: "avaliacao-spike-modelos-rascunho", fileName: "avaliacao-spike-modelos.json", fallback: true };
  fs.writeFileSync(path.join(OUT_MODELS, "revisao.html"), renderReview(clips, "../../../bruto/live-gta.mp4", opts), "utf8");
  writeModels("chave.json", { note: "Do not open before the review: maps each clip number to the models that suggested it.", seed: SEED, clips: clips.map(({ n, startMs, endMs, modes }) => ({ n, startMs, endMs, modes })) });
  const summary = results.map(({ answers, per, allCandidates, ...r }) => r);
  writeModels("resultados.json", { clipsPerModel: TOP, seed: SEED, clipsBeforeMerge: all.length, clipsAfterMerge: clips.length, models: summary, incomplete });
  console.log(`revisao.html: ${clips.length} clips from ${all.length} (${results.length} results, ${incomplete.length} incomplete left out)`);
}

function score(/** @type {string} */ file) {
  const answers = JSON.parse(fs.readFileSync(file, "utf8"));
  const { clips } = JSON.parse(fs.readFileSync(path.join(OUT_MODELS, "chave.json"), "utf8"));
  /** @type {Record<string, { good: number, reviewed: number }>} */ const per = {};
  for (const c of clips) {
    const verdict = answers[c.n]?.avaliacao;
    for (const m of c.modes) {
      per[m] ||= { good: 0, reviewed: 0 };
      if (verdict) { per[m].reviewed++; if (verdict === "good") per[m].good++; }
    }
  }
  for (const [m, r] of Object.entries(per)) console.log(`${m}: ${r.good} good of ${r.reviewed} reviewed`);
}

const at = process.argv.indexOf("--score");
if (at >= 0) score(process.argv[at + 1]); else build();
