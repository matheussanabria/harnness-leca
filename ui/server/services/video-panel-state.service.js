// @ts-check
"use strict";
/**
 * Read model of the video panel (EP-27.11): the videos of a project and the state of one of them, from the files the
 * pipeline already writes. Answers carry relative paths only. Also the word correction of the transcription.
 */
const fs = require("fs");
const path = require("path");
const { resolveInside, assertName } = require("../../../tools/lib/video/paths");
const { cleanText } = require("./video-transcribe-words.service");
const { isApproved } = require("./video-approval.service");
const { hashFile } = require("./video-check.service");
const { peekProgress } = require("./video-transcribe-resume.service");

const OUTPUT_RE = /^final(-\d{1,5})?\.mp4$/;
const SOURCE_RE = /\.(mp4|mov|mkv|webm)$/i;

class PanelError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {string} file */
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}

/** @param {string} dir @param {RegExp} re */
const list = (dir, re) => { try { return fs.readdirSync(dir).filter((n) => re.test(n)).sort(); } catch { return []; } };

/** Ids of the videos of a project. @param {string} projectsDir @param {string} slug */
function listVideos(projectsDir, slug) {
  assertName(slug, "O projeto");
  const root = path.join(projectsDir, slug, "video");
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { /* none yet */ }
  return names.filter((n) => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(n)).sort();
}

/** The next free step of the pipeline. @param {Record<string, boolean>} has */
function nextStep(has) {
  if (!has.source) return "upload";
  if (!has.transcription) return "transcribe";
  if (!has.output) return "edit";
  return has.approved ? "done" : "review";
}

/**
 * @param {string} dir absolute folder of one video
 * @param {{ lastJob?: any }} [extra] `lastJob`: the public view of the latest job of this video, read by the caller
 */
function videoState(dir, extra = {}) {
  const sources = list(path.join(dir, "bruto"), SOURCE_RE).map((n) => `bruto/${n}`); // paths as video-edit@1 writes them
  const transcript = readJson(path.join(dir, "trabalho", "transcricao.json"));
  const outputs = list(path.join(dir, "saida"), OUTPUT_RE);
  const last = outputs.sort((a, b) => fs.statSync(path.join(dir, "saida", a)).mtimeMs - fs.statSync(path.join(dir, "saida", b)).mtimeMs).at(-1);
  const output = last ? `saida/${last}` : null;
  const check = output ? readJson(path.join(dir, "saida", last.replace("final", "conferencia").replace(".mp4", ".json"))) : null;
  const cuts = readJson(path.join(dir, "trabalho", "cortes.json"));
  const approved = output ? isApproved(dir, output) : false;
  const o = readJson(path.join(dir, "trabalho", "origem.json"));
  // The original path stays on the server: the panel only gets what it shows.
  const origin = o && { name: o.name, method: o.method, sizeBytes: o.sizeBytes, sha256: o.sha256 ?? null, hashedAt: o.hashedAt ?? null };
  const probe = readJson(path.join(dir, "trabalho", "sonda.json")); // written by the probe step; never probed here
  const sourceDurationMs = Number.isFinite(probe?.durationMs) ? probe.durationMs : null;
  const has = { source: sources.length > 0, transcription: Boolean(transcript), output: Boolean(output), approved };
  return {
    step: nextStep(has), sources, transcribed: has.transcription, wordCount: transcript?.words?.length ?? 0, sourceDurationMs,
    cuts: cuts && { keep: cuts.keep, removedMs: cuts.removedMs, outputMs: cuts.outputMs, sourceDurationMs: cuts.sourceDurationMs },
    output, approved, lastJob: extra.lastJob ?? null, origin: origin || null,
    transcriptResume: peekProgress(path.join(dir, "trabalho", "transcricao.partial.jsonl")),
    // A check only counts for the file it measured.
    check: check && output && check.sha256 === hashFile(path.join(dir, output)) ? { status: check.status, items: check.items, sha256: check.sha256 } : null,
  };
}

/** Words of the transcription with their position, for the correction view. @param {string} dir */
function readWords(dir) {
  const doc = readJson(resolveInside(dir, "trabalho/transcricao.json"));
  if (!doc || !Array.isArray(doc.words)) throw new PanelError(404, "no_transcription", "Este video ainda nao foi transcrito.");
  return { language: doc.language, words: doc.words };
}

/**
 * Fixes the text of words by position. Times never change; the cuts and captions that depend on the text are made
 * again by the next render. A correction is refused when it is not text of the same position.
 * @param {string} dir @param {{ index: number, text: string }[]} changes
 */
function correctWords(dir, changes) {
  const file = resolveInside(dir, "trabalho/transcricao.json");
  const doc = readJson(file);
  if (!doc || !Array.isArray(doc.words)) throw new PanelError(404, "no_transcription", "Este video ainda nao foi transcrito.");
  if (!Array.isArray(changes) || !changes.length || changes.length > 500) throw new PanelError(400, "invalid_changes", "Envie de 1 a 500 correcoes.");
  for (const c of changes) {
    if (!c || !Number.isInteger(c.index) || c.index < 0 || c.index >= doc.words.length || typeof c.text !== "string") throw new PanelError(400, "invalid_changes", "Correcao com posicao ou texto invalido.");
    const text = cleanText(c.text);
    if (!text) throw new PanelError(400, "empty_word", "Uma palavra nao pode ficar vazia.");
    doc.words[c.index].text = text;
  }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return { changed: changes.length };
}

module.exports = { listVideos, videoState, readWords, correctWords, PanelError, nextStep };
