// @ts-check
"use strict";
// Narration and music endpoints of the export screen (EP-30.20). Writes use the same protection as the export; no
// response carries an absolute path.
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk } = require("../config");
const { getPrototypesBaseDir } = require("../services/prototype-storage.service");
const { startNarration, narrationStatus } = require("../services/video-narration.service");
const { listMusic } = require("../services/video-music-list.service");

/** @param {string} slug @param {string} protoId @returns {string | null} the project folder, or null when the project or prototype does not exist */
function projectDirOf(slug, protoId) {
  const dir = path.join(getProjects(), slug);
  return fs.existsSync(path.join(getPrototypesBaseDir(dir), protoId)) ? dir : null;
}

/** @param {import("node:http").ServerResponse} res */
const notFound = (res) => send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
/** @param {import("node:http").ServerResponse} res */
const broken = (res) => send(res, 500, { error: "Não foi possível ler os dados do vídeo.", code: "internal_error" });

/** POST .../prototypes/:protoId/narration: starts a narration (202) */
async function apiVideoNarrationStart({ req, res, params: [slug, protoId] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const projectDir = projectDirOf(slug, protoId);
    if (!projectDir) return notFound(res);
    const started = startNarration(projectDir, protoId, { author: "user" });
    if (!started.ok) return send(res, 409, { error: /** @type {any} */ (started).message, code: /** @type {any} */ (started).code });
    return send(res, 202, { ok: true, narration: narrationStatus(projectDir, protoId) });
  } catch {
    return broken(res);
  }
}

/** GET .../prototypes/:protoId/narration */
async function apiVideoNarrationStatus({ res, params: [slug, protoId] }) {
  try {
    const projectDir = projectDirOf(slug, protoId);
    if (!projectDir) return notFound(res);
    return send(res, 200, { ok: true, narration: narrationStatus(projectDir, protoId) });
  } catch {
    return broken(res);
  }
}

/** GET /api/project/:slug/design/motion/music: relative WAV names of the music folder */
async function apiMotionMusicList({ res }) {
  try { return send(res, 200, { ok: true, ...listMusic() }); } catch { return broken(res); }
}

module.exports = { apiVideoNarrationStart, apiVideoNarrationStatus, apiMotionMusicList };
