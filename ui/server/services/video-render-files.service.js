// @ts-check
"use strict";
/** Small files shared by the render, the request and the check (EP-27.07). */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { resolveInside } = require("../../../tools/lib/video/paths");

const OPTIONS_FILE = "trabalho/render-options.json";

/** Identity of a caption layer: its state table and the bytes of every image. Null when there is none. @param {string} folder */
function layerHash(folder) {
  let names;
  try { names = fs.readdirSync(folder).filter((n) => /^(\d{5}\.png|estados\.json)$/.test(n)).sort(); } catch { return null; }
  if (!names.includes("estados.json")) return null;
  const hash = crypto.createHash("sha256");
  for (const name of names) hash.update(name).update(fs.readFileSync(path.join(folder, name)));
  return hash.digest("hex");
}

/** Render choices that video-edit@1 does not carry, kept so a later re-render repeats them. @param {string} dir */
function readRenderOptions(dir) {
  try { return { loudnorm: JSON.parse(fs.readFileSync(resolveInside(dir, OPTIONS_FILE), "utf8")).loudnorm !== false }; } catch { return { loudnorm: true }; }
}

/** @param {string} dir @param {{ loudnorm: boolean }} options */
function writeRenderOptions(dir, options) {
  fs.writeFileSync(resolveInside(dir, OPTIONS_FILE), `${JSON.stringify(options)}\n`);
}

module.exports = { layerHash, readRenderOptions, writeRenderOptions };
