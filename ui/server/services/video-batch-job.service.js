// @ts-check
"use strict";
/**
 * Queue job `clips` (EP-28.05): renders the accepted clips of one source one by one, in list order, each into
 * `saida/recortes/<folder>/final.mp4` with its own check. One failure is recorded and the next clip still runs; cancel
 * stops the current clip and marks the rest `cancelled`. Per-clip state goes to `trabalho/lote.json`; the job itself
 * only carries the overall step and percent. `seam` lets tests replace the render and the check (no ffmpeg).
 */
const fs = require("fs");
const { prepareEdit } = require("./video-render-request.service");
const { renderVideo } = require("./video-render.service");
const { checkAfterRender, reportNames } = require("./video-check.service");
const { queuedItem, outputDirFor, patchBatch, patchItem, clipRequest } = require("./video-batch.service");
const { resolveInside } = require("../../../tools/lib/video/paths");

const seam = { prepareEdit, renderVideo, checkAfterRender };

/** Message for a person, without the absolute path of the video folder. @param {any} err @param {string} dir */
const messageOf = (err, dir) => String(err?.message || err).split(dir).join("").replace(/\\/g, "/").slice(0, 300);

/** Removes the finished file and the check files of a clip that was cancelled before it was complete. @param {string} dir @param {string} output */
function dropClipFiles(dir, output) {
  const names = reportNames(output);
  for (const rel of [output, names.markdown, names.json, names.sheet]) {
    try { fs.unlinkSync(resolveInside(dir, rel)); } catch { /* not written */ }
  }
}

/** @param {{ spec: { dir: string, request: { source: string, clips: import("./video-batch.service").BatchClip[] } }, id?: string }} job
 *  @param {{ signal: AbortSignal, onProgress: (p: { step: string, percent: number }) => void }} ctx */
async function runBatchJob(job, ctx) {
  const { dir, request } = job.spec;
  const { source, clips } = request;
  const totalMs = clips.reduce((sum, c) => sum + (c.endMs - c.startMs), 0) || 1;
  // The clips of this job start clean (queued again); the items of other clips, finished in an earlier run, stay as they are.
  const byId = new Map(clips.map((c) => [c.id, c]));
  patchBatch(dir, (doc) => { doc.items = doc.items.map((i) => { const c = byId.get(i.clipId); return c ? queuedItem(c) : i; }); if (job.id) doc.jobId = job.id; });
  let doneMs = 0;
  /** @type {Record<string, number>} */ const summary = { done: 0, error: 0, cancelled: 0 };

  for (const [index, clip] of clips.entries()) {
    const clipMs = clip.endMs - clip.startMs;
    const label = `recorte ${index + 1} de ${clips.length}`;
    const report = (/** @type {number} */ fraction) => ctx.onProgress({ step: label, percent: Math.min(99, Math.round(((doneMs + clipMs * fraction) / totalMs) * 100)) });
    if (ctx.signal.aborted) { patchItem(dir, clip.id, { status: "cancelled" }); summary.cancelled += 1; continue; }
    patchItem(dir, clip.id, { status: "running" });
    report(0);
    const outputDir = outputDirFor(clip);
    /** @type {string | null} */ let output = null;
    try {
      const edit = await seam.prepareEdit(dir, clipRequest(clip, source));
      const result = await seam.renderVideo(dir, edit, {
        outputDir, signal: ctx.signal, loudnorm: true,
        onProgress: ({ step, percent }) => report(step === "compose" ? percent / 100 : 0),
      });
      output = result.output;
      const check = await seam.checkAfterRender(dir, result.output, { signal: ctx.signal });
      patchItem(dir, clip.id, { status: "done", output: result.output, check, durationMs: result.durationMs });
      summary.done += 1;
    } catch (err) {
      if (ctx.signal.aborted) {
        if (output) dropClipFiles(dir, output); // finished but not checked: nothing half-done stays behind
        patchItem(dir, clip.id, { status: "cancelled", output: null });
        summary.cancelled += 1;
      } else {
        patchItem(dir, clip.id, { status: "error", error: messageOf(err, dir), code: typeof /** @type {any} */ (err)?.code === "string" ? /** @type {any} */ (err).code : "render_failed" });
        summary.error += 1;
      }
    }
    doneMs += clipMs;
  }
  ctx.onProgress({ step: `recorte ${clips.length} de ${clips.length}`, percent: 99 }); // the queue sets 100 when the job ends
  return summary; // counts only; the job view ignores them and the per-clip result is in lote.json
}

module.exports = { runBatchJob, seam };
