// @ts-check
"use strict";
// Scene editor endpoints of the video Atelier (EP-30.22). Writes use the same origin protection as the export.
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk, readJsonBody } = require("../config");
const { getPrototypesBaseDir } = require("../services/prototype-storage.service");
const { readEditable, editScene } = require("../services/video-scene-edit.service");
const { VideoScenesError } = require("../services/video-scenes-store.service");

/** @param {string} slug @param {string} protoId @returns {string | null} the project folder, or null when the prototype does not exist */
function projectDirOf(slug, protoId) {
  const dir = path.join(getProjects(), slug);
  return fs.existsSync(path.join(getPrototypesBaseDir(dir), protoId)) ? dir : null;
}

/** @param {import("node:http").ServerResponse} res @param {unknown} err */
function fail(res, err) {
  if (err instanceof VideoScenesError) return send(res, err.status, { error: err.message, code: err.code, ...err.details });
  return send(res, 500, { error: "Não foi possível ler ou gravar as cenas do vídeo.", code: "internal_error" });
}

/** GET .../prototypes/:protoId/video/scenes: the scenes to edit and the choices */
async function apiVideoScenesGet({ res, params: [slug, protoId] }) {
  try {
    const dir = projectDirOf(slug, protoId);
    if (!dir) return send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
    return send(res, 200, { ok: true, ...readEditable(dir, protoId) });
  } catch (err) { return fail(res, err); }
}

/** PATCH .../prototypes/:protoId/video/scenes/:sceneId, body { rev, changes } */
async function apiVideoSceneEdit({ req, res, params: [slug, protoId, sceneId] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const dir = projectDirOf(slug, protoId);
    if (!dir) return send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
    let body;
    try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "Corpo JSON inválido.", code: "body_invalid" }); }
    const saved = editScene(dir, protoId, { rev: body && body.rev, sceneId, changes: body && body.changes, by: "user" });
    return send(res, 200, { ok: true, saved: { version: saved.version, warnings: saved.warnings }, ...readEditable(dir, protoId) });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoScenesGet, apiVideoSceneEdit };
