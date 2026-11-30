// @ts-check
"use strict";
/**
 * Transcription of a recorded video (EP-27.04, ADR-021): extract 16 kHz mono audio with ffmpeg, run an engine, write
 * `trabalho/transcricao.json` (`transcription@1`, words compatible with captions@1) and `trabalho/transcricao.srt`.
 * Long audio (EP-27.04 RF5): the audio stays on disk, every segment is appended to `transcricao.partial.jsonl` as it
 * arrives and reported through `onProgress`, so a job of an hour or more shows progress and can be cancelled.
 * A remote engine only runs with explicit consent; a local engine stays offline unless `allowDownload` asks for the model.
 */
const fs = require("fs");
const path = require("path");
const { runProgram, probeVideo } = require("./video-probe.service");
const { audioBytesFor, assertFreeSpace } = require("./video-disk-space.service");
const { normalizeWords, toSrt } = require("./video-transcribe-words.service");
const { MODELS, DEFAULT_MODEL, EngineError } = require("./video-transcribe-engine.service");
const { validateCaptions } = require("./video-schema-captions");
const { loadResume, startPartial } = require("./video-transcribe-resume.service");
const { buildIndex } = require("./video-index.service");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { resolveInside } = require("../../../tools/lib/video/paths");

const LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;
const EXTRACT_TIMEOUT_MS = 30 * 60 * 1000;

class TranscribeError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} file @param {string | Buffer} content */
function writeAtomic(file, content) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

/**
 * Audio of the video as WAV, mono, 16 kHz, written atomically.
 * @param {{ ffmpeg: string, input: string, output: string, run?: typeof runProgram, timeoutMs?: number }} spec
 */
