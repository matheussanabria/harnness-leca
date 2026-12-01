// @ts-check
"use strict";
/**
 * EP-28.12, text arm: one model over the whole live with the PRODUCT prompt, parser and selection (EP-28.03).
 * Sends transcript TEXT and reaction markers to the model's provider; run only with the person's consent
 * (given 2026-12-01 for Claude, free OpenCode models, OpenRouter and Groq). Never audio, video or frames.
 * Usage: node tools/video-spike/run-modelos.js <claude:model | opencode:provider/model>
 * Answers are saved per chunk, so a rerun only asks the chunks that failed or are missing.
 */
const fs = require("fs");
const path = require("path");
const { buildChunks, buildPrompt, parseAnswer } = require("../../ui/server/services/video-suggest-prompt.service");
const { selectClips } = require("../../ui/server/services/video-suggest-select.service");
const { OUT_MODELS, TOP, parseSpec, loadModelInput, askModel, writeModels } = require("./sugestao-modelos-common");

const MAX_FAILS_IN_A_ROW = 3; // a provider without balance or quota fails every chunk: stop early

async function main(/** @type {string} */ arg) {
  const spec = parseSpec(arg);
  const { words, durationMs, markers } = loadModelInput();
  const chunks = buildChunks(words, markers, durationMs);
  const file = `texto-${spec.slug}.json`;
  const previous = fs.existsSync(path.join(OUT_MODELS, file)) ? JSON.parse(fs.readFileSync(path.join(OUT_MODELS, file), "utf8")) : null;
  /** @type {any[]} */ const answers = previous?.answers || [];
  const log = (/** @type {string} */ m) => console.log(`${new Date().toISOString()} [${arg}] ${m}`);
  log(`start chunks=${chunks.length} markers=${markers.length}`);

  const save = () => {
    const found = chunks.flatMap((c, i) => (answers[i]?.text ? parseAnswer(answers[i].text, c) : []));
    const { clips, leftOut } = selectClips(found, { durationMs, words, count: TOP });
    const done = answers.filter(Boolean);
    const costs = done.map((a) => a.costUsd).filter((c) => typeof c === "number");
    writeModels(file, {
      mode: arg, arm: "texto", chunks: chunks.length, answered: done.filter((a) => a.text).length,
      wallMs: done.reduce((n, a) => n + (a.ms || 0), 0), reportedCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
      candidates: found.length, leftOut, scores: found.map((c) => c.score).sort((a, b) => b - a), clips, allCandidates: found, answers,
    });
    return { clips, found };
  };

  let fails = 0;
  for (const [i, chunk] of chunks.entries()) {
    if (answers[i]?.text) continue;
    const t0 = Date.now();
    try {
      const r = await askModel(spec, buildPrompt(chunk));
      answers[i] = { ...r, ms: Date.now() - t0 };
      fails = 0;
      log(`chunk ${i + 1}/${chunks.length}: ${parseAnswer(r.text, chunk).length} moments in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    } catch (err) {
      answers[i] = { text: "", error: String(/** @type {Error} */ (err).message).slice(0, 300), ms: Date.now() - t0 };
      log(`chunk ${i + 1}/${chunks.length} FAILED ${answers[i].error}`);
      if (++fails >= MAX_FAILS_IN_A_ROW) { log("stopping: too many failures in a row"); break; }
    }
    save();
  }
  const { clips, found } = save();
  log(`done answered=${answers.filter((a) => a?.text).length}/${chunks.length} candidates=${found.length} clips=${clips.length}`);
}

const arg = process.argv[2];
if (!arg) { console.error("Usage: node tools/video-spike/run-modelos.js <claude:model | opencode:provider/model>"); process.exit(2); }
main(arg).catch((e) => { console.error(`FAILED ${e && e.message}`); process.exit(1); });
