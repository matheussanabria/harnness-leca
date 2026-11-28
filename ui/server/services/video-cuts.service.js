// @ts-check
"use strict";
/**
 * Automatic cuts of a recorded video (EP-27.05, ADR-021): read `trabalho/transcricao.json`, detect the audio silences
 * with ffmpeg and write `trabalho/cortes.json` (`cuts@1`). The file is separate from the render on purpose: it can be
 * reviewed and edited without transcribing again.
 */
const fs = require("fs");
const path = require("path");
const { probeVideo, runProgram } = require("./video-probe.service");
const { planCuts, CutsError, DEFAULT_MIN_PAUSE_MS, DEFAULT_PAD_MS } = require("./video-cuts-plan.service");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { resolveInside } = require("../../../tools/lib/video/paths");

const DEFAULT_NOISE_DB = -35;
const DETECT_TIMEOUT_MS = 30 * 60 * 1000;
const REMOVED_WARNING = 0.25;

/**
 * Reads the lines of `ametadata=print`. A silence still open at the end of the file lasts until the end.
 * @param {string} text @param {number} sourceMs
 * @returns {{ from: number, to: number }[]}
 */
function parseSilences(text, sourceMs) {
  /** @type {{ from: number, to: number }[]} */ const out = [];
  /** @type {number | null} */ let start = null;
  for (const m of text.matchAll(/lavfi\.silence_(start|end)=(-?[\d.]+)/g)) {
    const ms = Math.max(0, Math.min(sourceMs, Math.round(Number(m[2]) * 1000)));
    if (m[1] === "start") start = ms;
    else if (start !== null) { if (ms > start) out.push({ from: start, to: ms }); start = null; }
  }
  if (start !== null && sourceMs > start) out.push({ from: start, to: sourceMs });
  return out;
}

/**
 * @param {{ ffmpeg: string, input: string, sourceMs: number, minSilenceMs: number, noiseDb: number, run?: typeof runProgram, timeoutMs?: number }} spec
 */
async function detectSilences({ ffmpeg, input, sourceMs, minSilenceMs, noiseDb, run = runProgram, timeoutMs = DETECT_TIMEOUT_MS }) {
  const filter = `silencedetect=noise=${noiseDb}dB:d=${(minSilenceMs / 1000).toFixed(3)},ametadata=mode=print:file=-`;
  let result;
  try {
    result = await run(ffmpeg, ["-v", "error", "-nostats", "-i", input, "-vn", "-map", "0:a:0", "-af", filter, "-f", "null", "-"], { timeoutMs });
  } catch (err) {
    throw new CutsError("silence_detect_failed", `Nao foi possivel executar o ffmpeg: ${String(/** @type {Error} */ (err).message).slice(0, 200)}`);
  }
  if (result.timedOut || result.code !== 0) throw new CutsError("silence_detect_failed", `A deteccao de silencio falhou: ${result.stderr.trim().split(/\r?\n/)[0] || "tempo esgotado"}`.slice(0, 300));
  return parseSilences(result.stdout, sourceMs);
}

/** @param {string} dir @param {string} source @returns {any} */
function readTranscription(dir, source) {
  const file = resolveInside(dir, "trabalho/transcricao.json");
  if (!fs.existsSync(file)) throw new CutsError("no_transcription", "Rode antes: node tools/video-transcribe.js");
  let doc;
  try { doc = JSON.parse(fs.readFileSync(file, "utf8")); } catch { throw new CutsError("invalid_transcription", "A transcricao nao e um JSON valido."); }
  if (doc.source !== source) throw new CutsError("transcription_mismatch", `A transcricao e de ${doc.source}, nao de ${source}. Transcreva de novo.`);
  if (!Array.isArray(doc.words)) throw new CutsError("invalid_transcription", "A transcricao nao tem a lista de palavras.");
  return doc;
}

