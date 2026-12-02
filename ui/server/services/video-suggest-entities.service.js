// @ts-check
"use strict";
/**
 * Entities of a suggested clip (EP-35.02): the names, places, symbols and concepts the speech talks about.
 * The engine lists them per moment; one that the speech of the chunk never says is dropped (no invented names).
 * After all chunks, candidates that talk about the same entity and are close in time become one candidate, as long as
 * the result still fits the longest clip (a longer group waits for the series of EP-35.01). Pure functions, no engine call.
 */

const TYPES = ["pessoa", "regiao", "simbolo", "conceito"];
const MAX_ENTITIES = 6;
const MAX_NAME = 60;
const GROUP_GAP_MS = 2 * 60 * 1000;
const MAX_GROUP_MS = 3 * 60 * 1000;

/** @typedef {{ name: string, type: "pessoa" | "regiao" | "simbolo" | "conceito" }} Entity */

/** Lower case, no accents, single spaces. @param {string} text */
const normal = (text) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * The entities of the answer that the speech says. Without text to check against, none is accepted.
 * @param {unknown} raw `entidades` of a moment @param {string} speech the lines of the chunk @returns {Entity[]}
 */
function validEntities(raw, speech) {
  if (!Array.isArray(raw) || typeof speech !== "string") return [];
  const haystack = ` ${normal(speech)} `;
  /** @type {Entity[]} */ const out = [];
  for (const e of raw) {
    const name = typeof e?.nome === "string" ? e.nome.replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "";
    const key = normal(name);
    if (key.length < 3 || !haystack.includes(` ${key} `) || out.some((o) => normal(o.name) === key)) continue;
    out.push({ name, type: TYPES.includes(e.tipo) ? e.tipo : "conceito" });
    if (out.length >= MAX_ENTITIES) break;
  }
  return out;
}

/** @param {{ entities?: Entity[] }} a @param {{ entities?: Entity[] }} b */
const shareEntity = (a, b) => (a.entities ?? []).some((x) => (b.entities ?? []).some((y) => normal(x.name) === normal(y.name)));

/**
 * @template {{ startMs: number, endMs: number, score: number, entities?: Entity[], premiseMs?: number }} T
 * @param {T} a @param {T} b @returns {T} one candidate for both: the best score leads the text, the span and entities join
 */
function join(a, b) {
  const [lead, other] = b.score > a.score ? [b, a] : [a, b];
  const startMs = Math.min(a.startMs, b.startMs);
  const { premiseMs, ...rest } = lead;
  const entities = [...(lead.entities ?? [])];
  for (const e of other.entities ?? []) if (!entities.some((x) => normal(x.name) === normal(e.name)) && entities.length < MAX_ENTITIES) entities.push(e);
  return { ...rest, startMs, endMs: Math.max(a.endMs, b.endMs), entities, ...(premiseMs !== undefined && startMs === lead.startMs ? { premiseMs } : {}) };
}

/**
 * Candidates that share an entity and are at most `gapMs` apart become one, if the group stays within `maxMs`.
 * @template {{ startMs: number, endMs: number, score: number, entities?: Entity[], premiseMs?: number }} T
 * @param {T[]} candidates @param {{ gapMs?: number, maxMs?: number }} [options] @returns {T[]}
 */
function groupByEntity(candidates, { gapMs = GROUP_GAP_MS, maxMs = MAX_GROUP_MS } = {}) {
  /** @type {T[]} */ const groups = [];
  for (const c of [...candidates].sort((a, b) => a.startMs - b.startMs)) {
    const at = groups.findIndex((g) => shareEntity(g, c) && c.startMs - g.endMs <= gapMs && Math.max(g.endMs, c.endMs) - Math.min(g.startMs, c.startMs) <= maxMs);
    if (at < 0) groups.push(c); else groups[at] = join(groups[at], c);
  }
  return groups;
}

module.exports = { validEntities, groupByEntity, normal, TYPES, MAX_ENTITIES };
