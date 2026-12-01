// @ts-check
"use strict";
// Clip marking endpoints (EP-28.04): read and save the clip list, and the overview of the recording. The save passes
// the same-origin guard. Answers carry no absolute paths.
const fs = require("fs");
const path = require("path");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject } = require("./video.controller");
const { readClips, saveClips } = require("../services/video-clips.service");
const { readOverview } = require("../services/video-clips-overview.service");
const { probeVideo } = require("../services/video-probe.service");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");

const SOURCE_RE = /\.(mp4|mov|mkv|webm)$/i;

/** Length of the source: the stored probe, or a new probe when there is none. @param {string} dir @returns {Promise<number>} */
async function sourceDurationMs(dir) {
  try {
    const stored = JSON.parse(fs.readFileSync(resolveInside(dir, "trabalho/sonda.json"), "utf8"));
    if (Number.isFinite(stored?.durationMs) && stored.durationMs > 0) return stored.durationMs;
  } catch { /* no probe yet */ }
  let names = [];
  try { names = fs.readdirSync(path.join(dir, "bruto")).filter((n) => SOURCE_RE.test(n)).sort(); } catch { /* none */ }
  if (!names.length) throw new HttpError(404, "no_source", "Este video ainda nao tem arquivo de origem.");
  const { probe } = await probeVideo(dir, `bruto/${names[0]}`);
  return probe.durationMs;
}

/** GET /api/project/:slug/video/:id/clips */
async function apiVideoClips({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, clips: readClips(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/clips  the whole list, with the `rev` it was read at */
async function apiVideoClipsSave({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    const dir = videoDir(getProjects(), slug, id);
    return send(res, 200, { ok: true, clips: saveClips(dir, input, { durationMs: await sourceDurationMs(dir) }) });
  } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/overview */
async function apiVideoOverview({ res, params: [slug, id] }) {
  try {
    checkProject(slug);
    const dir = videoDir(getProjects(), slug, id);
    return send(res, 200, { ok: true, overview: await readOverview(dir, await sourceDurationMs(dir)) });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoClips, apiVideoClipsSave, apiVideoOverview, sourceDurationMs, SOURCE_RE };
