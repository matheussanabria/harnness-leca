// @ts-check
"use strict";
// Video panel endpoints (EP-27.11): list videos, read one, fix transcript words, start transcription or cuts, approve.
const os = require("os");
const fs = require("fs");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue, view } = require("./video.controller");
const { listVideos, videoState, correctWords } = require("../services/video-panel-state.service");
const { readTranscriptView } = require("../services/video-transcribe-progress.service");
const { approve } = require("../services/video-approval.service");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");

const JOB_FIELDS = { transcribe: { source: "string", model: "string", language: "string" }, cuts: { source: "string", minPauseMs: "number", padMs: "number" } };
const SOURCE_RE = /^bruto\/[^/]+\.(mp4|mov|mkv|webm)$/i;

/** @param {any} req */
const body = (req) => readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });

/** GET /api/project/:slug/videos */
async function apiVideoList({ res, params: [slug] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, videos: listVideos(getProjects(), slug) }); } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/state */
async function apiVideoState({ res, params: [slug, id] }) {
  try {
    checkProject(slug);
    const last = queue.lastFor(slug, id);
    return send(res, 200, { ok: true, state: videoState(videoDir(getProjects(), slug, id), { lastJob: last ? view(last) : null }) });
  } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/words  (`partial` and `transcribedUntilMs` while the transcription is unfinished) */
async function apiVideoWords({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, ...readTranscriptView(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/words  { changes: [{ index, text }] } */
async function apiVideoWordsFix({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await body(req);
    if (!input || typeof input !== "object") throw new HttpError(400, "invalid_json", "O corpo precisa ser um objeto JSON.");
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ha um trabalho em andamento neste video. Espere terminar para corrigir o texto.");
    const { changes } = input;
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
    const types = JOB_FIELDS[/** @type {"cuts"} */ (kind)];
    /** @type {Record<string, any>} */ const request = {};
    for (const [key, value] of Object.entries(input)) {
      if (key === "kind") continue;
      if (!Object.hasOwn(types, key) || typeof value !== /** @type {Record<string, string>} */ (types)[key]) throw new HttpError(400, "invalid_field", `Campo invalido: ${key.slice(0, 40)}.`);
      request[key] = value;
    }
    if (typeof request.source !== "string") throw new HttpError(400, "source_required", "Informe o video de origem.");
    if (!SOURCE_RE.test(request.source)) throw new HttpError(400, "invalid_source", "O video de origem precisa estar na pasta bruto.");
    const dir = videoDir(getProjects(), slug, id);
    if (!fs.existsSync(resolveInside(dir, request.source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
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
