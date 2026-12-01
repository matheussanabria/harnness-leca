// @ts-check
"use strict";
/** What a queued video job does, by kind (EP-27.11): render with its check, transcription, automatic cuts, import, a batch of clips or clip suggestions. */
const { prepareEdit } = require("./video-render-request.service");
const { renderVideo } = require("./video-render.service");
const { checkAfterRender } = require("./video-check.service");
const { transcribeVideo } = require("./video-transcribe.service");
const { resolveLocalEngine } = require("./video-transcribe-engine.service");
const { createCuts } = require("./video-cuts.service");
const { runImportJob } = require("./video-import-job.service");
const { runBatchJob } = require("./video-batch-job.service");
const { runSuggestJob } = require("./video-suggest-job.service");

/** @param {any} job @param {{ signal: AbortSignal, onProgress: (p: { step: string, percent: number }) => void }} ctx */
async function runVideoJob(job, ctx) {
  const { dir, request, kind = "render" } = job.spec;
  if (kind === "transcribe") {
    const engine = resolveLocalEngine();
    if (!engine) throw Object.assign(new Error("Motor de transcricao nao encontrado. Rode: node tools/video-doctor.js"), { code: "engine_missing" });
    const r = await transcribeVideo(dir, request.source, {
      engine, model: request.model, language: request.language, signal: ctx.signal,
      onProgress: ({ doneMs, totalMs }) => ctx.onProgress({ step: "transcribe", percent: totalMs ? Math.min(99, Math.round((doneMs / totalMs) * 100)) : 0 }),
    });
    return { words: r.words, durationMs: r.durationMs }; // a count: the text is in transcricao.json
  }
  if (kind === "import") return runImportJob(job, ctx);
  if (kind === "clips") return runBatchJob(job, ctx);
  if (kind === "suggest") return runSuggestJob(job, ctx);
  if (kind === "cuts") {
    const r = await createCuts(dir, request.source, { minPauseMs: request.minPauseMs, padMs: request.padMs });
    return { cuts: r.cuts, removedMs: r.removedMs, outputMs: r.outputMs, warnings: r.warnings };
  }
  const edit = await prepareEdit(dir, request);
  const result = await renderVideo(dir, edit, { signal: ctx.signal, onProgress: ctx.onProgress, timeoutMs: job.timeoutMs, loudnorm: request.loudnorm !== false });
  ctx.onProgress({ step: "check", percent: 0 });
  return { ...result, check: await checkAfterRender(dir, result.output, { signal: ctx.signal }) };
}

module.exports = { runVideoJob };
