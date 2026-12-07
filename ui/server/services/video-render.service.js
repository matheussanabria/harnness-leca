// @ts-check
"use strict";
/**
 * Composition of the final video (EP-27.07, ADR-021): probe, check the video-edit@1, render the caption layer, run
 * ffmpeg with progress, timeout and cancel, and publish `saida/final.mp4` atomically. An earlier output is never
 * replaced (final-2.mp4, ...). The time of each step is written to `trabalho/render.json`.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { probeVideo } = require("./video-probe.service");
const { validateVideoEdit } = require("./video-schema.service");
const { renderCaptions } = require("./video-captions-render.service");
const { snapSegments, outputFrames, framesToMs } = require("./video-timeline.service");
const { buildFilter, buildArgs, captionList, transparentPng } = require("./video-compose-plan.service");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { maxOutputMs } = require("../../../tools/lib/video/limits");
const { layerHash, readRenderOptions } = require("./video-render-files.service");
const { targetFor, durationWarning } = require("./video-targets");

const MIN_TIMEOUT_MS = 10 * 60 * 1000;
const TIMEOUT_PER_OUTPUT_MS = 10;
const CROP_WARNING = 0.1;
const OUTPUT_DIR_RE = /^saida(\/recortes\/[\w-]{1,90})?$/; // saida, or one batch clip folder (EP-28.05); no dot, so no ".."

class RenderError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * Runs ffmpeg with an argument vector and no shell, reporting progress from `-progress pipe:1`.
 * @param {string} file @param {string[]} args
 * @param {{ cwd?: string, timeoutMs: number, signal?: AbortSignal, onTime?: (ms: number) => void }} options
 * @returns {Promise<void>}
 */
function runFfmpeg(file, args, { cwd, timeoutMs, signal, onTime }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new RenderError("cancelled", "Render cancelado."));
    const child = spawn(file, args, { cwd, shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let reason = "";
    const stop = (/** @type {string} */ why) => { reason = why; child.kill("SIGKILL"); };
    const onAbort = () => stop("cancelled");
    const timer = setTimeout(() => stop("render_timeout"), timeoutMs);
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (d) => { const m = [...String(d).matchAll(/out_time_us=(\d+)/g)].pop(); if (m) onTime?.(Number(m[1]) / 1000); });
    child.stderr.on("data", (d) => { if (stderr.length < 8192) stderr += d; });
    const done = (/** @type {Error | null} */ err) => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); err ? reject(err) : resolve(); };
    child.on("error", (err) => done(new RenderError("ffmpeg_failed", `Nao foi possivel executar o ffmpeg: ${err.message}`.slice(0, 300))));
    child.on("close", (code) => {
      if (reason) return done(new RenderError(reason, reason === "cancelled" ? "Render cancelado." : "O render passou do tempo limite."));
      if (code === 0) return done(null);
      return done(new RenderError("ffmpeg_failed", `O ffmpeg falhou: ${stderr.trim().split(/\r?\n/).slice(-2).join(" | ") || `codigo ${code}`}`.slice(0, 400)));
    });
  });
}

/** First free name in the output folder: earlier results are kept. @param {string} dir */
function freeOutput(dir) {
  for (let n = 1; n < 10000; n += 1) {
    const name = n === 1 ? "final.mp4" : `final-${n}.mp4`;
    if (!fs.existsSync(path.join(dir, name))) return path.join(dir, name);
  }
  throw new RenderError("too_many_outputs", "A pasta saida/ tem arquivos demais.");
}

/** Features of video-edit@1 that are not built yet are refused instead of silently ignored. @param {any} edit */
function assertSupported(edit) {
  if (edit.cuts?.mode === "auto-silence") throw new RenderError("cuts_not_available", "O render nao planeja cortes. Gere cortes.json (tools/video-cuts.js) e envie os trechos em modo manual.");
  if (edit.overlays?.length) throw new RenderError("overlays_not_available", "Telas sobrepostas ainda nao sao compostas.");
  if (edit.style !== undefined) throw new RenderError("style_not_available", "Perfis de estilo ainda nao existem (historia 27.10).");
}

/**
 * @param {string} dir absolute folder of the video
 * @param {any} edit video-edit@1 document
 * @param {{
 *   outputDir?: string, ffmpeg?: string, ffprobe?: string, signal?: AbortSignal, timeoutMs?: number, maxDurationMs?: number, loudnorm?: boolean,
 *   onProgress?: (p: { step: string, percent: number }) => void,
 *   renderLayer?: typeof renderCaptions
 * }} [options]
 */
