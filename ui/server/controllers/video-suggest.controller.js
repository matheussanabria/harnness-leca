// @ts-check
"use strict";
// Clip suggestions (EP-28.03): reaction markers, the engines list and the request that starts a `suggest` job. The
// POST passes the same-origin guard. Answers carry no absolute paths.
const fs = require("fs");
const path = require("path");
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue, view } = require("./video.controller");
const { sourceDurationMs, SOURCE_RE } = require("./video-clips.controller");
const { readReactions } = require("../services/video-reactions.service");
const { listEngines } = require("../services/video-suggest-engines.service");
const { listGames, loadGame } = require("../services/video-suggest-game.service");
const { readWords } = require("../services/video-panel-state.service");
const { targetFor } = require("../services/video-targets");
const { videoDir, resolveInside } = require("../../../tools/lib/video/paths");

const SUGGEST_TIMEOUT_MS = 6 * 60 * 60 * 1000;
const seam = { /** @type {import("../services/video-suggest-engines.service").Probes | undefined} */ probes: undefined }; // tests replace the probes

/** The source file of a video: the probe's, or the first one in bruto. @param {string} dir @returns {string} e.g. "bruto/live.mp4" */
function sourceOf(dir) {
  try {
    const stored = JSON.parse(fs.readFileSync(resolveInside(dir, "trabalho/sonda.json"), "utf8"));
    if (typeof stored?.source === "string" && /^bruto\/[^/\\]{1,200}$/.test(stored.source)) return stored.source;
  } catch { /* no probe yet */ }
  let names = [];
  try { names = fs.readdirSync(path.join(dir, "bruto")).filter((n) => SOURCE_RE.test(n)).sort(); } catch { /* none */ }
  if (!names.length) throw new HttpError(404, "no_source", "Este video ainda nao tem arquivo de origem.");
  return `bruto/${names[0]}`;
}

/** @param {any} body @returns {{ engine: string, model: string, count: number, target: string, game?: string, consent: boolean }} */
function checkBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "invalid_json", "O corpo precisa ser um objeto JSON.");
  const { engine, model, count, target, consent, game } = body;
  if (typeof engine !== "string" || !/^[a-z]{1,20}$/.test(engine)) throw new HttpError(400, "invalid_field", "Campo invalido: engine.");
  if (typeof model !== "string" || !model || model.length > 100) throw new HttpError(400, "invalid_field", "Campo invalido: model.");
  if (count !== 5 && count !== 10) throw new HttpError(400, "invalid_field", "count precisa ser 5 ou 10.");
  if (target !== undefined && (typeof target !== "string" || !targetFor(target))) throw new HttpError(400, "invalid_field", "Campo invalido: target.");
  if (game !== undefined && game !== null && game !== "" && (typeof game !== "string" || !loadGame(game))) throw new HttpError(400, "invalid_field", "Campo invalido: game.");
  if (consent !== undefined && typeof consent !== "boolean") throw new HttpError(400, "invalid_field", "Campo invalido: consent.");
  return { engine, model, count, target: target ?? "reels", ...(typeof game === "string" && game ? { game } : {}), consent: consent === true };
}

/** GET /api/video/suggest/engines */
async function apiSuggestEngines({ res }) {
  try { return send(res, 200, { ok: true, engines: await listEngines(seam.probes) }); } catch (err) { return fail(res, err); }
}

/** GET /api/video/suggest/games: the games that have a profile, id and name only */
async function apiSuggestGames({ res }) {
  try { return send(res, 200, { ok: true, games: listGames() }); } catch (err) { return fail(res, err); }
}

/** GET /api/project/:slug/video/:id/reactions */
async function apiVideoReactions({ res, params: [slug, id] }) {
  try { checkProject(slug); return send(res, 200, { ok: true, reactions: await readReactions(videoDir(getProjects(), slug, id)) }); } catch (err) { return fail(res, err); }
}

/** POST /api/project/:slug/video/:id/suggest  { engine, model, count: 5|10, target?, game?, consent? } */
async function apiVideoSuggest({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = checkBody(await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); }));
    const engines = await listEngines(seam.probes);
    const engine = engines.find((e) => e.id === input.engine);
    if (!engine) throw new HttpError(400, "invalid_field", "Motor desconhecido.");
    // Nothing is probed or sent before the person agrees to data leaving this computer.
    if (engine.where === "remote" && !input.consent) throw new HttpError(400, "consent_required", "Este motor envia o texto para fora do computador. Marque o consentimento para continuar.");
    if (engine.soon || !engine.available) throw new HttpError(409, "engine_unavailable", engine.reason || "Este motor nao esta disponivel.");
    if (!engine.models.some((m) => m.id === input.model)) throw new HttpError(400, "invalid_field", "Modelo desconhecido para este motor.");
    const dir = videoDir(getProjects(), slug, id);
    readWords(dir); // 404 no_transcription
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
    const request = { engine: input.engine, model: input.model, count: input.count, target: input.target, ...(input.game ? { game: input.game } : {}), source: sourceOf(dir), durationMs: await sourceDurationMs(dir) };
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind: "suggest", request }, timeoutMs: SUGGEST_TIMEOUT_MS });
    return send(res, 202, { ok: true, job: view(job) });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiSuggestEngines, apiSuggestGames, apiVideoReactions, apiVideoSuggest, seam };
