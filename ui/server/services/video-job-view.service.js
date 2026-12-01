// @ts-check
"use strict";
/** Public view of a video job (no absolute paths): what the job routes and the video state answer. */

/** @param {any} job */
function view(job) {
  const clean = (/** @type {string | undefined} */ text) => text?.split(job.spec.dir).join("").replace(/\\/g, "/");
  const r = job.result;
  return {
    id: job.id, videoId: job.videoId, kind: job.spec.kind || "render", status: job.status, step: job.step, percent: job.percent, code: job.code, error: clean(job.error),
    result: r && { output: r.output, durationMs: r.durationMs, frames: r.frames, timingsMs: r.timingsMs, warnings: r.warnings, check: r.check, cuts: r.cuts, removedMs: r.removedMs, outputMs: r.outputMs, wordCount: r.words, ...(r.kept !== undefined ? { kept: r.kept, leftOut: r.leftOut } : {}) },
    // EP-28.09: additive, present only on a queued job brought back by the restart reconcile.
    ...(job.resumed ? { resumed: true } : {}),
  };
}

module.exports = { view };
