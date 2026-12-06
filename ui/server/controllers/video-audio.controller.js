// @ts-check
"use strict";
// Audio tracks of the video Atelier (EP-30.26): read the tracks, save the volumes, and hear the mix before exporting.
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk, readJsonBody } = require("../config");
const { getPrototypesBaseDir } = require("../services/prototype-storage.service");
const { readAudio } = require("../services/video-audio-read.service");
const { saveSettings, AudioSettingsError } = require("../services/video-audio-settings.service");
const { renderPreview } = require("../services/video-audio-source.service");
const { VideoScenesError } = require("../services/video-scenes-store.service");

/** @param {string} slug @param {string} protoId @returns {string | null} */
function projectDirOf(slug, protoId) {
  const dir = path.join(getProjects(), slug);
  return fs.existsSync(path.join(getPrototypesBaseDir(dir), protoId)) ? dir : null;
}

/** @param {import("node:http").ServerResponse} res @param {any} err */
function fail(res, err) {
  if (err instanceof AudioSettingsError) return send(res, err.status, { error: err.message, code: err.code, fields: err.fields });
  if (err && typeof err.status === "number" && typeof err.code === "string") return send(res, err.status, { error: err.message, code: err.code, ...(err instanceof VideoScenesError ? err.details : {}) });
  return send(res, 500, { error: "Não foi possível ler ou gravar o áudio do vídeo.", code: "internal_error" });
}

/** GET .../prototypes/:protoId/video/audio */
async function apiVideoAudioGet({ res, params: [slug, protoId] }) {
  try {
    const dir = projectDirOf(slug, protoId);
    if (!dir) return send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
    return send(res, 200, { ok: true, ...readAudio(dir, protoId) });
  } catch (err) { return fail(res, err); }
}

/** POST .../prototypes/:protoId/video/audio  body { gains?, duck?, music?, muted? } */
async function apiVideoAudioSave({ req, res, params: [slug, protoId] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const dir = projectDirOf(slug, protoId);
    if (!dir) return send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
    let body;
    try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "Corpo JSON inválido.", code: "body_invalid" }); }
    const current = readAudio(dir, protoId);
    saveSettings(path.join(getPrototypesBaseDir(dir), protoId), body, current.scenes.map((/** @type {any} */ s) => s.id));
    return send(res, 200, { ok: true, ...readAudio(dir, protoId) });
  } catch (err) { return fail(res, err); }
}

/** POST .../prototypes/:protoId/video/audio/listen: the mix the export would encode, as a WAV (nothing is written to disk) */
async function apiVideoAudioListen({ req, res, params: [slug, protoId] }) {
  if (!postOk(req)) return send(res, 403, { error: "Access denied: PIN or localhost required.", code: "forbidden" });
  try {
    const dir = projectDirOf(slug, protoId);
    if (!dir) return send(res, 404, { error: "Protótipo não encontrado.", code: "prototype_not_found" });
    const out = renderPreview(dir, protoId);
    res.writeHead(200, {
      "Content-Type": "audio/wav", "Content-Length": out.wav.length, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "X-Mix": encodeURIComponent(JSON.stringify({ durationMs: out.durationMs, lufs: out.lufs, truePeakDb: out.truePeakDb, music: out.music || null, warnings: out.warnings })),
    });
    return res.end(out.wav);
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoAudioGet, apiVideoAudioSave, apiVideoAudioListen };
