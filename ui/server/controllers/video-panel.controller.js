// @ts-check
"use strict";
// Video panel endpoints (EP-27.11): list videos, read one, fix transcript words, start transcription or cuts, approve.
const os = require("os");
const fs = require("fs");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue } = require("./video.controller");
const { listVideos, videoState, readWords, correctWords } = require("../services/video-panel-state.service");
const { approve } = require("../services/video-approval.service");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");

const JOB_FIELDS = { transcribe: ["source", "model", "language"], cuts: ["source", "minPauseMs", "padMs"] };

/** @param {any} req */
const body = (req) => readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });

/** GET /api/project/:slug/videos */
async function apiVideoList({ res, params: [slug] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, videos: listVideos(getProjects(), slug) }); } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/state */
async function apiVideoState({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, state: videoState(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/words */
async function apiVideoWords({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, ...readWords(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/words  { changes: [{ index, text }] } */
async function apiVideoWordsFix({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const { changes } = await body(req);
    return send(res, 200, { ok: true, ...correctWords(videoDir(getProjects(), slug, id), changes) });
  } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/jobs  { kind: "transcribe" | "cuts", source, ... } */
async function apiVideoJobStart({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await body(req);
    const kind = String(input?.kind);
    if (!Object.hasOwn(JOB_FIELDS, kind)) throw new HttpError(400, "invalid_kind", "kind precisa ser transcribe ou cuts.");
    const request = Object.fromEntries(JOB_FIELDS[/** @type {"cuts"} */ (kind)].filter((k) => input[k] !== undefined).map((k) => [k, input[k]]));
    if (typeof request.source !== "string") throw new HttpError(400, "source_required", "Informe o video de origem.");
    const dir = videoDir(getProjects(), slug, id);
    if (!fs.existsSync(resolveInside(dir, request.source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind, request }, timeoutMs: 6 * 60 * 60 * 1000 });
    return send(res, 202, { ok: true, job: { id: job.id, status: job.status, kind } });
  } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/approve  { output, watched: true } */
async function apiVideoApprove({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await body(req);
    if (input?.watched !== true) throw new HttpError(400, "watch_required", "Confirme que assistiu ao video antes de aprovar.");
    const doc = approve(videoDir(getProjects(), slug, id), String(input.output), { by: os.userInfo().username });
    return send(res, 200, { ok: true, approvedBy: doc.approvedBy, approvedAt: doc.approvedAt });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoList, apiVideoState, apiVideoWords, apiVideoWordsFix, apiVideoJobStart, apiVideoApprove };