async function extractAudio({ ffmpeg, input, output, run = runProgram, timeoutMs = EXTRACT_TIMEOUT_MS }) {
  const tmp = `${output}.${process.pid}.tmp`;
  // `-i` keeps a file name that starts with "-" from being read as an option; `-f wav` because the tmp name has no extension.
  const args = ["-y", "-v", "error", "-i", input, "-vn", "-map", "0:a:0", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", "-f", "wav", tmp];
  let result;
  try { result = await run(ffmpeg, args, { timeoutMs }); } catch (err) { throw new TranscribeError("audio_extract_failed", `Nao foi possivel executar o ffmpeg: ${String(/** @type {Error} */ (err).message).slice(0, 200)}`); }
  if (result.timedOut) { fs.rmSync(tmp, { force: true }); throw new TranscribeError("audio_extract_failed", "A extracao do audio demorou demais."); }
  if (result.code !== 0) {
    fs.rmSync(tmp, { force: true });
    const noAudio = /does not contain any stream|matches no streams|Stream map '0:a:0'/.test(result.stderr);
    throw new TranscribeError(noAudio ? "no_audio" : "audio_extract_failed", noAudio ? "O video nao tem audio para transcrever." : `O ffmpeg falhou: ${result.stderr.trim().split(/\r?\n/)[0] || "sem detalhe"}`.slice(0, 300));
  }
  fs.renameSync(tmp, output);
}

/**
 * @param {string} dir absolute folder of the video @param {string} relative e.g. "bruto/gravacao.mp4"
 * @param {{
 *   engine: { name: string, remote: boolean, run: (opts: any) => Promise<void> }, resume?: boolean,
 *   ffmpeg?: string, run?: typeof runProgram, ffprobe?: string,
 *   probe?: (dir: string, relative: string, opts?: object) => Promise<{ probe: { durationMs: number } }>,
 *   statfs?: (dir: string) => { bavail: number | bigint, bsize: number | bigint }, model?: string, language?: string, vad?: boolean, consent?: boolean, allowDownload?: boolean,
 *   onProgress?: (p: { doneMs: number, totalMs: number, segments: number, words: number }) => void, signal?: AbortSignal
 * }} options
 */
async function transcribeVideo(dir, relative, options) {
  const model = options.model || process.env.HARNESS_WHISPER_MODEL || DEFAULT_MODEL;
  const language = options.language || "pt";
  if (!MODELS.has(model)) throw new TranscribeError("invalid_model", `Modelo invalido. Use um destes: ${[...MODELS].join(", ")}.`);
  if (!LANGUAGE_RE.test(language)) throw new TranscribeError("invalid_language", 'O idioma deve parecer "pt" ou "pt-BR".');
  if (options.engine.remote && options.consent !== true) throw new TranscribeError("consent_required", "Este motor envia o audio para fora desta maquina. Precisa do seu consentimento explicito.");
  const input = resolveInside(dir, relative);
  if (!fs.existsSync(input)) throw new TranscribeError("file_not_found", "Arquivo de video nao encontrado.");
  const ffmpeg = options.ffmpeg || resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
  if (!ffmpeg) throw new TranscribeError("ffmpeg_missing", "ffmpeg nao encontrado. Rode: node tools/video-doctor.js");

  const work = resolveInside(dir, "trabalho/transcricao.json");
  fs.mkdirSync(path.dirname(work), { recursive: true });
  const audio = resolveInside(dir, "trabalho/audio-16k.wav");
  // The source is probed first (limits of EP-28.07); its duration sizes the free-space check.
  const probed = await (options.probe || probeVideo)(dir, relative, { ffprobe: options.ffprobe });
  assertFreeSpace(path.dirname(work), audioBytesFor(probed.probe.durationMs), { statfs: options.statfs });
  await extractAudio({ ffmpeg, input, output: audio, run: options.run });

  const partial = resolveInside(dir, "trabalho/transcricao.partial.jsonl");
  // A new run keeps the windows an earlier run finished (same source, model, language and filter).
  const meta = { source: relative, model, language, vad: options.vad !== false, audioBytes: fs.statSync(audio).size };
  const kept = options.resume === false ? { words: [], segments: 0, resumeFrom: 0 } : loadResume(partial, meta);
  startPartial(partial, meta, kept);
  /** @type {import("./video-transcribe-words.service").Word[]} */ const words = [...kept.words];
  let durationMs = 0;
  let segments = kept.segments;
  try {
    await options.engine.run({
      audioFile: audio, model, language: language.slice(0, 2), vad: options.vad !== false, allowDownload: options.allowDownload === true, resumeFrom: kept.resumeFrom, signal: options.signal,
      onEvent: (/** @type {any} */ event) => {
        if (event.type === "info") durationMs = Math.round(Number(event.duration) * 1000) || 0;
        if (event.type === "window") { fs.appendFileSync(partial, `${JSON.stringify({ window: Number(event.end) })}
`); return; }
        if (event.type !== "segment") return;
        const part = normalizeWords(event.words);
        words.push(...part);
        segments += 1;
        fs.appendFileSync(partial, `${JSON.stringify({ start: event.start, end: event.end, words: part })}\n`);
        const last = part.length ? part[part.length - 1].endMs : Math.round(Number(event.end) * 1000);
        options.onProgress?.({ doneMs: last, totalMs: durationMs, segments, words: words.length });
      },
    });
  } catch (err) {
    if (err instanceof EngineError) throw new TranscribeError(err.code, err.message);
    throw err;
  }
  words.sort((a, b) => a.startMs - b.startMs);
  if (!words.length) throw new TranscribeError("no_speech", "Nenhuma fala foi reconhecida no audio.");
  const check = validateCaptions({ schema: "captions@1", language, words });
  // A transcription is not a captions file: the captions@1 word cap must not throw away hours of work.
  const errors = check.errors.filter((e) => e.code !== "too_many_words");
  if (errors.length) throw new TranscribeError("invalid_engine_output", `A saida do motor nao e valida: ${errors[0].code} em ${errors[0].path}`);
  const lastEnd = words[words.length - 1].endMs;
  const doc = { schema: "transcription@1", language, model, engine: options.engine.name, remote: Boolean(options.engine.remote), vad: options.vad !== false, source: relative, durationMs: Math.max(durationMs, lastEnd), words };
  writeAtomic(work, `${JSON.stringify(doc, null, 2)}\n`);
  const srt = resolveInside(dir, "trabalho/transcricao.srt");
  writeAtomic(srt, toSrt(words));
  writeAtomic(resolveInside(dir, "trabalho/indice.json"), `${JSON.stringify(buildIndex(words), null, 2)}
`);
  fs.rmSync(partial, { force: true });
  return { file: work, srt, resumedFrom: kept.resumeFrom, words: words.length, durationMs: doc.durationMs, warnings: check.warnings };
}

module.exports = { transcribeVideo, extractAudio, TranscribeError, EXTRACT_TIMEOUT_MS };
