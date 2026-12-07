// @ts-check
"use strict";
/**
 * Turns the choices of a person (source, caption style, cuts, framing, sound) into the files the render reads:
 * `trabalho/captions.json` and `trabalho/video-edit.json` (EP-27.07). The command line and the HTTP route share it.
 */
const fs = require("fs");
const path = require("path");
const { probeVideo } = require("./video-probe.service");
const { snapSegments, remapWords } = require("./video-timeline.service");
const { buildCaptions } = require("./video-captions-layout.service");
const { STYLE_PRESETS } = require("./video-captions-style");
const { readCuts } = require("./video-cuts.service");
const { RenderError } = require("./video-render.service");
const { cropKeysProblem } = require("./video-crop-keys.service");
const { facecamProblem } = require("./video-facecam.service");
const { viewProblem } = require("./video-view.service");
const { validateVideoEdit } = require("./video-schema.service");
const { writeRenderOptions } = require("./video-render-files.service");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { maxOutputMs } = require("../../../tools/lib/video/limits");
const { targetFor, isVertical } = require("./video-targets");

/**
 * @typedef {{ source: string, style?: string, captions?: boolean, autoCuts?: boolean, keep?: { from: number, to: number }[],
 *   fit?: string, fps?: number, position?: string, font?: string, fontSize?: number, music?: string, musicGainDb?: number,
 *   loudnorm?: boolean, target?: string, cropX?: number, cropKeys?: import("./video-crop-keys.service").CropKey[], view?: number, facecam?: import("./video-facecam.service").Facecam }} RenderRequest
 */

/** Refuses a request that cannot start, before anything is queued or written. @param {RenderRequest} request */
function checkRequest(request) {
  if (typeof request.source !== "string" || !request.source) throw new RenderError("source_required", "Informe o video de origem, por exemplo bruto/gravacao.mp4.");
  if (request.captions !== false && !Object.hasOwn(STYLE_PRESETS, String(request.style))) {
    throw new RenderError("style_required", `Escolha o estilo da legenda (${Object.keys(STYLE_PRESETS).join(", ")}) ou desligue as legendas.`);
  }
  if (!targetFor(request.target)) throw new RenderError("invalid_target", "Destino desconhecido. Use reels, tiktok, shorts ou youtube.");
  if (request.cropX !== undefined && !(typeof request.cropX === "number" && request.cropX >= 0 && request.cropX <= 1)) throw new RenderError("invalid_crop", "cropX precisa ser um numero de 0 a 1.");
  if (request.cropKeys !== undefined) {
    const why = cropKeysProblem(request.cropKeys, Number.MAX_SAFE_INTEGER);
    if (why) throw new RenderError("invalid_crop_keys", why);
  }
  if (request.view !== undefined) {
    const why = viewProblem(request.view);
    if (why) throw new RenderError("invalid_view", why);
  }
  if (request.facecam !== undefined) {
    const why = facecamProblem(request.facecam);
    if (why) throw new RenderError("invalid_facecam", why);
  }
  if (request.autoCuts && request.keep) throw new RenderError("conflicting_cuts", "Use os cortes automaticos ou os trechos manuais, nao os dois.");
}

/**
 * @param {string} dir absolute folder of the video @param {RenderRequest} request
 * @returns {Promise<any>} the video-edit@1 document that was written
 */
async function prepareEdit(dir, request) {
  checkRequest(request);
  const { source } = request;
  const target = /** @type {import("./video-targets").Target} */ (targetFor(request.target));
  const fps = request.fps ?? target.fps;
  if (request.captions !== false && !isVertical(target.size)) throw new RenderError("captions_not_available_horizontal", `A legenda para ${target.label} (video horizontal) ainda nao existe. Desligue as legendas.`);
  const keep = request.autoCuts ? readCuts(dir, source) : request.keep;
  /** @type {any} */ const edit = { schema: "video-edit@1", fps, size: { ...target.size }, source, fit: request.fit || "cover" };
  if (request.cropX !== undefined) edit.cropX = request.cropX;
  if (request.cropKeys !== undefined) edit.cropKeys = request.cropKeys;
  if (request.view !== undefined) edit.view = request.view;
  if (request.facecam !== undefined) edit.facecam = request.facecam;
  if (keep) edit.cuts = { mode: "manual", keep };
  if (request.music !== undefined) edit.music = { file: request.music, gainDb: request.musicGainDb ?? -22 };
  const { probe } = await probeVideo(dir, source);
  /** @type {object | null} */ let captionsDoc = null;
  if (request.captions !== false) {
    const transcriptFile = resolveInside(dir, "trabalho/transcricao.json");
    if (!fs.existsSync(transcriptFile)) throw new RenderError("no_transcription", "Rode antes: node tools/video-transcribe.js");
    const transcript = JSON.parse(fs.readFileSync(transcriptFile, "utf8"));
    if (transcript.source !== source) throw new RenderError("transcription_mismatch", `A transcricao e de ${transcript.source}, nao de ${source}. Transcreva de novo.`);
    const words = remapWords(transcript.words, snapSegments(keep, fps, probe.durationMs), fps);
    if (!words.length) throw new RenderError("no_speech_left", "Nenhuma palavra ficou dentro dos trechos mantidos. Desligue as legendas ou ajuste os cortes.");
    /** @type {Record<string, unknown>} */ const style = { preset: request.style };
    if (request.font !== undefined) style.font = request.font;
    if (request.fontSize !== undefined) style.fontSize = request.fontSize;
    captionsDoc = buildCaptions(words, { language: transcript.language, position: request.position, style });
    edit.captions = { mode: "word", file: "trabalho/captions.json" };
  }
  // Everything is validated before anything is written: a refused request leaves the last good files untouched.
  const check = validateVideoEdit(edit, { sourceDurationMs: probe.durationMs, maxDurationMs: maxOutputMs() });
  if (!check.ok) {
    const first = check.errors[0];
    if (first.code === "duration_too_long") throw new RenderError("duration_too_long", `O video final teria ${Math.round(probe.durationMs / 1000)} s e o limite e ${Math.round(maxOutputMs() / 1000)} s. Aumente HARNESS_VIDEO_MAX_DURATION_S (maximo 21600) e reinicie o servidor, ou corte o video.`);
    throw new RenderError("invalid_edit", `video-edit@1 invalido: ${first.code} em ${first.path}`);
  }
  if (edit.music && !fs.existsSync(resolveInside(dir, edit.music.file))) throw new RenderError("music_missing", `Arquivo de musica nao encontrado: ${edit.music.file}`);
  const editFile = resolveInside(dir, "trabalho/video-edit.json");
  fs.mkdirSync(path.dirname(editFile), { recursive: true });
  if (captionsDoc) fs.writeFileSync(resolveInside(dir, "trabalho/captions.json"), `${JSON.stringify(captionsDoc, null, 2)}\n`);
  fs.writeFileSync(editFile, `${JSON.stringify(edit, null, 2)}\n`);
  writeRenderOptions(dir, { loudnorm: request.loudnorm !== false, target: target.id });
  return edit;
}

module.exports = { prepareEdit, checkRequest };
