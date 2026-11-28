#!/usr/bin/env node
// @ts-check
"use strict";
// Caption layer CLI (EP-27.06, ADR-021): the user picks the style when generating.
//   node tools/video-captions.js <project> <video-id> --style yellow|box|band
//        [--font Montserrat|Poppins|"Segoe UI"] [--position bottom|middle|top] [--size 72] [--chars 22] [--uppercase] [--fps 30]
// Reads trabalho/transcricao.json and writes trabalho/captions.json and trabalho/legenda/ (PNG and estados.json).
// Cuts are not applied yet (EP-27.05): the captions follow the timeline of the recording.
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, resolveInside, VideoPathError } = require("./lib/video/paths");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { renderCaptions, CaptionsRenderError } = require("../ui/server/services/video-captions-render.service");
const { STYLE_PRESETS } = require("../ui/server/services/video-captions-style");

loadEnv();
const argv = process.argv.slice(2);
const VALUED = ["--style", "--font", "--position", "--size", "--chars", "--fps"];
/** @param {string} name */
const option = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
/** @param {string} name */
const number = (name) => (option(name) === undefined ? undefined : Number(option(name)));
const [slug, id] = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.includes(argv[i - 1])));
const preset = option("style");

if (!slug || !id || !preset) {
  console.error("Uso: node tools/video-captions.js <projeto> <id-do-video> --style <estilo> [--font Montserrat] [--position bottom] [--size 72] [--chars 22] [--uppercase] [--fps 30]");
  console.error("Escolha o estilo:");
  for (const [name, label] of Object.entries(STYLE_PRESETS)) console.error(`  ${name.padEnd(7)} ${label}`);
  process.exit(2);
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const transcriptFile = resolveInside(dir, "trabalho/transcricao.json");
  if (!fs.existsSync(transcriptFile)) throw new CaptionsRenderError("no_transcription", "Rode antes: node tools/video-transcribe.js");
  const transcript = JSON.parse(fs.readFileSync(transcriptFile, "utf8"));
  /** @type {Record<string, unknown>} */ const style = { preset };
  if (option("font") !== undefined) style.font = option("font");
  if (option("size") !== undefined) style.fontSize = number("size");
  if (argv.includes("--uppercase")) style.uppercase = true;
  const captions = buildCaptions(transcript.words, { language: transcript.language, position: option("position"), maxCharsPerLine: number("chars"), style });
  fs.writeFileSync(resolveInside(dir, "trabalho/captions.json"), `${JSON.stringify(captions, null, 2)}\n`);
  const started = Date.now();
  const result = await renderCaptions({
    captions, durationMs: transcript.durationMs, fps: number("fps"), outDir: path.join(dir, "trabalho", "legenda"),
    onProgress: (done, total) => process.stderr.write(`\r${done}/${total}`),
  });
  process.stderr.write("\n");
  console.log(`${result.images} imagens para ${result.states} estados em ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  console.log(`Gravado em ${result.file}`);
})().catch((err) => {
  const known = err instanceof CaptionsRenderError || err instanceof VideoPathError || err.code === "invalid_captions";
  if (!known) throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
