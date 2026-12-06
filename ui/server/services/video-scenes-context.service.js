// @ts-check
"use strict";
/**
 * Short summary of a prototype's video for the agent prompt (EP-30.05): the script state and one line per scene.
 * Returns "" for a prototype that has neither a script nor a video, so other prototypes see no change.
 */
const fs = require("fs");
const path = require("path");

const MAX_LINES = 40;
const MAX_TEXT = 60;

/** @param {string} file */
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}

/** @param {string} text */
const cut = (text) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}...` : text);

/** @param {any} block @returns {string} the type and the first text prop of a block */
function blockLabel(block) {
  const props = block && block.props ? block.props : {};
  const text = props.text || props.title || props.keyword || props.number || "";
  if (text) return `${block.type}("${cut(String(text))}")`;
  return block && Number.isInteger(block.screen) ? `${block.type}[${block.role || ""} tela ${block.screen}]` : String(block && block.type);
}

/** @param {any} l a script line @returns {string} id, intent, narration and the screen texts with the index a block uses (screen: i) */
function lineLabel(l) {
  if (l.narration === undefined) return `- ${l.id}: ${cut(l.text)}`;
  const screen = Array.isArray(l.screen) && l.screen.length ? ` | tela: ${l.screen.map((/** @type {any} */ s, i) => `${i}="${cut(s.text)}"`).join(", ")}` : "";
  return `- ${l.id}${l.intent ? ` (${l.intent})` : ""}: ${cut(l.narration)}${screen}`;
}

/** @param {string} protoDir absolute path of the prototype @returns {string} */
function buildVideoContext(protoDir) {
  const script = readJson(path.join(protoDir, "data", "video-script.json"));
  const video = readJson(path.join(protoDir, "data", "video-scenes.json"));
  if (!script && !video) return "";
  const out = ["## Vídeo (cenas)"];
  if (script) {
    const state = script.state === "approved" ? "APROVADO pela pessoa" : "AGUARDANDO aprovação da pessoa (não grave cenas)";
    out.push(`Roteiro "${script.title}": ${state}.${script.state === "approved" && script.hash ? ` script_hash: ${script.hash}.` : ""}`);
    if (!video) for (const l of script.lines.slice(0, MAX_LINES)) out.push(lineLabel(l));
  }
  if (video && Array.isArray(video.scenes)) {
    const total = video.scenes.reduce((n, /** @type {any} */ s) => n + (s.dur || 0), 0);
    out.push(`Vídeo gravado: ${video.scenes.length} cenas, ${Math.round(total / 100) / 10} s, formato ${video.format}, estilo ${video.style}.`);
    for (const s of video.scenes.slice(0, MAX_LINES)) out.push(`- ${s.id} (${s.dur === undefined ? "dur automática" : `${s.dur} ms`}, ${s.background}${s.layout ? `, ${s.layout}` : ""}): ${s.blocks.map(blockLabel).join(" + ")}`);
  }
  return out.join("\n");
}

module.exports = { buildVideoContext };
