#!/usr/bin/env node
// @ts-check
"use strict";
// Human approval of a finished video (EP-27.09). It needs an interactive terminal and a typed confirmation, so an
// agent running commands without a terminal cannot approve its own work.
//   node tools/video-approve.js <project> <video-id> [saida/final.mp4]
const path = require("path");
const os = require("os");
const readline = require("readline/promises");
const { loadEnv } = require("./lib/env");
const { projectsRoot, videoDir, VideoPathError } = require("./lib/video/paths");
const { approve, readyForApproval } = require("../ui/server/services/video-approval.service");

const WORD = "APROVAR";
loadEnv();
const [slug, id, output = "saida/final.mp4"] = process.argv.slice(2);
if (!slug || !id) {
  console.error("Uso: node tools/video-approve.js <projeto> <id-do-video> [saida/final.mp4]");
  process.exit(2);
}
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("interactive_required: a aprovacao e feita por uma pessoa, em um terminal interativo.");
  process.exit(1);
}

(async () => {
  const dir = videoDir(projectsRoot(path.join(__dirname, "..")), slug, id);
  const ready = readyForApproval(dir, output);
  console.log(`Video: ${ready.file}`);
  console.log(`Folha de contato: ${path.join(dir, ready.sheet)}`);
  console.log(`Relatorio (${ready.status}): ${path.join(dir, ready.report)}`);
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(`Assista ao video. Para aprovar, digite ${WORD}: `);
  prompt.close();
  if (answer.trim() !== WORD) {
    console.log("Nao aprovado.");
    process.exitCode = 1;
    return;
  }
  const doc = approve(dir, output, { by: os.userInfo().username });
  console.log(`Aprovado por ${doc.approvedBy}.`);
})().catch((err) => {
  if (!(err instanceof VideoPathError) && typeof err.code !== "string") throw err;
  console.error(`${err.code}: ${err.message}`);
  process.exit(err instanceof VideoPathError ? 2 : 1);
});
