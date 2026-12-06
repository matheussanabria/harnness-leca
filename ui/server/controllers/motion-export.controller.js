// @ts-check
"use strict";
// Motion export endpoints (EP-24.05): create a job, poll it, download the file, cancel it, and list the formats
// this machine can encode. The headless browser only opens this server's own render URL (built from validated ids).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { getProjects, send, postOk, readJsonBody } = require("../config");
const { readMotion, MotionError } = require("../services/motion-store.service");
const { readVideoScenes, compiledStatsOf, SCREEN: VIDEO_SCREEN } = require("../services/video-scenes-store.service");
const { audioRefusal } = require("../services/video-narration.service");
const { spokenScenes } = require("../services/video-narration-state.service");
const { voiceFromStore } = require("../services/video-audio-mix-plan.service");
const { validateMusic } = require("../services/video-music.service");
const { speechFromStore } = require("../services/video-music-track.service");
const { getPrototypesBaseDir } = require("../services/prototype-storage.service");
const { createExportQueue, cleanupExports } = require("../services/motion-export-queue.service");
const { runExport, availableFormats, EXTENSIONS } = require("../services/motion-export-run.service");

const FORMATS = new Set(["webm", "mp4", "gif"]);
let formatsCache = null;

const queue = createExportQueue({
  run: (job, ctx) => runExport({ ...job.runSpec, signal: ctx.signal, onProgress: ctx.onProgress }),
});

/** @param {string} slug */
function projectDirOf(slug) {
  const dir = path.join(getProjects(), slug);
  if (!fs.existsSync(dir)) throw new MotionError(404, "project_not_found", `Project '${slug}' not found.`);
  return dir;
}

/** @param {import("node:http").ServerResponse} res @param {unknown} err */
function fail(res, err) {
  if (err instanceof MotionError) return send(res, err.status, { error: err.message, code: err.code, ...err.details });
  return send(res, 500, { error: String(/** @type {Error} */ (err)?.message || err).slice(0, 300), code: "internal_error" });
}

/** Public view of a job (no paths). @param {any} job */
const view = (job) => ({ id: job.id, status: job.status, format: job.format, frame: job.frame, total: job.total, bytes: job.bytes, error: job.error, warnings: job.warnings, audio: job.audio });

/** @param {any} body @param {any} doc */
function exportOptions(body, doc) {
  const format = String(body?.format || "webm");
  if (!FORMATS.has(format)) throw new MotionError(400, "invalid_format", "format must be webm, mp4 or gif.");
  const fps = body?.fps === undefined ? (format === "gif" ? Math.min(15, doc.fps) : doc.fps) : Number(body.fps);
  if (!Number.isInteger(fps) || fps < 1 || fps > (format === "gif" ? 30 : 60)) throw new MotionError(400, "invalid_fps", `fps must be an integer from 1 to ${format === "gif" ? 30 : 60}.`);
  const scale = body?.scale === undefined ? (format === "gif" ? 0.5 : 1) : Number(body.scale);
  if (!Number.isFinite(scale) || scale < 0.25 || scale > 2) throw new MotionError(400, "invalid_scale", "scale must be between 0.25 and 2.");
  if (body?.audio !== undefined && typeof body.audio !== "boolean") throw new MotionError(400, "invalid_audio", "audio must be true or false.");
  if (body?.music !== undefined && body.audio !== true) throw new MotionError(400, "invalid_music", "music: needs audio: true.", { fields: [{ path: "music", message: "needs audio: true" }] });
  if (body?.audio !== true) return { format, fps, scale }; // without audio the options are what they were before
  return body.music === undefined ? { format, fps, scale, audio: true } : { format, fps, scale, audio: true, music: body.music };
}

/**
 * The music of a request (EP-30.18), checked against the person's music folder: licence, file name and type, size.
 * @param {unknown} raw the `music` of the request body @returns {any} the validated track
 */
