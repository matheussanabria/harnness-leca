#!/usr/bin/env node
// @ts-check
"use strict";
// Media probe CLI (EP-27.03, ADR-021): describes one recorded video and writes trabalho/sonda.json.
//   node tools/video-probe.js <project> <video-id> <path relative to the video folder>
//   node tools/video-probe.js meu-projeto reel-01 bruto/gravacao.mp4
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { probeVideo, ProbeError } = require("../ui/server/services/video-probe.service");

loadEnv();
const [slug, id, relative] = process.argv.slice(2);
if (!slug || !id || !relative) {
  console.error("Uso: node tools/video-probe.js <projeto> <id-do-video> <caminho relativo, ex.: bruto/gravacao.mp4>");
  process.exit(2);
}
try {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  probeVideo(dir, relative).then(({ probe, warnings, file }) => {
    console.log(`${probe.width}x${probe.height} a ${probe.fps} fps${probe.fpsVariable ? " (variavel)" : ""}, ${(probe.durationMs / 1000).toFixed(1)} s, audio: ${probe.hasAudio ? "sim" : "nao"}`);
    for (const w of warnings) console.log(`aviso [${w.code}] ${w.message}`);
    console.log(`Gravado em ${file}`);
  }).catch((err) => {
    if (!(err instanceof ProbeError)) throw err;
    console.error(`${err.code}: ${err.message}`);
    process.exitCode = 1;
  });
} catch (err) {
  if (!(err instanceof VideoPathError)) throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exitCode = 2;
}
