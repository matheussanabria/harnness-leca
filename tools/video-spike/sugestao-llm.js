// @ts-check
"use strict";
/**
 * EP-28.10 spike, modes B and C: the SAME chunking, prompt, parsing and merge for the local and the external model.
 * Chunks of ~10 min, lines "[seconds] sentence", the model returns candidate moments with a score in JSON.
 */
const { N, pickTop, fmt } = require("./sugestao-common");

const CHUNK_MS = 10 * 60 * 1000;
const MIN_WORDS = 30; // chunks with less speech than this are skipped

/** @param {import("./sugestao-common").Sentence[]} sentences @param {number} durationMs */
function buildChunks(sentences, durationMs) {
  const chunks = [];
  for (let start = 0; start < durationMs; start += CHUNK_MS) {
    const end = Math.min(durationMs, start + CHUNK_MS);
    const own = sentences.filter((s) => s.startMs >= start && s.startMs < end);
    const words = own.reduce((n, s) => n + s.text.split(/\s+/).length, 0);
    if (words < MIN_WORDS) continue;
    const lines = own.map((s) => `[${Math.floor(s.startMs / 1000)}] ${s.text}`).join("\n");
    chunks.push({ startMs: start, endMs: end, words, lines });
  }
  return chunks;
}

/** @param {{ startMs: number, endMs: number, lines: string }} chunk */
function buildPrompt(chunk) {
  return [
    "Você ajuda a escolher cortes curtos de uma live de gameplay (GTA) em português do Brasil.",
    "Abaixo há a transcrição de um trecho da live. Cada linha é \"[segundo] frase\", com o segundo contado desde o início da live.",
    `Este trecho vai do segundo ${Math.floor(chunk.startMs / 1000)} ao ${Math.floor(chunk.endMs / 1000)}.`,
    "Escolha até 3 momentos que dariam bons cortes para redes sociais: reações fortes, humor, tensão, conquistas ou algo que se entenda sozinho.",
    "Cada momento deve durar de 30 a 90 segundos. Dê uma nota de 0 a 10 (10 = corte excelente) e um motivo de uma frase em português.",
    "Responda SOMENTE com JSON neste formato, sem texto extra:",
    "{\"momentos\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"nota\":<0-10>,\"motivo\":\"<uma frase>\"}]}",
    "Se nada servir, responda {\"momentos\":[]}.",
    "",
    "Transcrição:",
    chunk.lines,
  ].join("\n");
}

/**
 * Tolerant JSON extraction: from the first "{" to the last "}" of the answer.
 * @param {string} text @param {{ startMs: number, endMs: number }} chunk
 * @returns {import("./sugestao-common").Clip[]}
 */
function parseMoments(text, chunk) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return [];
  let data;
  try { data = JSON.parse(text.slice(a, b + 1)); } catch { return []; }
  const list = Array.isArray(data.momentos) ? data.momentos : [];
  const out = [];
  for (const m of list) {
    const s = Number(m.inicio) * 1000, e = Number(m.fim) * 1000, score = Number(m.nota);
    if (![s, e, score].every(Number.isFinite)) continue;
    if (s < chunk.startMs - 5000 || s > chunk.endMs || e <= s) continue;
    out.push({ startMs: s, endMs: e, score, reason: String(m.motivo || "").replace(/\s+/g, " ").trim() || "Sem motivo informado." });
  }
  return out;
}

/**
 * Runs every chunk through `ask` (sequentially), merges all candidates and picks the top N.
 * @param {import("./sugestao-common").Sentence[]} sentences @param {number} durationMs
 * @param {(prompt: string, index: number) => Promise<{ text: string, usage?: any }>} ask
 * @param {(msg: string) => void} log
 */
async function suggestByModel(sentences, durationMs, ask, log) {
  const chunks = buildChunks(sentences, durationMs);
  const all = [], raw = [];
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const t0 = Date.now();
    let r;
    try { r = await ask(buildPrompt(c), i); } catch (err) { r = { text: "", usage: { error: String(err && err.message || err) } }; }
    const found = parseMoments(r.text, c);
    all.push(...found);
    raw.push({ chunk: i, from: fmt(c.startMs), words: c.words, ms: Date.now() - t0, parsed: found.length, usage: r.usage || null, response: r.text });
    log(`chunk ${i + 1}/${chunks.length} (${fmt(c.startMs)}): ${found.length} moments in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  // Model scores are only roughly comparable across chunks; ties keep the earlier clip (stable sort).
  const clips = pickTop(all, durationMs, N);
  return { clips, raw, candidates: all.length, chunks: chunks.length };
}

module.exports = { buildChunks, buildPrompt, parseMoments, suggestByModel };
