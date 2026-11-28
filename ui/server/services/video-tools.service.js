// @ts-check
"use strict";
/**
 * Agent tools of a recorded video (EP-27.09, ADR-021), in the spirit of the motion tools: the agent edits data
 * (video-edit@1), never ffmpeg arguments or code. Nothing reaches the disk without passing the validator, and the
 * errors go back as the tool result. Captions follow the cuts without transcribing again.
 */
const fs = require("fs");
const path = require("path");
const { probeVideo } = require("./video-probe.service");
const { validateVideoEdit } = require("./video-schema.service");
const { snapSegments, outputFrames, framesToMs, remapWords } = require("./video-timeline.service");
const { buildCaptions } = require("./video-captions-layout.service");
const { removeRange, restoreRange, outputToSource } = require("./video-tools-ranges.service");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { maxOutputMs, ABSOLUTE_SECONDS } = require("../../../tools/lib/video/limits");

const EDIT_FILE = "trabalho/video-edit.json";
const MAX_REPORTED_ERRORS = 8;

const range = { type: "integer", description: "Tempo em milissegundos" };
const VIDEO_TOOL_DEFINITIONS = [
  {
    name: "video_write_edit",
    description: "Grava o video-edit@1 inteiro do video (substitui o atual). Propriedades fora do contrato sao recusadas.",
    parameters: { type: "object", properties: { doc: { type: "object", description: "Documento video-edit@1 completo" } }, required: ["doc"] },
  },
  {
    name: "video_set_cut",
    description: "Tira ou devolve um trecho do video sem transcrever de novo; as legendas acompanham.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["remove", "restore"] }, fromMs: range, toMs: range,
        timeline: { type: "string", enum: ["source", "output"], description: "source (gravacao, padrao) ou output (video ja cortado; so com remove)" },
      },
      required: ["action", "fromMs", "toMs"],
    },
  },
];

class ToolError extends Error {
  /** @param {string} code @param {string} message @param {unknown[]} [errors] */
  constructor(code, message, errors) {
    super(message);
    this.code = code;
    this.errors = errors;
  }
}

/** @param {string} file @param {string} what */
function readJson(file, what) {
  if (!fs.existsSync(file)) throw new ToolError("missing_file", `${what} nao encontrado. Renderize o video uma primeira vez.`);
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { throw new ToolError("invalid_json", `${what} nao e um JSON valido.`); }
}

/** @param {string} file @param {unknown} doc */
function writeJson(file, doc) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

/** @param {string} dir */
const readEdit = (dir) => readJson(resolveInside(dir, EDIT_FILE), "video-edit.json");

/**
 * Validates the shape, then the times against the real source.
 * @param {string} dir @param {any} doc @param {{ ffprobe?: string }} options @param {number} [maxDurationMs]
 */
async function checkedEdit(dir, doc, options, maxDurationMs = maxOutputMs()) {
  const refuse = (/** @type {{ path: string, code: string, message: string }[]} */ errors) =>
    new ToolError("invalid_edit", `video-edit@1 invalido: ${errors[0].code} em ${errors[0].path}`, errors.slice(0, MAX_REPORTED_ERRORS));
  const shape = validateVideoEdit(doc, { maxDurationMs });
  if (!shape.ok) throw refuse(shape.errors);
  const { probe } = await probeVideo(dir, doc.source, options);
  const check = validateVideoEdit(doc, { sourceDurationMs: probe.durationMs, maxDurationMs });
  if (!check.ok) throw refuse(check.errors);
  return probe;
}

/** @param {any} edit @param {number} sourceMs */
function outputMs(edit, sourceMs) {
  return framesToMs(outputFrames(snapSegments(edit.cuts?.keep, edit.fps, sourceMs)), edit.fps);
}

/** Captions rebuilt for new segments, keeping the style already chosen. Returns null when there is nothing to rebuild. */
function rebuiltCaptions(/** @type {string} */ dir, /** @type {any} */ edit, /** @type {number} */ sourceMs) {
  if (edit.captions?.mode !== "word") return null;
  const current = readJson(resolveInside(dir, edit.captions.file), "Arquivo de legendas");
  const transcript = readJson(resolveInside(dir, "trabalho/transcricao.json"), "Transcricao");
  if (transcript.source !== edit.source) throw new ToolError("transcription_mismatch", "A transcricao e de outro video.");
  const words = remapWords(transcript.words, snapSegments(edit.cuts?.keep, edit.fps, sourceMs), edit.fps);
  if (!words.length) throw new ToolError("no_speech_left", "Nenhuma palavra ficaria no video. Ajuste o trecho.");
  return buildCaptions(words, { language: current.language, position: current.layout?.position, style: current.style });
}