function musicOf(raw) {
  const checked = validateMusic(raw);
  if (!checked.ok) throw new MotionError(400, "invalid_music", /** @type {any} */ (checked).errors.map((/** @type {any} */ e) => `${e.path}: ${e.message}`).join("; "), { fields: /** @type {any} */ (checked).errors });
  return checked.music;
}

/**
 * What the mix needs: the scenes of the video and the voice file of each. Only a video made from scenes has sound to mix.
 * @param {string} projectDir @param {string} protoId @param {string} screenId @param {any} [music] a validated music track (musicOf)
 */
function audioSourceOf(projectDir, protoId, screenId, music) {
  const stored = screenId === VIDEO_SCREEN ? readVideoScenes(projectDir, protoId) : null;
  if (!stored) throw new MotionError(400, "audio_unavailable", "Audio is only available for a video made from scenes.");
  const stats = compiledStatsOf(projectDir, protoId, stored.doc); // block anchors of the cues (focal-in, secondary-in:<n>) and the real durations
  const doc = /** @type {any} */ (stored.doc);
  const scenes = stats ? { ...doc, scenes: doc.scenes.map((/** @type {any} */ s, /** @type {number} */ i) => ({ ...s, dur: stats.durs[i] })) } : doc; // a scene without dur has its reading time
  const protoDir = path.join(getPrototypesBaseDir(projectDir), protoId);
  const spoken = { ...doc, scenes: spokenScenes(projectDir, protoId, doc) }; // a removed caption leaves no voice behind (EP-30.20)
  return { scenes, voice: voiceFromStore(protoDir, spoken), ...(stats ? { entries: stats.entries } : {}), ...(music ? { music, speech: speechFromStore(protoDir, spoken) } : {}) };
}

/**
 * What the DOM lint needs (EP-30.17 F3b): the scenes with their start and duration. Only a video-scenes@2 video has it; any
 * other screen is exported as before, without the lint. A stored v2 document that no longer compiles is an error, never a skipped lint.
 * @param {string} projectDir @param {string} protoId @param {string} screenId @param {any} motion the stored timeline
 */
function lintSpecOf(projectDir, protoId, screenId, motion) {
  const stored = screenId === VIDEO_SCREEN ? readVideoScenes(projectDir, protoId) : null;
  const stats = stored ? compiledStatsOf(projectDir, protoId, stored.doc) : undefined;
  if (stored && !stats && /** @type {any} */ (stored.doc).schema === "video-scenes@2") { // fail closed: no lint is not the same as a clean lint
    throw new MotionError(422, "scenes_not_compilable", "The stored video-scenes@2 document no longer compiles (for example, its script changed), so the export cannot be checked by the DOM lint. Write the scenes again and export again.");
  }
  if (!stored || !stats || !motion.size) return undefined;
  let start = 0;
  return { size: motion.size, scenes: /** @type {any} */ (stored.doc).scenes.map((/** @type {any} */ s, /** @type {number} */ i) => { const scene = { id: s.id, start, dur: stats.durs[i] }; start += stats.durs[i]; return scene; }) };
}

