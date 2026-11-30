// @ts-check
"use strict";
// Recorded-video endpoints (EP-27.07): upload a source or music file, queue a render, poll or cancel it and download
// the result. Writes pass the same-origin guard; the router already enforces the remote PIN. Answers carry no
// absolute paths.
const fs = require("fs");
const path = require("path");
const { getProjects, slugs, send, postOk, readJsonBody } = require("../config");
const { createVideoQueue, cleanupLeftovers } = require("../services/video-queue.service");
const { receiveUpload, targetOf, maxUploadBytes } = require("../services/video-upload.service");
const { checkRequest } = require("../services/video-render-request.service");
const { runVideoJob } = require("../services/video-jobs-run.service");
const { createLazyVideoQueue } = require("../services/video-queue-store.service");
const { view } = require("../services/video-job-view.service");
const { createVideoJobsRepo } = require("../db/repos/video-jobs.repo");
const { getDb } = require("../db/connection");
const { SUBDIRS, videoDir, ensureVideoDirs, resolveInside } = require("../../../tools/lib/video/paths");

// The video, and the report and contact sheet of its check.
// A batch clip (EP-28.05) lives one folder deeper: recortes/<folder>/final.mp4; the folder allows no dot, so no "..".
const OUTPUT_RE = /^(recortes\/[\w-]{1,90}\/)?(final(-\d{1,5})?\.mp4|conferencia(-\d{1,5})?\.md|folha-contato(-\d{1,5})?\.jpg)$/;
const TYPES = { ".mp4": "video/mp4", ".md": "text/markdown; charset=utf-8", ".jpg": "image/jpeg" };
const REQUEST_TYPES = {
  source: "string", style: "string", captions: "boolean", autoCuts: "boolean", keep: "object", fit: "string", fps: "number",
  position: "string", font: "string", fontSize: "number", music: "string", musicGainDb: "number", loudnorm: "boolean", target: "string",
};

// The store opens with the database (at boot via queue.start(), or on first use); when it cannot, the queue refuses new
// jobs (503) instead of silently losing them.
const queue = createLazyVideoQueue(createVideoQueue, { run: runVideoJob }, () => createVideoJobsRepo(getDb()));

class HttpError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {any} res @param {any} err */
function fail(res, err) {
  if (typeof err?.status === "number") return send(res, err.status, { error: err.message, code: err.code });
  // Errors of the video services carry a code and a message written for a person; anything else stays private.
  if (typeof err?.code === "string" && /^[a-z_]+$/.test(err.code)) return send(res, 400, { error: String(err.message).slice(0, 300), code: err.code });
  console.error("[video]", err?.stack || err);
  return send(res, 500, { error: "Falha interna no video.", code: "internal_error" });
}

/** @param {string} slug */
function checkProject(slug) {
  if (!slugs().includes(slug)) throw new HttpError(404, "project_not_found", `Projeto '${slug}' nao encontrado.`);
}

/** @param {any} req */
function checkWrite(req) {
  if (!postOk(req)) throw new HttpError(403, "forbidden", "Origem nao permitida.");
}

/** POST /api/project/:slug/video/:id/upload?name=<file> with the binary body. */
async function apiVideoUpload({ req, res, url, params: [slug, id] }) {
  try {
    checkWrite(req);
    checkProject(slug);
    const name = url.searchParams.get("name") || "";
    targetOf(name);
    const declared = Number(req.headers["content-length"]);
    if (declared > maxUploadBytes()) {
      req.resume(); // drain, so the client can read the answer
      throw new HttpError(413, "too_large", "Arquivo maior que o limite de envio.");
    }
    const { dir } = ensureVideoDirs(getProjects(), slug, id);
    const saved = await receiveUpload(req, { dir, name });
    return send(res, 201, { ok: true, ...saved });
  } catch (err) {
    return fail(res, err);
  }
}

/** @param {any} body */
function renderRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "invalid_json", "O corpo precisa ser um objeto JSON.");
  const { timeoutMinutes, ...request } = body;
  for (const [key, value] of Object.entries(request)) {
    const type = /** @type {Record<string, string>} */ (REQUEST_TYPES)[key];
    if (!Object.hasOwn(REQUEST_TYPES, key) || typeof value !== type) throw new HttpError(400, "invalid_field", `Campo invalido: ${key.slice(0, 40)}.`);
  }
  if (request.keep !== undefined && !Array.isArray(request.keep)) throw new HttpError(400, "invalid_field", "Campo invalido: keep.");
  if (timeoutMinutes !== undefined && !(Number.isInteger(timeoutMinutes) && timeoutMinutes >= 1 && timeoutMinutes <= 360)) {
    throw new HttpError(400, "invalid_timeout", "timeoutMinutes precisa ser um inteiro de 1 a 360.");
  }
  checkRequest(request);
  return { request, timeoutMs: timeoutMinutes === undefined ? undefined : timeoutMinutes * 60 * 1000 };
}

