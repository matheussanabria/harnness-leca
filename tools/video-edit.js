#!/usr/bin/env node
// @ts-check
"use strict";
// Video editing tools for agents (EP-27.09). The same two tools as VIDEO_TOOL_DEFINITIONS, plus show and render.
//   node tools/video-edit.js <project> <video-id> show
//   node tools/video-edit.js <project> <video-id> tool video_set_cut '{"action":"remove","fromMs":1000,"toMs":2000}'
//   node tools/video-edit.js <project> <video-id> tool video_write_edit @trabalho/novo.json
//   node tools/video-edit.js <project> <video-id> render
// "@file" reads the arguments from a file inside the video folder (avoids shell quoting). Approval is a separate,
// human-only command: tools/video-approve.js.
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, resolveInside, VideoPathError } = require("./lib/video/paths");
const { executeVideoTool, readEdit } = require("../ui/server/services/video-tools.service");
const { renderVideo } = require("../ui/server/services/video-render.service");
const { checkAfterRender } = require("../ui/server/services/video-check.service");

loadEnv();
const [slug, id, command, name, input] = process.argv.slice(2);
if (!slug || !id || !["show", "tool", "render"].includes(command) || (command === "tool" && (!name || !input))) {
  console.error("Uso: node tools/video-edit.js <projeto> <id-do-video> show | tool <video_set_cut|video_write_edit> <json|@arquivo> | render");
  process.exit(2);
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  if (command === "show") return console.log(JSON.stringify(readEdit(dir), null, 2));
  if (command === "tool") {
    let args;
    try { args = JSON.parse(input.startsWith("@") ? fs.readFileSync(resolveInside(dir, input.slice(1)), "utf8") : input); } catch (err) {
      if (err instanceof VideoPathError) throw err;
      console.error("invalid_json: os argumentos precisam ser um JSON valido (ou @arquivo dentro da pasta do video).");
      return process.exit(2);
    }
    const result = await executeVideoTool(name, args, { dir });
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return undefined;
  }
  const result = await renderVideo(dir, readEdit(dir));
  const check = await checkAfterRender(dir, result.output);
  console.log(JSON.stringify({ output: result.output, durationMs: result.durationMs, warnings: result.warnings, check }, null, 2));
  console.log(`Mostre ao usuario: ${path.join(dir, result.output)}${check.report ? `, ${path.join(dir, check.report)} e ${path.join(dir, String(check.sheet))}` : ""}`);
  if (check.status === "failed" || check.status === "error") process.exitCode = 1;
  return undefined;
})().catch((err) => {
  if (!(err instanceof VideoPathError) && typeof err.code !== "string") throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
