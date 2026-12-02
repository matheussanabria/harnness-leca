// @ts-check
"use strict";
/**
 * Clip list of a video (EP-28.04): `trabalho/recortes.json`, contract `video-clips@1`. The list is the person's
 * decision; warnings (over or under the destination range, overlap) are computed by the panel and never stored.
 * Saves are optimistic: `rev` grows on every save and a save made over an old `rev` is refused (`stale_clips`).
 */
const fs = require("fs");
const path = require("path");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { TARGETS } = require("./video-targets");

const SCHEMA = "video-clips@1";
const MAX_ITEMS = 200;
const MAX_TITLE = 120;
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const SOURCE_RE = /^bruto\/[^/\\]{1,200}$/;
const ORIGINS = ["manual", "suggested"];
const STATES = ["pending", "accepted"];
const DOC_KEYS = ["schema", "source", "rev", "items"];
const ITEM_KEYS = ["id", "origin", "state", "startMs", "endMs", "target", "title", "suggestion"];
const SUGGESTION_KEYS = ["title", "hook", "reason", "score", "engine", "model", "proposedStartMs", "proposedEndMs", "titleCheck", "pulledBackMs", "entities"];

class ClipsError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {string} message */
const invalid = (message) => new ClipsError(400, "invalid_clip", message);

/** @typedef {{ title?: string, hook: string, reason: string, score: number, engine: string, model: string, proposedStartMs?: number, proposedEndMs?: number, titleCheck?: "ok" | "revisar", pulledBackMs?: number, entities?: { name: string, type: string }[] }} Suggestion why the engine suggested the clip (EP-28.03); the proposed span is what the engine proposed, kept to measure the person's adjustment (EP-35.05) */
/** @typedef {{ id: string, origin: "manual" | "suggested", state: "pending" | "accepted", startMs: number, endMs: number, target: string, title: string, suggestion?: Suggestion }} Clip */
/** @typedef {{ schema: "video-clips@1", source: string | null, rev: number, items: Clip[] }} ClipsDoc */

/** @returns {ClipsDoc} */
const emptyDoc = () => ({ schema: SCHEMA, source: null, rev: 0, items: [] });

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** @param {Record<string, any>} obj @param {string[]} allowed @param {string} what */
function noUnknownKeys(obj, allowed, what) {
  const extra = Object.keys(obj).find((k) => !allowed.includes(k));
  if (extra !== undefined) throw invalid(`${what}: campo desconhecido '${extra.slice(0, 40)}'.`);
}

const ENTITY_TYPES = ["pessoa", "regiao", "simbolo", "conceito"];

/** Entities of a suggestion (EP-35.02): up to 6, each a name and a type. @param {unknown} value @param {string} label */
function checkEntities(value, label) {
  if (!Array.isArray(value) || value.length > 6) throw invalid(`${label}: sugestao.entities precisa ser uma lista de ate 6 itens.`);
  return value.map((e) => {
    if (!isObject(e)) throw invalid(`${label}: cada entidade precisa ser um objeto.`);
    noUnknownKeys(e, ["name", "type"], `${label}, entidade`);
    if (typeof e.name !== "string" || !e.name.trim() || e.name.length > 60) throw invalid(`${label}: entities.name precisa ser texto de 1 a 60 caracteres.`);
    if (!ENTITY_TYPES.includes(e.type)) throw invalid(`${label}: entities.type precisa ser pessoa, regiao, simbolo ou conceito.`);
    return { name: e.name, type: e.type };
  });
}

/** Optional `suggestion` of a clip (EP-28.03). @param {unknown} value @param {string} label @returns {Suggestion} */
function checkSuggestion(value, label) {
  if (!isObject(value)) throw invalid(`${label}: a sugestao precisa ser um objeto.`);
  noUnknownKeys(value, SUGGESTION_KEYS, `${label}, sugestao`);
  const text = (/** @type {string} */ key, /** @type {number} */ max) => {
    if (typeof value[key] !== "string" || value[key].length > max) throw invalid(`${label}: sugestao.${key} precisa ser texto de ate ${max} caracteres.`);
    return value[key];
  };
  if (typeof value.score !== "number" || !Number.isFinite(value.score) || value.score < 0 || value.score > 10) throw invalid(`${label}: sugestao.score precisa ser um numero de 0 a 10.`);
  /** @type {Suggestion} */
  const out = { hook: text("hook", 300), reason: text("reason", 600), score: value.score, engine: text("engine", 40), model: text("model", 80) };
  if (value.title !== undefined) out.title = text("title", MAX_TITLE);
  if (value.entities !== undefined) out.entities = checkEntities(value.entities, label);
  if (value.pulledBackMs !== undefined) {
    if (!Number.isInteger(value.pulledBackMs) || value.pulledBackMs <= 0) throw invalid(`${label}: sugestao.pulledBackMs precisa ser milissegundos inteiros maiores que zero.`);
    out.pulledBackMs = value.pulledBackMs;
  }
  if (value.titleCheck !== undefined) {
    if (value.titleCheck !== "ok" && value.titleCheck !== "revisar") throw invalid(`${label}: sugestao.titleCheck precisa ser ok ou revisar.`);
    out.titleCheck = value.titleCheck;
  }
  if (value.proposedStartMs !== undefined || value.proposedEndMs !== undefined) {
    const ok = [value.proposedStartMs, value.proposedEndMs].every((n) => Number.isInteger(n) && n >= 0) && value.proposedStartMs < value.proposedEndMs;
    if (!ok) throw invalid(`${label}: sugestao.proposedStartMs e proposedEndMs precisam ser milissegundos inteiros, o inicio menor que o fim.`);
    out.proposedStartMs = value.proposedStartMs; out.proposedEndMs = value.proposedEndMs;
  }
  return out;
}

