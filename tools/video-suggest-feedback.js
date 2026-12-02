#!/usr/bin/env node
// @ts-check
"use strict";
// EP-35.05: report of how much the person moved the suggested clips, per engine and model. Local only.
//   node tools/video-suggest-feedback.js <video folder>
const path = require("path");
const { readClips } = require("../ui/server/services/video-clips.service");
const { summarizeByModel } = require("../ui/server/services/video-suggest-feedback.service");
const { CliError, runAsScript } = require("./lib/cli");

const secs = (/** @type {number} */ ms) => `${ms >= 0 ? "+" : ""}${(ms / 1000).toFixed(1)} s`;

/** @param {string[]} argv @param {{ log: (s: string) => void }} io */
function main(argv, io) {
  if (!argv[0]) throw new CliError("Uso: node tools/video-suggest-feedback.js <pasta do video>", 2);
  const doc = readClips(path.resolve(argv[0]));
  const rows = summarizeByModel(doc.items);
  if (!rows.length) { io.log("Nenhum recorte sugerido foi aceito ainda."); return; }
  io.log("motor:modelo | aceitos | sem dado | sem ajuste | mediana inicio | mediana fim | mais longos | mais curtos");
  for (const r of rows) {
    io.log([`${r.engine}:${r.model}`, r.accepted, r.unknown, `${Math.round(r.unchangedShare * 100)}%`, secs(r.medianStartMs), secs(r.medianEndMs), r.longer, r.shorter].join(" | "));
  }
}

if (require.main === module) runAsScript(main);
module.exports = { main };
