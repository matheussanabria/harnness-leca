#!/usr/bin/env node
// @ts-check
"use strict";
// Final video CLI (EP-27.07, ADR-021): cuts, captions, framing and sound into saida/final.mp4.
//   node tools/video-render.js <project> <video-id> --source bruto/a.mp4 --style yellow|box|band
//        [--no-captions] [--auto-cuts | --keep 0-5000,8000-12000] [--fit cover|contain] [--fps 30]
//        [--position bottom] [--font Montserrat] [--size 72] [--music imagens/m.mp3] [--music-gain -22] [--no-loudnorm]
// Captions come from trabalho/transcricao.json (run tools/video-transcribe.js first) and follow the cuts.
// The user picks the caption style every time. Writes trabalho/video-edit.json and trabalho/captions.json.
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, resolveInside, VideoPathError } = require("./lib/video/paths");
const { probeVideo, ProbeError } = require("../ui/server/services/video-probe.service");
const { snapSegments, remapWords } = require("../ui/server/services/video-timeline.service");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { STYLE_PRESETS } = require("../ui/server/services/video-captions-style");
const { renderVideo, RenderError } = require("../ui/server/services/video-render.service");
const { readCuts } = require("../ui/server/services/video-cuts.service");

loadEnv();
const argv = process.argv.slice(2);
const VALUED = ["--source", "--style", "--keep", "--fit", "--fps", "--position", "--font", "--size", "--music", "--music-gain"];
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
  const fps = option("fps") === undefined ? 30 : Number(option("fps"));
  const autoCuts = argv.includes("--auto-cuts");
  if (autoCuts && option("keep") !== undefined) throw new RenderError("conflicting_cuts", "Use --auto-cuts ou --keep, nao os dois.");
  const manual = option("keep") === undefined ? undefined : parseKeep(String(option("keep")));
  const keep = autoCuts ? readCuts(dir, String(source)) : manual;
  /** @type {any} */ const edit = { schema: "video-edit@1", fps, size: { w: 1080, h: 1920 }, source, fit: option("fit") || "cover" };
  if (keep) edit.cuts = { mode: "manual", keep };
  if (option("music") !== undefined) edit.music = { file: option("music"), gainDb: Number(option("music-gain") ?? -22) };
  if (withCaptions) {
    const transcriptFile = resolveInside(dir, "trabalho/transcricao.json");
    if (!fs.existsSync(transcriptFile)) throw new RenderError("no_transcription", "Rode antes: node tools/video-transcribe.js");
    const transcript = JSON.parse(fs.readFileSync(transcriptFile, "utf8"));
    if (transcript.source !== source) throw new RenderError("transcription_mismatch", `A transcricao e de ${transcript.source}, nao de ${source}. Transcreva de novo.`);
    const { probe } = await probeVideo(dir, String(source));
    const words = remapWords(transcript.words, snapSegments(keep, fps, probe.durationMs), fps);
    if (!words.length) throw new RenderError("no_speech_left", "Nenhuma palavra ficou dentro dos trechos mantidos. Use --no-captions ou ajuste os cortes.");
    /** @type {Record<string, unknown>} */ const style = { preset };
    if (option("font") !== undefined) style.font = option("font");
    if (option("size") !== undefined) style.fontSize = Number(option("size"));
    const captions = buildCaptions(words, { language: transcript.language, position: option("position"), style });
    fs.writeFileSync(resolveInside(dir, "trabalho/captions.json"), `${JSON.stringify(captions, null, 2)}\n`);
    edit.captions = { mode: "word", file: "trabalho/captions.json" };
  }
  fs.mkdirSync(path.dirname(resolveInside(dir, "trabalho/video-edit.json")), { recursive: true });
  fs.writeFileSync(resolveInside(dir, "trabalho/video-edit.json"), `${JSON.stringify(edit, null, 2)}\n`);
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
})().catch((err) => {
  const known = err instanceof RenderError || err instanceof ProbeError || err instanceof VideoPathError || typeof err.code === "string";
  if (!known) throw err;
  console.error(`\n${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
