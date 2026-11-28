#!/usr/bin/env node
// @ts-check
"use strict";
// Automatic video check CLI (EP-27.08): writes saida/conferencia.md and the contact sheet. Exit code 1 when it fails.
//   node tools/video-check.js <project> <video-id> [saida/final.mp4]
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { checkVideo } = require("../ui/server/services/video-check.service");

loadEnv();
const [slug, id, output] = process.argv.slice(2);
if (!slug || !id) {
  console.error("Uso: node tools/video-check.js <projeto> <id-do-video> [saida/final.mp4]");
  process.exit(2);
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const result = await checkVideo(dir, { output });
  for (const i of result.items) console.log(`[${i.status}] ${i.id}: ${i.message}`);
  console.log(`Resultado: ${result.status}. Relatorio: ${path.join(dir, result.report)}`);
  if (result.status === "failed") process.exitCode = 1;
})().catch((err) => {
  if (!(err instanceof VideoPathError) && typeof err.code !== "string") throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
