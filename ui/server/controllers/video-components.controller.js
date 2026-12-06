// @ts-check
"use strict";
// Component library endpoints of the video Atelier (EP-30.24): list, save a scene block, rename, delete.
// Writes use the same origin protection as the export; nothing here returns an absolute path.
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk, readJsonBody } = require("../config");
const { listComponents, saveComponent, renameComponent, deleteComponent, ComponentError } = require("../services/video-components.service");
const { readVideoScenes, VideoScenesError } = require("../services/video-scenes-store.service");

/** @param {string} slug @returns {string | null} the project folder, or null when it does not exist */
function projectDirOf(slug) {
  const dir = path.join(getProjects(), slug);
  return fs.existsSync(dir) ? dir : null;
}

/** @param {import("node:http").ServerResponse} res @param {unknown} err */
function fail(res, err) {
  if (err instanceof ComponentError || err instanceof VideoScenesError) return send(res, err.status, { error: err.message, code: err.code });
  return send(res, 500, { error: "Não foi possível ler ou gravar os componentes.", code: "internal_error" });
}

/** GET /api/project/:slug/design/video/components */
async function apiVideoComponentsList({ res, params: [slug] }) {
  try {
    const dir = projectDirOf(slug);
    if (!dir) return send(res, 404, { error: "Projeto não encontrado.", code: "project_not_found" });
    return send(res, 200, { ok: true, components: listComponents(dir) });
  } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/design/video/components, body { protoId, sceneId, block, name }: saves a block of a scene */
async function apiVideoComponentSave({ req, res, params: [slug] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const dir = projectDirOf(slug);
    if (!dir) return send(res, 404, { error: "Projeto não encontrado.", code: "project_not_found" });
    let body;
    try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "Corpo JSON inválido.", code: "body_invalid" }); }
    const stored = body && typeof body.protoId === "string" ? readVideoScenes(dir, body.protoId) : null;
    const scene = stored && /** @type {any} */ (stored.doc).scenes.find((/** @type {any} */ s) => s.id === body.sceneId);
    const block = scene && Number.isInteger(body.block) ? scene.blocks[body.block] : null;
    if (!block) return send(res, 404, { error: "Elemento não encontrado na cena.", code: "block_not_found" });
    return send(res, 201, { ok: true, component: saveComponent(dir, body.name, block), components: listComponents(dir) });
  } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/design/video/components/:id, body { action: "rename", name } or { action: "delete" } */
async function apiVideoComponentChange({ req, res, params: [slug, id] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const dir = projectDirOf(slug);
    if (!dir) return send(res, 404, { error: "Projeto não encontrado.", code: "project_not_found" });
    let body;
    try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "Corpo JSON inválido.", code: "body_invalid" }); }
    if (body && body.action === "rename") renameComponent(dir, id, body.name);
    else if (body && body.action === "delete") deleteComponent(dir, id);
    else return send(res, 400, { error: "action deve ser rename ou delete.", code: "action_invalid" });
    return send(res, 200, { ok: true, components: listComponents(dir) });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoComponentsList, apiVideoComponentSave, apiVideoComponentChange };
