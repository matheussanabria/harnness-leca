// @ts-check
"use strict";
/**
 * EP-28.12: merges the top clips of every model (both arms), joins windows that overlap in half or more, shuffles with a
 * fixed seed and writes modelos/revisao.html (blind, grade 1 to 5), chave.json and resultados.json.
 * With `--score <notas.json>` it joins the person's answers with chave.json and prints the grades per model.
 */
const fs = require("fs");
const path = require("path");
const { renderGrades } = require("./sugestao-notas-html");
const { OUT_MODELS, TOP, writeModels, readResults, isComplete } = require("./sugestao-modelos-common");
const { WORK } = require("./sugestao-common");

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
  const videoDir = path.dirname(WORK), id = path.basename(videoDir);
  const source = fs.readdirSync(path.join(videoDir, "bruto")).find((n) => /\.(mp4|mov|mkv|webm)$/i.test(n));
  if (!source) throw new Error(`no recording in ${path.join(videoDir, "bruto")}`);
  const videoRel = path.relative(OUT_MODELS, path.join(videoDir, "bruto", source)).split(path.sep).map(encodeURIComponent).join("/");
  const opts = { videoRel, storageKey: `notas-spike-${id}`, fileName: `notas-${id}.json` };
  fs.writeFileSync(path.join(OUT_MODELS, "revisao.html"), renderGrades(clips, opts), "utf8");
  writeModels("chave.json", { note: "Do not open before the review: maps each clip number to the models that suggested it.", seed: SEED, clips: clips.map(({ n, startMs, endMs, modes }) => ({ n, startMs, endMs, modes })) });
  const summary = results.map(({ answers, per, allCandidates, ...r }) => r);
  writeModels("resultados.json", { clipsPerModel: TOP, seed: SEED, clipsBeforeMerge: all.length, clipsAfterMerge: clips.length, models: summary, incomplete });
  console.log(`revisao.html: ${clips.length} clips from ${all.length} (${results.length} results, ${incomplete.length} incomplete left out)`);
}

/** Mean grade and how many clips got 4 or 5, per model. */
function score(/** @type {string} */ file) {
  const answers = JSON.parse(fs.readFileSync(file, "utf8"));
  const { clips } = JSON.parse(fs.readFileSync(path.join(OUT_MODELS, "chave.json"), "utf8"));
  /** @type {Record<string, number[]>} */ const per = {};
  for (const c of clips) {
    const grade = answers[c.n]?.grade;
    for (const m of c.modes) {
      per[m] ||= [];
      if (grade) per[m].push(grade);
    }
  }
  const mean = (/** @type {number[]} */ g) => (g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0);
  for (const [m, g] of Object.entries(per).sort((a, b) => mean(b[1]) - mean(a[1]))) {
    console.log(`${m}: mean ${mean(g).toFixed(2)} of 5, ${g.filter((x) => x >= 4).length} of ${g.length} graded 4 or 5`);
  }
}

const at = process.argv.indexOf("--score");
if (at >= 0) score(process.argv[at + 1]); else build();