/** POST .../prototypes/:protoId/motion/:screenId/export  body { format, fps?, scale?, audio? } */
async function apiMotionExportCreate({ req, res, params: [slug, protoId, screenId] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const projectDir = projectDirOf(slug);
    const { doc } = readMotion(projectDir, protoId, screenId);
    if (!doc) throw new MotionError(404, "no_timeline", `Screen '${screenId}' has no timeline.`);
    const body = await readJsonBody(req).catch(() => { throw new MotionError(400, "invalid_json", "Body is not valid JSON."); });
    const opts = exportOptions(body, doc);
    const outDir = path.join(projectDir, "design", "exports");
    fs.mkdirSync(outDir, { recursive: true });
    cleanupExports(outDir, Date.now());
    const port = /** @type {number} */ (req.socket.localPort);
    const base = `http://127.0.0.1:${port}`;
    const enc = encodeURIComponent;
    // runSpec goes in with the job: enqueue may start it right away.
    const { audio, music, ...exportSpec } = opts;
    const track = music === undefined ? undefined : musicOf(music); // refused here, before the job exists, with the path of the field
    const refused = audio && screenId === VIDEO_SCREEN ? audioRefusal(projectDir, protoId) : null; // EP-30.20: never a stale or unapproved voice
    if (refused) throw new MotionError(409, refused.code, refused.message);
    const lint = lintSpecOf(projectDir, protoId, screenId, doc);
    const runSpec = {
      renderUrl: `${base}/api/project/${enc(slug)}/design/prototypes/${enc(protoId)}/render/${enc(screenId)}`,
      port, doc, ...exportSpec, ...(lint ? { lint } : {}), ...(audio ? { audio: audioSourceOf(projectDir, protoId, screenId, track) } : {}), outFile: path.join(outDir, `${protoId}-${screenId}-${crypto.randomBytes(4).toString("hex")}.${EXTENSIONS[opts.format]}`),
    };
    const job = queue.enqueue(/** @type {any} */ ({ slug, protoId, screen: screenId, ...exportSpec, runSpec }));
    return send(res, 202, { ok: true, job: view(job) });
  } catch (err) {
    return fail(res, err);
  }
}

/** @param {string} slug @param {string} id */
function jobOf(slug, id) {
  const job = queue.get(id);
  if (!job || job.slug !== slug) throw new MotionError(404, "job_not_found", "Export job not found.");
  return job;
}

/** GET /api/project/:slug/design/motion/export/:jobId */
async function apiMotionExportStatus({ res, params: [slug, id] }) {
  try { return send(res, 200, { ok: true, job: view(jobOf(slug, id)) }); } catch (err) { return fail(res, err); }
}

/** DELETE /api/project/:slug/design/motion/export/:jobId */
async function apiMotionExportCancel({ req, res, params: [slug, id] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    jobOf(slug, id);
    return send(res, 200, { ok: true, cancelled: queue.cancel(id) });
  } catch (err) {
    return fail(res, err);
  }
}

/** GET /api/project/:slug/design/motion/export/:jobId/file */
async function apiMotionExportFile({ res, params: [slug, id] }) {
  try {
    const job = jobOf(slug, id);
    if (job.status !== "done" || !job.file || !fs.existsSync(job.file)) throw new MotionError(404, "file_not_ready", "The export file is not available.");
    const name = path.basename(job.file);
    res.writeHead(200, { "Content-Type": job.mime || "application/octet-stream", "Content-Length": fs.statSync(job.file).size, "Content-Disposition": `attachment; filename="${name}"`, "X-Content-Type-Options": "nosniff" });
    return fs.createReadStream(job.file).pipe(res);
  } catch (err) {
    return fail(res, err);
  }
}

/** GET /api/project/:slug/design/motion/export-formats: what this machine can encode (probed once per process). */
async function apiMotionExportFormats({ res, params: [slug] }) {
  try {
    projectDirOf(slug);
    formatsCache = formatsCache || probeFormats().catch((err) => { formatsCache = null; throw err; });
    return send(res, 200, { ok: true, formats: await formatsCache });
  } catch (err) {
    return fail(res, err);
  }
}

async function probeFormats() {
  const { launchBrowser } = require("../../../tools/atelier-pilot/lib/browser");
  const { openEncoder } = require("../services/motion-export-encode.service");
  const { browser } = await launchBrowser();
  try {
    const encoder = await openEncoder(browser, { port: 9 });
    return availableFormats(await encoder.probe(1920, 1080));
  } finally {
    await browser.close().catch(() => undefined);
  }
}

module.exports = { apiMotionExportCreate, apiMotionExportStatus, apiMotionExportCancel, apiMotionExportFile, apiMotionExportFormats, exportOptions, audioSourceOf, lintSpecOf, musicOf, queue };