/**
 * @param {string} dir absolute folder of the video @param {string} source e.g. "bruto/gravacao.mp4"
 * @param {{ minPauseMs?: number, padMs?: number, noiseDb?: number, silence?: boolean, ffmpeg?: string, ffprobe?: string, run?: typeof runProgram }} [options]
 */
async function createCuts(dir, source, options = {}) {
  const minPauseMs = options.minPauseMs ?? DEFAULT_MIN_PAUSE_MS;
  const padMs = options.padMs ?? DEFAULT_PAD_MS;
  const noiseDb = options.noiseDb ?? DEFAULT_NOISE_DB;
  if (!Number.isInteger(noiseDb) || noiseDb < -80 || noiseDb > -10) throw new CutsError("invalid_noise", "O limiar de silencio precisa ser um inteiro entre -80 e -10 dB.");
  const transcript = readTranscription(dir, source);
  const { probe } = await probeVideo(dir, source, { ffprobe: options.ffprobe });
  const sourceMs = Math.floor(probe.durationMs);
  // Checks the parameters before ffmpeg runs.
  planCuts(transcript.words, { sourceMs, minPauseMs, padMs });

  /** @type {{ code: string, message: string }[]} */ const warnings = [];
  /** @type {{ from: number, to: number }[] | undefined} */ let silences;
  let silence = "off";
  if (options.silence !== false) {
    const ffmpeg = options.ffmpeg || resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
    if (!ffmpeg || !probe.hasAudio) {
      silence = "unavailable";
      warnings.push({ code: "silence_unavailable", message: "Sem ffmpeg ou sem audio: os cortes vieram so do tempo das palavras." });
    } else {
      const found = await detectSilences({ ffmpeg, input: resolveInside(dir, source), sourceMs, noiseDb, minSilenceMs: Math.max(100, minPauseMs - 2 * padMs), run: options.run });
      if (found.length) { silences = found; silence = "used"; }
      else {
        silence = "none-found";
        warnings.push({ code: "no_silence_found", message: `Nenhum silencio abaixo de ${noiseDb} dB (audio com ruido?): os cortes vieram so do tempo das palavras.` });
      }
    }
  }
  const plan = planCuts(transcript.words, { sourceMs, minPauseMs, padMs, silences });
  if (plan.dropped) warnings.push({ code: "cuts_dropped", message: `${plan.dropped} cortes curtos foram ignorados para respeitar o limite de trechos.` });
  if (plan.removedMs / sourceMs > REMOVED_WARNING) {
    warnings.push({ code: "large_removal", message: `Os cortes removem ${Math.round((plan.removedMs / sourceMs) * 100)}% do video. Em gravacao de tela o silencio costuma importar: revise antes de renderizar.` });
  }
  const doc = { schema: "cuts@1", source, sourceDurationMs: sourceMs, minPauseMs, padMs, noiseDb, silence, keep: plan.keep, removedMs: plan.removedMs, outputMs: plan.outputMs, warnings };
  const file = resolveInside(dir, "trabalho/cortes.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return { file, cuts: plan.cuts.length, ...doc };
}

/** Kept segments of a saved cuts.json for the same source. @param {string} dir @param {string} source */
function readCuts(dir, source) {
  const file = resolveInside(dir, "trabalho/cortes.json");
  if (!fs.existsSync(file)) throw new CutsError("no_cuts", "Rode antes: node tools/video-cuts.js");
  let doc;
  try { doc = JSON.parse(fs.readFileSync(file, "utf8")); } catch { throw new CutsError("invalid_cuts", "cortes.json nao e um JSON valido."); }
  if (doc.schema !== "cuts@1" || !Array.isArray(doc.keep) || !doc.keep.length) throw new CutsError("invalid_cuts", "cortes.json nao segue o formato cuts@1.");
  if (doc.source !== source) throw new CutsError("cuts_mismatch", `Os cortes sao de ${doc.source}, nao de ${source}. Gere de novo.`);
  return /** @type {{ from: number, to: number }[]} */ (doc.keep);
}

module.exports = { createCuts, readCuts, detectSilences, parseSilences, DEFAULT_NOISE_DB };