/** POST /api/project/:slug/video/:id/render */
async function apiVideoRender({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req);
    checkProject(slug);
    const dir = videoDir(getProjects(), slug, id);
    const body = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const { request, timeoutMs } = renderRequest(body);
    if (!fs.existsSync(resolveInside(dir, request.source))) throw new HttpError(404, "file_not_found", "Video de origem nao encontrado.");
    cleanupLeftovers(SUBDIRS.map((sub) => path.join(dir, sub)), Date.now());
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, request }, timeoutMs });
    return send(res, 202, { ok: true, job: view(job) });
  } catch (err) {
    return fail(res, err);
  }
}

/** @param {string} slug @param {string} jobId */
function jobOf(slug, jobId) {
  const job = queue.get(jobId);
  if (!job || job.slug !== slug) throw new HttpError(404, "job_not_found", "Job de video nao encontrado.");
  return job;
}

/** GET /api/project/:slug/video-jobs/:jobId */
async function apiVideoJobStatus({ res, params: [slug, jobId] }) {
  try { return send(res, 200, { ok: true, job: view(jobOf(slug, jobId)) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video-jobs/:jobId/retry (an interrupted job goes back to the queue with the same request) */
async function apiVideoJobRetry({ req, res, params: [slug, jobId] }) {
  try {
    checkWrite(req);
    const job = jobOf(slug, jobId);
    if (job.status !== "interrupted") throw new HttpError(409, "job_not_interrupted", "So um job interrompido pode ser repetido.");
    queue.retry(jobId);
    return send(res, 200, { ok: true, job: view(job) });
  } catch (err) {
    return fail(res, err);
  }
}

/** DELETE /api/project/:slug/video-jobs/:jobId */
async function apiVideoJobCancel({ req, res, params: [slug, jobId] }) {
  try {
    checkWrite(req);
    jobOf(slug, jobId);
    return send(res, 200, { ok: true, cancelled: queue.cancel(jobId) });
  } catch (err) {
    return fail(res, err);
  }
}

/** One `bytes=a-b` range, or null for the whole file. @param {string | undefined} header @param {number} size */
function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || "");
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end || start >= size) throw new HttpError(416, "invalid_range", "Intervalo fora do arquivo.");
  return { start, end };
}

const SOURCE_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._()-]{0,119}\.(mp4|mov|mkv|webm)$/iu;
const SOURCE_TYPES = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".mkv": "video/x-matroska", ".webm": "video/webm" };

/** GET /api/project/:slug/video/:id/output/:name (final video, check report or contact sheet) */
const apiVideoOutput = (ctx) => serve(ctx, { folder: "saida", re: OUTPUT_RE, types: TYPES, download: true });

/** GET /api/project/:slug/video/:id/source/:name (a recording, to preview what a cut removed) */
const apiVideoSource = (ctx) => serve(ctx, { folder: "bruto", re: SOURCE_RE, types: SOURCE_TYPES, download: false });

/** @param {any} ctx @param {{ folder: string, re: RegExp, types: Record<string, string>, download: boolean }} how */
async function serve({ req, res, params: [slug, id, rawName] }, { folder, re, types, download }) {
  try {
    checkProject(slug);
    const name = decodeURIComponent(rawName);
    if (!re.test(name)) throw new HttpError(404, "file_not_found", "Arquivo nao encontrado.");
    const file = resolveInside(videoDir(getProjects(), slug, id), `${folder}/${name}`);
    if (!fs.existsSync(file)) throw new HttpError(404, "file_not_found", "Arquivo nao encontrado.");
    const size = fs.statSync(file).size;
    const range = parseRange(req.headers.range, size);
    res.writeHead(range ? 206 : 200, {
      "Content-Type": types[path.extname(name).toLowerCase()], "Accept-Ranges": "bytes", "Content-Length": range ? range.end - range.start + 1 : size,
      ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${size}` } : {}),
      ...(download ? { "Content-Disposition": `attachment; filename="${path.basename(name)}"` } : {}), "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    const stream = fs.createReadStream(file, range || undefined);
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    return stream.pipe(res);
  } catch (err) {
    return fail(res, err);
  }
}

module.exports = { HttpError, fail, checkWrite, checkProject, apiVideoUpload, apiVideoRender, apiVideoJobStatus, apiVideoJobCancel, apiVideoJobRetry, apiVideoOutput, apiVideoSource, queue, view };
