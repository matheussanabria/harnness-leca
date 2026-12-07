// @ts-check
"use strict";
// Batch of clips (EP-28.05): approving the clip list starts one `clips` job; the state of every clip is in
// trabalho/lote.json. The POST passes the same-origin guard. Answers carry no absolute paths.
const os = require("os");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue, view } = require("./video.controller");
const { planBatch, newBatch, readBatch, writeBatch, patchBatch, queuedItem } = require("../services/video-batch.service");
const { planRetry } = require("../services/video-batch-retry.service");
const { batchView } = require("../services/video-batch-view.service");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");
const fs = require("fs");

const BATCH_TIMEOUT_MS = 6 * 60 * 60 * 1000;

/** POST /api/project/:slug/video/:id/clips/render  { rev }  the `rev` of the approved list */
async function apiVideoClipsRender({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const dir = videoDir(getProjects(), slug, id);
    const { source, clips, leftOut } = planBatch(dir, input?.rev);
    if (!fs.existsSync(resolveInside(dir, source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
    // The state file is written before the job exists: the runner and the panel both read it.
    writeBatch(dir, newBatch(clips, { rev: input.rev, by: os.userInfo().username, at: new Date().toISOString(), source }));
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind: "clips", request: { source, clips } }, timeoutMs: BATCH_TIMEOUT_MS });
    const batch = patchBatch(dir, (doc) => { doc.jobId = job.id; });
    return send(res, 202, { ok: true, job: view(job), batch: batchView(dir, batch), leftOut });
  } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/clips/plan  { rev }  what the render would make, part by part (EP-35.07); renders nothing and writes nothing */
async function apiVideoClipsPlan({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const { clips, leftOut } = planBatch(videoDir(getProjects(), slug, id), input?.rev);
    const outputs = clips.map((c) => ({ id: c.id, ...(c.parentId ? { parentId: c.parentId } : {}), target: c.target, title: c.title, startMs: c.startMs, endMs: c.endMs, durationMs: c.endMs - c.startMs }));
    return send(res, 200, { ok: true, outputs, leftOut });
  } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/clips/batch  `batch` is null when none was started */
async function apiVideoClipsBatch({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, batch: batchView(videoDir(getProjects(), slug, id), readBatch(videoDir(getProjects(), slug, id))) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/clips/batch/retry  { clipIds? }  runs the failed or cancelled clips again */
async function apiVideoClipsBatchRetry({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const dir = videoDir(getProjects(), slug, id);
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
    const { source, clips } = planRetry(dir, input?.clipIds);
    if (!fs.existsSync(resolveInside(dir, source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    // The clips show as queued at once; the runner starts them clean when it picks the job.
    patchBatch(dir, (doc) => { doc.items = doc.items.map((i) => { const c = clips.find((x) => x.id === i.clipId); return c ? queuedItem(c) : i; }); });
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind: "clips", request: { source, clips } }, timeoutMs: BATCH_TIMEOUT_MS });
    const batch = patchBatch(dir, (doc) => { doc.jobId = job.id; });
    return send(res, 202, { ok: true, job: view(job), batch: batchView(dir, batch) });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoClipsRender, apiVideoClipsPlan, apiVideoClipsBatch, apiVideoClipsBatchRetry };
