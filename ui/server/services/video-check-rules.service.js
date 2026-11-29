// @ts-check
"use strict";
/**
 * Pure verifications of a finished video (EP-27.08, ADR-021) and the report in Portuguese. Each item is `ok`, `warn`
 * (a person should look) or `fail` (the video is wrong).
 */

const DURATION_TOLERANCE_MS = 100;
const TARGET_LUFS = -16;
const LUFS_TOLERANCE = 2;
const SAFE = { left: 90, top: 220, right: 990, bottom: 1500 }; // on 1080x1920, as in the caption render page
const SAFE_TOLERANCE = 8;

/** @typedef {{ id: string, status: "ok" | "warn" | "fail", message: string }} Item */
/** @typedef {{ image: string, x1: number, x2: number, y1: number, y2: number }} Box  inclusive pixel box of a caption image */

const seconds = (/** @type {number} */ ms) => (ms / 1000).toFixed(1);
/** @param {string} id @param {Item["status"]} status @param {string} message @returns {Item} */
const item = (id, status, message) => ({ id, status, message });

/** Values of one key printed by ffmpeg `metadata=mode=print`. @param {string} text @param {string} key */
function metadataValues(text, key) {
  return [...text.matchAll(new RegExp(`${key.replace(/\./g, "\\.")}=(-?[\\d.]+)`, "g"))].map((m) => Number(m[1]));
}

/** @param {{ durationMs: number }} probe @param {number} expectedMs */
function checkDuration(probe, expectedMs) {
  const ok = Math.abs(probe.durationMs - expectedMs) <= DURATION_TOLERANCE_MS;
  return item("duracao", ok ? "ok" : "fail", `Duracao de ${seconds(probe.durationMs)} s (esperada ${seconds(expectedMs)} s).`);
}

/** @param {{ width: number, height: number }} probe @param {{ w: number, h: number }} [expected] the asked size, 9:16 by default */
function checkRatio(probe, expected = { w: 9, h: 16 }) {
  const ok = probe.width * expected.h === probe.height * expected.w;
  const unit = (/** @type {number} */ a, /** @type {number} */ b) => (b === 0 ? a : unit(b, a % b));
  const g = unit(expected.w, expected.h);
  const label = `${expected.w / g}:${expected.h / g}`;
  return item("proporcao", ok ? "ok" : "fail", `Imagem de ${probe.width}x${probe.height}${ok ? ` (${label}).` : `: nao e ${label}.`}`);
}

/** @param {number | null} lufs integrated loudness, null for a video without sound */
function checkLoudness(lufs) {
  if (lufs === null) return item("volume", "warn", "O video nao tem som.");
  if (lufs <= -69) return item("volume", "warn", "O som esta praticamente mudo.");
  const ok = Math.abs(lufs - TARGET_LUFS) <= LUFS_TOLERANCE;
  return item("volume", ok ? "ok" : "warn", `Volume integrado de ${lufs.toFixed(1)} LUFS (alvo ${TARGET_LUFS} LUFS).`);
}

/** @param {{ startMs: number, durationMs: number }[]} freezes */
function checkFreezes(freezes) {
  if (!freezes.length) return item("quadros_congelados", "ok", "Nenhum trecho de imagem parada.");
  const list = freezes.slice(0, 5).map((f) => `${seconds(f.startMs)} s (${seconds(f.durationMs)} s)`).join(", ");
  return item("quadros_congelados", "warn", `Imagem parada em ${freezes.length} trecho(s): ${list}. Em cena estatica isso pode ser normal.`);
}

/** @param {Box[] | null} boxes null when the captions of this output were not available */
function checkCaptionBoxes(boxes, { width = 1080, height = 1920 } = {}) {
  if (boxes === null) return item("legenda", "warn", "Legendas deste arquivo nao foram conferidas.");
  if (!boxes.length) return item("legenda", "ok", "Video sem legendas.");
  const cut = boxes.filter((b) => b.x1 <= 0 || b.y1 <= 0 || b.x2 >= width - 1 || b.y2 >= height - 1);
  if (cut.length) return item("legenda", "fail", `Texto cortado na borda em ${cut.length} imagem(ns), por exemplo ${cut[0].image}.`);
  const sx = width / 1080;
  const sy = height / 1920;
  const outside = boxes.filter((b) => b.x1 < SAFE.left * sx - SAFE_TOLERANCE || b.x2 > SAFE.right * sx + SAFE_TOLERANCE
    || b.y1 < SAFE.top * sy - SAFE_TOLERANCE || b.y2 > SAFE.bottom * sy + SAFE_TOLERANCE);
  if (outside.length) return item("legenda", "fail", `Legenda fora da zona segura em ${outside.length} imagem(ns), por exemplo ${outside[0].image}.`);
  return item("legenda", "ok", `${boxes.length} imagem(ns) de legenda dentro da zona segura.`);
}

/** @param {Item[]} items @returns {"passed" | "attention" | "failed"} */
const overallStatus = (items) => (items.some((i) => i.status === "fail") ? "failed" : items.some((i) => i.status === "warn") ? "attention" : "passed");

const STATUS_TEXT = { passed: "APROVADO na conferencia automatica", attention: "REVISAR: ha pontos de atencao", failed: "REPROVADO na conferencia automatica" };
const ITEM_TEXT = { ok: "ok", warn: "atencao", fail: "falha" };

/** @param {{ output: string, sheet: string | null, status: "passed" | "attention" | "failed", items: Item[] }} report */
function toMarkdown(report) {
  const rows = report.items.map((i) => `| ${i.id} | ${ITEM_TEXT[i.status]} | ${i.message.replace(/\|/g, "/")} |`);
  return [
    `# Conferencia de ${report.output}`, "", `Resultado: **${STATUS_TEXT[report.status]}**`, "",
    "| Verificacao | Situacao | Detalhe |", "|---|---|---|", ...rows, "",
    report.sheet ? `Folha de contato: ![folha de contato](${report.sheet})` : "Folha de contato nao gerada.", "",
    "A conferencia nao substitui assistir ao video antes de aprovar.", "",
  ].join("\n");
}

module.exports = { metadataValues, checkDuration, checkRatio, checkLoudness, checkFreezes, checkCaptionBoxes, overallStatus, toMarkdown, SAFE, TARGET_LUFS };