/** @param {unknown} item @param {number} position @param {number} durationMs @returns {Clip} */
function checkItem(item, position, durationMs) {
  const label = `Recorte ${position + 1}`;
  if (!isObject(item)) throw invalid(`${label}: precisa ser um objeto.`);
  noUnknownKeys(item, ITEM_KEYS, label);
  if (typeof item.id !== "string" || !ID_RE.test(item.id)) throw invalid(`${label}: id invalido (1 a 40 letras, numeros, "-" ou "_").`);
  if (!ORIGINS.includes(item.origin)) throw invalid(`${label}: origem precisa ser manual ou suggested.`);
  if (!STATES.includes(item.state)) throw invalid(`${label}: estado precisa ser pending ou accepted.`);
  if (!Number.isInteger(item.startMs) || !Number.isInteger(item.endMs) || item.startMs < 0) throw invalid(`${label}: inicio e fim precisam ser milissegundos inteiros, sem negativo.`);
  if (item.startMs >= item.endMs) throw invalid(`${label}: o inicio precisa ser menor que o fim.`);
  if (item.endMs > durationMs) throw invalid(`${label}: o fim passa do fim da fonte (${durationMs} ms).`);
  if (typeof item.target !== "string" || !TARGETS.some((t) => t.id === item.target)) throw invalid(`${label}: destino desconhecido.`);
  if (typeof item.title !== "string" || item.title.length > MAX_TITLE) throw invalid(`${label}: o titulo precisa ser texto de ate ${MAX_TITLE} caracteres.`);
  const clean = { id: item.id, origin: item.origin, state: item.state, startMs: item.startMs, endMs: item.endMs, target: item.target, title: item.title };
  return item.suggestion === undefined ? clean : { ...clean, suggestion: checkSuggestion(item.suggestion, label) };
}

/**
 * Validates a clip list. Throws `ClipsError` (400 `invalid_clip`); returns a clean copy.
 * @param {unknown} doc @param {{ durationMs: number }} limits
 * @returns {ClipsDoc}
 */
function validateClips(doc, { durationMs }) {
  if (!isObject(doc)) throw invalid("A lista precisa ser um objeto JSON.");
  noUnknownKeys(doc, DOC_KEYS, "Lista");
  if (doc.schema !== SCHEMA) throw invalid(`schema precisa ser ${SCHEMA}.`);
  if (doc.source !== null && (typeof doc.source !== "string" || !SOURCE_RE.test(doc.source))) throw invalid("source precisa ser null ou um video da pasta bruto.");
  if (!Number.isInteger(doc.rev) || doc.rev < 0) throw invalid("rev precisa ser um inteiro maior ou igual a zero.");
  if (!Array.isArray(doc.items)) throw invalid("items precisa ser uma lista.");
  if (doc.items.length > MAX_ITEMS) throw invalid(`A lista aceita no maximo ${MAX_ITEMS} recortes.`);
  const items = doc.items.map((/** @type {unknown} */ item, /** @type {number} */ i) => checkItem(item, i, durationMs));
  const dup = items.find((c, i) => items.findIndex((o) => o.id === c.id) !== i);
  if (dup) throw invalid(`Id repetido na lista: ${dup.id}.`);
  return { schema: SCHEMA, source: doc.source, rev: doc.rev, items };
}

/** @param {string} dir absolute folder of the video @returns {ClipsDoc} empty list when nothing was saved */
function readClips(dir) {
  const file = resolveInside(dir, "trabalho/recortes.json");
  let raw;
  try { raw = fs.readFileSync(file, "utf8"); } catch { return emptyDoc(); }
  let doc;
  try { doc = JSON.parse(raw); } catch { throw new ClipsError(500, "clips_corrupt", "O arquivo de recortes esta corrompido."); }
  if (!isObject(doc) || doc.schema !== SCHEMA || !Array.isArray(doc.items) || !Number.isInteger(doc.rev)) throw new ClipsError(500, "clips_corrupt", "O arquivo de recortes esta corrompido.");
  return /** @type {ClipsDoc} */ (doc);
}

/**
 * The proposed span is written once, when the suggestion is created (EP-35.05): a save never changes or drops it.
 * @param {Clip[]} items @param {Clip[]} stored @returns {Clip[]}
 */
function keepProposals(items, stored) {
  return items.map((item) => {
    const old = stored.find((c) => c.id === item.id)?.suggestion;
    if (!old || old.proposedStartMs === undefined || !item.suggestion) return item;
    const { pulledBackMs: _drop, ...rest } = item.suggestion;
    return { ...item, suggestion: { ...rest, proposedStartMs: old.proposedStartMs, proposedEndMs: old.proposedEndMs, ...(old.pulledBackMs ? { pulledBackMs: old.pulledBackMs } : {}) } };
  });
}

/**
 * Saves the list when `doc.rev` is the rev on disk; the stored rev becomes rev + 1. Nothing is written on a refusal.
 * @param {string} dir @param {unknown} doc @param {{ durationMs: number }} limits @returns {ClipsDoc}
 */
function saveClips(dir, doc, { durationMs }) {
  const clean = validateClips(doc, { durationMs });
  const current = readClips(dir);
  if (clean.rev !== current.rev) throw new ClipsError(409, "stale_clips", "A lista mudou desde que voce a abriu. Recarregue para ver a versao atual.");
  const next = { ...clean, items: keepProposals(clean.items, current.items), rev: current.rev + 1 };
  const file = resolveInside(dir, "trabalho/recortes.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return next;
}

module.exports = { readClips, saveClips, validateClips, ClipsError, MAX_ITEMS, MAX_TITLE };
