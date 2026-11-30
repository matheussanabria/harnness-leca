// @ts-check
"use strict";
// Batch of clips (EP-28.05): approving the clip list starts one `clips` job; the state of every clip is in
// trabalho/lote.json. The POST passes the same-origin guard. Answers carry no absolute paths.
const os = require("os");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue, view } = require("./video.controller");
const { planBatch, newBatch, readBatch, writeBatch, patchBatch } = require("../services/video-batch.service");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");
const fs = require("fs");

const BATCH_TIMEOUT_MS = 6 * 60 * 60 * 1000;

/** POST /api/project/:slug/video/:id/clips/render  { rev }  the `rev` of the approved list */
async function apiVideoClipsRender({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const dir = videoDir(getProjects(), slug, id);
    const { source, clips } = planBatch(dir, input?.rev);
    if (!fs.existsSync(resolveInside(dir, source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
    // The state file is written before the job exists: the runner and the panel both read it.
    writeBatch(dir, newBatch(clips, { rev: input.rev, by: os.userInfo().username, at: new Date().toISOString() }));
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind: "clips", request: { source, clips } }, timeoutMs: BATCH_TIMEOUT_MS });
    const batch = patchBatch(dir, (doc) => { doc.jobId = job.id; });
    return send(res, 202, { ok: true, job: view(job), batch });
  } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/clips/batch  `batch` is null when none was started */
async function apiVideoClipsBatch({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, batch: readBatch(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoClipsRender, apiVideoClipsBatch };
