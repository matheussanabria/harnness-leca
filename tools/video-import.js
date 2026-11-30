#!/usr/bin/env node
// @ts-check
"use strict";
// Imports a recording that is already on disk into bruto/ without upload (EP-28.08).
//   node tools/video-import.js <project> <video-id> <absolute path> [--name <file>]
// The path must be inside HARNESS_VIDEO_IMPORT_ROOTS. Ctrl+C cancels and removes the partial copy.
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, ensureVideoDirs, VideoPathError } = require("./lib/video/paths");
const { importRoots, ImportError } = require("../ui/server/services/video-import-roots.service");
const { checkImport } = require("../ui/server/services/video-import-check.service");
const { transferImport } = require("../ui/server/services/video-import-transfer.service");
const { ProbeError } = require("../ui/server/services/video-probe.service");

loadEnv();
const args = process.argv.slice(2);
const nameAt = args.indexOf("--name");
const name = nameAt >= 0 ? args.splice(nameAt, 2)[1] : undefined;
const [slug, id, filePath] = args;
if (!slug || !id || !filePath || args.length > 3 || (nameAt >= 0 && !name)) {
  console.error("Uso: node tools/video-import.js <projeto> <id-do-video> <caminho absoluto> [--name <arquivo>]");
  process.exit(2);
}

/** @param {Error} err */
function fail(err) {
  if (!(err instanceof ImportError || err instanceof ProbeError || err instanceof VideoPathError)) throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exitCode = err instanceof VideoPathError ? 2 : err.code === "import_aborted" ? 130 : 1;
}

async function main() {
  for (const w of importRoots().warnings) console.error(`aviso: ${w}`);
  const { dir } = ensureVideoDirs(projectsRoot(path.join(__dirname, "..")), slug, id);
  const checked = await checkImport({ filePath, dir, name });
  const controller = new AbortController();
  process.once("SIGINT", () => controller.abort());
  const result = await transferImport({
    dir, ...checked, signal: controller.signal,
    onProgress: ({ percent }) => process.stdout.write(`\rCopiando... ${percent}%`),
  });
  if (result.method === "copy") process.stdout.write("\n");
  console.log(`Importado em ${result.file} (${result.method === "hardlink" ? "link fisico" : "copia"}). Calculando sha256...`);
  const { sha256 } = await result.hashDone;
  console.log(sha256 ? `sha256 ${sha256}` : "sha256 nao calculado (o arquivo ja pode ser usado).");
}

main().catch(fail);
