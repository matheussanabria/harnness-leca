#!/usr/bin/env node
// @ts-check
"use strict";
// Transcription CLI (EP-27.04, ADR-021): audio of a recorded video to words with timing, local only.
//   node tools/video-transcribe.js <project> <video-id> <relative path> [--model base] [--language pt] [--no-vad]
//   --download-model  allow fetching the model from Hugging Face (offline otherwise; audio is never sent)
// Writes trabalho/transcricao.json and trabalho/transcricao.srt inside projects/<project>/video/<video-id>/.
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { transcribeVideo, TranscribeError } = require("../ui/server/services/video-transcribe.service");
const { resolveLocalEngine } = require("../ui/server/services/video-transcribe-engine.service");

loadEnv();
const argv = process.argv.slice(2);
/** @param {string} name */
const option = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--model", "--language"].includes(argv[i - 1])));
const [slug, id, relative] = positional;
if (!slug || !id || !relative) {
  console.error("Uso: node tools/video-transcribe.js <projeto> <id-do-video> <caminho relativo> [--model base] [--language pt] [--no-vad] [--download-model]");
  process.exit(2);
}

(async () => {
  const engine = resolveLocalEngine();
  if (!engine) throw new TranscribeError("engine_missing", "Motor de transcricao nao encontrado. Rode: node tools/video-doctor.js");
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const started = Date.now();
  const result = await transcribeVideo(dir, relative, {
    engine, model: option("model"), language: option("language"), vad: !argv.includes("--no-vad"), allowDownload: argv.includes("--download-model"),
    onProgress: ({ doneMs, totalMs, segments, words }) => {
      const pct = totalMs ? Math.min(100, Math.round((doneMs / totalMs) * 100)) : 0;
      process.stderr.write(`\r${pct}% (${segments} trechos, ${words} palavras)`);
    },
  });
  process.stderr.write("\n");
  console.log(`${result.words} palavras em ${(result.durationMs / 1000).toFixed(1)} s de audio, ${((Date.now() - started) / 1000).toFixed(1)} s de trabalho.`);
  console.log(`Gravado em ${result.file} e ${result.srt}`);
})().catch((err) => {
  // Every failure sets a non-zero exit code, coded or not, so a script can tell a failed run from a good one.
  // exitCode (not process.exit) lets the stderr text reach the pipe before the process ends.
  if (err instanceof TranscribeError || err instanceof VideoPathError || typeof err?.code === "string") console.error(`${err.code}: ${err.message}`);
  else console.error(err);
  process.exitCode = err instanceof VideoPathError ? 2 : 1;
});
