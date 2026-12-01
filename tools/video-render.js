#!/usr/bin/env node
// @ts-check
"use strict";
// Final video CLI (EP-27.07, ADR-021): cuts, captions, framing and sound into saida/final.mp4.
//   node tools/video-render.js <project> <video-id> --source bruto/a.mp4 --style yellow|box|band
//        [--no-captions] [--auto-cuts | --keep 0-5000,8000-12000] [--fit cover|contain] [--fps 30]
//        [--position bottom] [--font Montserrat] [--size 72] [--music imagens/m.mp3] [--music-gain -22] [--no-loudnorm] [--target reels|tiktok|shorts|youtube]
// Captions come from trabalho/transcricao.json (run tools/video-transcribe.js first) and follow the cuts.
// The user picks the caption style every time. Writes trabalho/video-edit.json and trabalho/captions.json.
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { ProbeError } = require("../ui/server/services/video-probe.service");
const { STYLE_PRESETS } = require("../ui/server/services/video-captions-style");
const { renderVideo, RenderError } = require("../ui/server/services/video-render.service");
const { prepareEdit } = require("../ui/server/services/video-render-request.service");
const { checkAfterRender } = require("../ui/server/services/video-check.service");

loadEnv();
const argv = process.argv.slice(2);
const VALUED = ["--source", "--style", "--keep", "--fit", "--fps", "--position", "--font", "--size", "--music", "--music-gain", "--target"];
/** @param {string} name */
const option = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const [slug, id] = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.includes(argv[i - 1])));
const source = option("source");
const preset = option("style");
const withCaptions = !argv.includes("--no-captions");

if (!slug || !id || !source || (withCaptions && !preset)) {
  console.error("Uso: node tools/video-render.js <projeto> <id-do-video> --source bruto/arquivo.mp4 --style <estilo> [--auto-cuts | --keep 0-5000,8000-12000] [--fit cover|contain] [--music imagens/trilha.mp3]");
  console.error("Escolha o estilo da legenda (ou use --no-captions):");
  for (const [name, label] of Object.entries(STYLE_PRESETS)) console.error(`  ${name.padEnd(7)} ${label}`);
  process.exit(2);
}

/** "0-5000,8000-12000" in milliseconds. @param {string} text */
function parseKeep(text) {
  return text.split(",").map((part) => {
    const m = /^(\d+)-(\d+)$/.exec(part.trim());
    if (!m) throw new RenderError("invalid_keep", `Trecho invalido: "${part}". Use inicio-fim em milissegundos.`);
    return { from: Number(m[1]), to: Number(m[2]) };
  });
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const autoCuts = argv.includes("--auto-cuts");
  const size = option("size") === undefined ? undefined : Number(option("size"));
  const edit = await prepareEdit(dir, {
    source: String(source), style: preset, captions: withCaptions, autoCuts,
    keep: option("keep") === undefined ? undefined : parseKeep(String(option("keep"))),
    fit: option("fit"), fps: option("fps") === undefined ? undefined : Number(option("fps")),
    position: option("position"), font: option("font"), fontSize: size,
    music: option("music"), musicGainDb: option("music-gain") === undefined ? undefined : Number(option("music-gain")),
    loudnorm: !argv.includes("--no-loudnorm"), target: option("target"),
  });
  const abort = new AbortController();
  process.once("SIGINT", () => abort.abort());
  const result = await renderVideo(dir, edit, {
    signal: abort.signal, loudnorm: !argv.includes("--no-loudnorm"),
    onProgress: ({ step, percent }) => process.stderr.write(`\r${step} ${percent}%        `),
  });
  process.stderr.write("\n");
  for (const w of result.warnings) console.log(`aviso [${w.code}] ${w.message}`);
  console.log(`${(result.durationMs / 1000).toFixed(1)} s em ${result.size.w}x${result.size.h}. Tempos (s): ${Object.entries(result.timingsMs).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(", ")}`);
  console.log(`Gravado em ${result.file}`);
  const check = await checkAfterRender(dir, result.output);
  for (const p of check.problems) console.log(`conferencia [${p.status}] ${p.id}: ${p.message}`);
  console.log(`Conferencia: ${check.status}${check.report ? `. Relatorio: ${path.join(dir, check.report)}` : ""}`);
  // A failed or unrunnable check is a failed render for scripts (same rule as tools/video-edit.js render).
  if (check.status === "failed" || check.status === "error") process.exitCode = 1;
})().catch((err) => {
  const known = err instanceof RenderError || err instanceof ProbeError || err instanceof VideoPathError || typeof err.code === "string";
  if (!known) throw err;
  console.error(`\n${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