async function renderVideo(dir, edit, options = {}) {
  /** @type {Record<string, number>} */ const timings = {};
  const timed = async (/** @type {string} */ step, /** @type {() => any} */ work) => {
    if (options.signal?.aborted) throw new RenderError("cancelled", "Render cancelado.");
    const started = Date.now();
    options.onProgress?.({ step, percent: 0 });
    const result = await work();
    timings[step] = Date.now() - started;
    return result;
  };
  const maxDurationMs = options.maxDurationMs ?? maxOutputMs();
  const loudnorm = options.loudnorm ?? readRenderOptions(dir).loudnorm;
  const shape = validateVideoEdit(edit, { maxDurationMs });
  if (!shape.ok) throw new RenderError("invalid_edit", `video-edit@1 invalido: ${shape.errors[0].code} em ${shape.errors[0].path}`);
  assertSupported(edit);
  const outputDir = options.outputDir ?? "saida"; // relative to the video folder
  if (!OUTPUT_DIR_RE.test(outputDir)) throw new RenderError("invalid_output_dir", "Pasta de saida invalida.");
  const ffmpeg = options.ffmpeg || resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
  if (!ffmpeg) throw new RenderError("ffmpeg_missing", "ffmpeg nao encontrado. Rode: node tools/video-doctor.js");

  const { probe, warnings } = await timed("probe", () => probeVideo(dir, edit.source, { ffprobe: options.ffprobe }));
  const check = validateVideoEdit(edit, { maxDurationMs, sourceDurationMs: probe.durationMs });
  if (!check.ok) throw new RenderError("invalid_edit", `video-edit@1 invalido: ${check.errors[0].code} em ${check.errors[0].path}`);
  const { fps, size } = edit;
  const segments = snapSegments(edit.cuts?.keep, fps, probe.durationMs);
  const frames = outputFrames(segments);
  if (!frames) throw new RenderError("empty_output", "Os cortes nao deixam nenhum quadro.");
  const fit = edit.fit || "cover";
  const sourceRatio = probe.width / probe.height;
  if (fit === "cover" && Math.abs(sourceRatio / (size.w / size.h) - 1) > CROP_WARNING) {
    warnings.push({ code: "cropped", message: `O video de ${probe.width}x${probe.height} sera cortado para ${size.w}x${size.h}. Use fit "contain" para manter a imagem inteira.` });
  }
  const chosen = readRenderOptions(dir).target; // only a destination the person chose can warn
  const target = chosen ? targetFor(chosen) : null;
  const lengthWarning = target && durationWarning(target, framesToMs(frames, fps));
  if (lengthWarning) warnings.push(lengthWarning);
  const work = resolveInside(dir, "trabalho/render.json");
  const workDir = path.dirname(work);
  fs.mkdirSync(workDir, { recursive: true });

  const captions = edit.captions?.mode === "word";
  if (captions) {
    await timed("captions", async () => {
      const file = resolveInside(dir, edit.captions.file);
      if (!fs.existsSync(file)) throw new RenderError("captions_missing", `Arquivo de legendas nao encontrado: ${edit.captions.file}`);
      let doc;
      try { doc = JSON.parse(fs.readFileSync(file, "utf8")); } catch { throw new RenderError("invalid_captions", "O arquivo de legendas nao e JSON valido."); }
      const render = options.renderLayer || renderCaptions;
      const layer = await render({
        captions: doc, durationMs: framesToMs(frames, fps), fps, size, outDir: path.join(workDir, "legenda"), signal: options.signal,
        onProgress: (done, total) => options.onProgress?.({ step: "captions", percent: Math.round((done / total) * 100) }),
      });
      const states = JSON.parse(fs.readFileSync(layer.file, "utf8"));
      fs.writeFileSync(path.join(workDir, "legenda-vazia.png"), transparentPng(size.w, size.h));
      fs.writeFileSync(path.join(workDir, "legenda.ffconcat"), captionList(states.items, { fps, folder: "legenda", blank: "legenda-vazia.png" }));
    });
  }
  const musicFile = edit.music ? resolveInside(dir, edit.music.file) : undefined;
  if (musicFile && !fs.existsSync(musicFile)) throw new RenderError("music_missing", `Arquivo de musica nao encontrado: ${edit.music.file}`);

  /** @type {import("./video-compose-plan.service").PlanSpec} */
  const spec = {
    segments, sourceFrames: Math.floor((probe.durationMs * fps) / 1000), fps, size, fit, ...(typeof edit.cropX === "number" ? { cropX: edit.cropX } : {}), ...(Array.isArray(edit.cropKeys) ? { cropKeys: edit.cropKeys } : {}), ...(typeof edit.view === "number" ? { view: edit.view } : {}), ...(edit.facecam ? { facecam: edit.facecam } : {}), hasAudio: probe.hasAudio, captions,
    music: edit.music ? { gainDb: edit.music.gainDb } : null, loudnorm,
  };
  const filterFile = path.join(workDir, "compose.filter");
  fs.writeFileSync(filterFile, buildFilter(spec).script);
  const outDir = path.dirname(resolveInside(dir, `${outputDir}/final.mp4`));
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = path.join(outDir, `render-${process.pid}-${Date.now()}.tmp`);
  const durationMs = framesToMs(frames, fps);
  const captionsHash = captions ? layerHash(path.join(workDir, "legenda")) : null; // the layer this output is made of
  try {
    await timed("compose", () => runFfmpeg(ffmpeg, buildArgs({ ...spec, source: resolveInside(dir, edit.source), captionList: path.join(workDir, "legenda.ffconcat"), musicFile, filterFile, output: tmp }), {
      timeoutMs: options.timeoutMs ?? Math.max(MIN_TIMEOUT_MS, durationMs * TIMEOUT_PER_OUTPUT_MS), signal: options.signal,
      onTime: (ms) => options.onProgress?.({ step: "compose", percent: Math.min(100, Math.round((ms / durationMs) * 100)) }),
    }));
    const output = freeOutput(outDir);
    fs.renameSync(tmp, output);
    const report = { source: edit.source, output: `${outputDir}/${path.basename(output)}`, durationMs, frames, fps, size, fit, captions, captionsHash, timingsMs: timings, warnings };
    fs.writeFileSync(work, `${JSON.stringify(report, null, 2)}\n`);
    return { file: output, ...report };
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp); // only this run's own half-written file
  }
}

module.exports = { renderVideo, runFfmpeg, freeOutput, RenderError, MIN_TIMEOUT_MS };