/** @param {string} dir @param {{ doc?: any }} args @param {{ ffprobe?: string }} [options] */
async function writeEdit(dir, { doc }, options = {}) {
  const probe = await checkedEdit(dir, doc, options);
  if (doc.cuts?.mode === "auto-silence") throw new ToolError("cuts_not_available", "Envie os trechos em modo manual (veja trabalho/cortes.json).");
  if (doc.captions?.mode === "word" && !fs.existsSync(resolveInside(dir, doc.captions.file))) throw new ToolError("captions_missing", "O arquivo de legendas indicado nao existe.");
  // Captions live on the output timeline: when the source, the cuts or the frame rate change, they are rebuilt.
  const file = resolveInside(dir, EDIT_FILE);
  const before = fs.existsSync(file) ? readEdit(dir) : null;
  const timeline = (/** @type {any} */ e) => JSON.stringify([e?.source, e?.fps, e?.cuts?.keep ?? null]);
  const captions = timeline(before) === timeline(doc) ? null : rebuiltCaptions(dir, doc, Math.floor(probe.durationMs));
  if (captions) writeJson(resolveInside(dir, doc.captions.file), captions);
  writeJson(file, doc);
  return { ok: true, outputMs: outputMs(doc, probe.durationMs), needsRender: true };
}

/**
 * @param {string} dir @param {{ action?: string, fromMs?: number, toMs?: number, timeline?: string }} args
 * @param {{ ffprobe?: string }} [options]
 */
async function setCut(dir, { action, fromMs, toMs, timeline = "source" }, options = {}) {
  if (action !== "remove" && action !== "restore") throw new ToolError("invalid_action", 'action precisa ser "remove" ou "restore".');
  if (!Number.isInteger(fromMs) || !Number.isInteger(toMs) || Number(fromMs) < 0 || Number(toMs) <= Number(fromMs)) throw new ToolError("invalid_range", "Informe fromMs e toMs inteiros, com toMs maior que fromMs.");
  if (timeline !== "source" && timeline !== "output") throw new ToolError("invalid_timeline", 'timeline precisa ser "source" ou "output".');
  if (timeline === "output" && action === "restore") throw new ToolError("invalid_timeline", "Um trecho removido nao existe no video final: devolva usando os tempos da gravacao.");
  const edit = readEdit(dir);
  const probe = await checkedEdit(dir, edit, options, ABSOLUTE_SECONDS * 1000);
  const sourceMs = Math.floor(probe.durationMs);
  const keep = edit.cuts?.keep || [{ from: 0, to: sourceMs }];
  const asked = { from: Number(fromMs), to: Math.min(Number(toMs), timeline === "source" ? sourceMs : Number(toMs)) };
  if (asked.to <= asked.from) throw new ToolError("invalid_range", "O trecho fica depois do fim da gravacao.");
  // The finished video follows the segments snapped to its frames, not the raw milliseconds.
  const shown = snapSegments(keep, edit.fps, sourceMs).map((s) => ({ from: Math.round((s.from * 1000) / edit.fps), to: Math.round((s.to * 1000) / edit.fps) }));
  const targets = timeline === "output" ? outputToSource(shown, asked) : [asked];
  const next = targets.reduce((list, target) => (action === "remove" ? removeRange(list, target) : restoreRange(list, target)), keep)
    .filter((/** @type {any} */ k) => snapSegments([k], edit.fps, sourceMs).length); // drops slivers shorter than a frame
  if (!next.length) throw new ToolError("empty_output", "O ajuste removeria o video inteiro.");
  if (JSON.stringify(next) === JSON.stringify(keep)) return { ok: true, changed: false, outputMs: outputMs(edit, sourceMs), needsRender: false };
  const updated = { ...edit, cuts: { mode: "manual", keep: next } };
  await checkedEdit(dir, updated, options);
  const captions = rebuiltCaptions(dir, updated, sourceMs); // before writing: a refusal leaves both files as they were
  if (captions) writeJson(resolveInside(dir, updated.captions.file), captions);
  writeJson(resolveInside(dir, EDIT_FILE), updated);
  return { ok: true, changed: true, outputMs: outputMs(updated, sourceMs), needsRender: true };
}

/**
 * Runs one tool and always answers with data the model can act on.
 * @param {string} name @param {any} args @param {{ dir: string, ffprobe?: string }} ctx
 */
async function executeVideoTool(name, args, { dir, ffprobe }) {
  const tools = /** @type {Record<string, typeof writeEdit | typeof setCut>} */ ({ video_write_edit: writeEdit, video_set_cut: setCut });
  if (!Object.hasOwn(tools, name)) return { ok: false, code: "unknown_tool", error: `Ferramenta desconhecida: ${String(name).slice(0, 60)}` };
  const allowed = Object.keys(VIDEO_TOOL_DEFINITIONS.find((d) => d.name === name)?.parameters.properties || {});
  const extra = Object.keys(args && typeof args === "object" ? args : {}).filter((k) => !allowed.includes(k));
  if (!args || typeof args !== "object" || extra.length) return { ok: false, code: "invalid_args", error: `Argumentos fora da lista: ${extra.join(", ").slice(0, 120) || "objeto ausente"}` };
  try {
    return await tools[name](dir, args, { ffprobe });
  } catch (err) {
    const e = /** @type {any} */ (err);
    if (typeof e?.code !== "string") throw err;
    return { ok: false, code: e.code, error: String(e.message).split(dir).join(""), errors: e.errors };
  }
}

module.exports = { VIDEO_TOOL_DEFINITIONS, executeVideoTool, writeEdit, setCut, readEdit, ToolError };
