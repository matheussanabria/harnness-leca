#!/usr/bin/env node
// @ts-check
"use strict";
// Automatic cuts CLI (EP-27.05, ADR-021): writes trabalho/cortes.json from the transcription and the audio silences.
//   node tools/video-cuts.js <project> <video-id> bruto/a.mp4 [--min-pause 400] [--pad 80] [--noise -35] [--words-only]
// Then render with: node tools/video-render.js <project> <video-id> --source bruto/a.mp4 --style yellow --auto-cuts
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { createCuts } = require("../ui/server/services/video-cuts.service");

loadEnv();
const argv = process.argv.slice(2);
const VALUED = ["--min-pause", "--pad", "--noise"];
/** @param {string} name */
const number = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? Number(argv[i + 1]) : undefined; };
const [slug, id, source] = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.includes(argv[i - 1])));

if (!slug || !id || !source) {
  console.error("Uso: node tools/video-cuts.js <projeto> <id-do-video> <arquivo dentro da pasta do video> [--min-pause 400] [--pad 80] [--noise -35] [--words-only]");
  process.exit(2);
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const result = await createCuts(dir, source, { minPauseMs: number("min-pause"), padMs: number("pad"), noiseDb: number("noise"), silence: !argv.includes("--words-only") });
  for (const w of result.warnings) console.log(`aviso [${w.code}] ${w.message}`);
  const s = (/** @type {number} */ ms) => (ms / 1000).toFixed(1);
  console.log(`${result.cuts} cortes: de ${s(result.sourceDurationMs)} s para ${s(result.outputMs)} s (${s(result.removedMs)} s removidos).`);
  console.log(`Gravado em ${result.file}`);
})().catch((err) => {
  if (!(err instanceof VideoPathError) && typeof err.code !== "string") throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
