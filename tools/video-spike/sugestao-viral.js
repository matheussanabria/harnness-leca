// @ts-check
"use strict";
/**
 * EP-28.10 round 2, mode R2-C: virality prompt (pt-BR) with explicit criteria and a calibrated rubric.
 * Each 10-minute chunk carries the transcript lines "[segundo] frase" AND the audio reaction markers
 * "[REACAO forte, segundo N (hh:mm:ss), ...]" (plus lines transcribed without the voice filter, when available).
 */
const { pickTop2, fmt } = require("./sugestao-r2-common");

const CHUNK_MS = 10 * 60 * 1000;
const hms = (s) => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/**
 * @param {import("./sugestao-common").Sentence[]} sentences @param {any[]} events reaction events
 * @param {any[]} nvad windows transcribed without VAD @param {number} durationMs
 */
function buildChunksV2(sentences, events, nvad, durationMs) {
  const chunks = [];
  for (let start = 0; start < durationMs; start += CHUNK_MS) {
    const end = Math.min(durationMs, start + CHUNK_MS);
    const rows = [];
    for (const s of sentences) if (s.startMs >= start && s.startMs < end) rows.push({ t: Math.floor(s.startMs / 1000), line: `[${Math.floor(s.startMs / 1000)}] ${s.text}` });
    let marks = 0;
    for (const e of events) {
      if (e.strength !== "forte" || e.peakS * 1000 < start || e.peakS * 1000 >= end) continue;
      const cue = e.shoutLike ? ", timbre de grito ou risada provável" : "";
      rows.push({ t: e.peakS, line: `[REACAO forte, segundo ${e.peakS} (${hms(e.peakS)}), pico +${Math.round(e.jumpDb)} dB acima do normal, dura ${e.durS} s${cue}]` });
      marks++;
    }
    for (const w of nvad) {
      if (w.startS * 1000 >= end || w.endS * 1000 <= start || !w.text.trim()) continue;
      rows.push({ t: w.startS, line: `[${w.startS}] (áudio sem filtro de voz, de ${w.startS} a ${w.endS}) ${w.text.slice(0, 600)}` });
    }
    if (!rows.length) continue;
    rows.sort((a, b) => a.t - b.t);
    chunks.push({ startMs: start, endMs: end, words: rows.length, marks, lines: rows.map((r) => r.line).join("\n") });
  }
  return chunks;
}

/** @param {{ startMs: number, endMs: number, lines: string }} chunk */
function buildPromptV2(chunk) {
  return [
    "Você é editor de cortes virais (YouTube Shorts, Reels, TikTok) de uma live de gameplay de GTA em português do Brasil.",
    "A live tem pouca fala e muita ação visual. Abaixo há um trecho com: frases transcritas \"[segundo] frase\" e marcadores de reação de áudio \"[REACAO forte, segundo N ...]\" (picos súbitos de volume, possivelmente gritos, risadas ou explosões; o texto desses momentos pode estar ausente porque o filtro de voz descarta gritos).",
    `O trecho vai do segundo ${Math.floor(chunk.startMs / 1000)} ao ${Math.floor(chunk.endMs / 1000)}. Os segundos contam desde o início da live.`,
    "",
    "Critérios de um corte viral (todos contam):",
    "1. Gancho: algo chamativo nos 3 primeiros segundos (frase forte, ação súbita ou pergunta).",
    "2. História completa: entende-se sozinho, sem ter visto o resto da live.",
    "3. Desfecho: piada, virada, conquista ou falha engraçada no final.",
    "4. Emoção forte: surpresa, raiva, riso ou empolgação visível na voz.",
    "5. Frase marcante: uma fala que dá para citar.",
    "6. Duração de 20 a 60 segundos (o início deve ser ANTES da reação, para dar contexto).",
    "",
    "Nota de 1 a 10, calibrada: 1-3 = fraco ou sem contexto (a maioria dos trechos); 4-5 = tem um critério; 6-7 = tem três ou quatro critérios; 8-10 = SOMENTE se TODOS os critérios forem atendidos. Seja severo: um pico de volume sozinho não é um corte. Se os dados não bastam para julgar uma história, dê nota baixa e diga isso.",
    "Devolva no máximo 4 momentos, só os melhores, e use {\"momentos\":[]} se nada servir. Não invente o que não está nos dados.",
    "Responda SOMENTE com JSON, sem texto extra:",
    "{\"momentos\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"gancho\":\"<frase de abertura ou ação dos 3 primeiros segundos>\",\"por_que_viraliza\":\"<uma ou duas frases>\",\"nota\":<1-10>}]}",
    "",
    "Dados:",
    chunk.lines,
  ].join("\n");
}

/** @param {string} text @param {{ startMs: number, endMs: number }} chunk */
function parseV2(text, chunk) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return [];
  let data;
  try { data = JSON.parse(text.slice(a, b + 1)); } catch { return []; }
  const out = [];
  for (const m of Array.isArray(data.momentos) ? data.momentos : []) {
    const s = Number(m.inicio) * 1000, e = Number(m.fim) * 1000, score = Number(m.nota);
    if (![s, e, score].every(Number.isFinite) || e <= s || s < chunk.startMs - 5000 || s > chunk.endMs) continue;
    const gancho = String(m.gancho || "").replace(/\s+/g, " ").trim(), why = String(m.por_que_viraliza || "").replace(/\s+/g, " ").trim();
    out.push({ startMs: s, endMs: e, score, hook: gancho, why, reason: `Gancho: ${gancho || "(sem)"} Por que viraliza: ${why || "(sem)"} Nota do modelo: ${score}/10.` });
  }
  return out;
}

/** Runs every chunk through `ask`, merges, picks the top N (20-60 s, non-overlapping). */
async function suggestViral(chunks, durationMs, ask, log) {
  const all = [], raw = [];
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i], t0 = Date.now();
    let r;
    try { r = await ask(buildPromptV2(c), i); } catch (err) { r = { text: "", usage: { error: String(err && err.message || err) } }; }
    const found = parseV2(r.text, c);
    all.push(...found);
    raw.push({ chunk: i, from: fmt(c.startMs), markers: c.marks, ms: Date.now() - t0, parsed: found.length, usage: r.usage || null, response: r.text });
    log(`chunk ${i + 1}/${chunks.length} (${fmt(c.startMs)}, ${c.marks} markers): ${found.length} moments in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  return { clips: pickTop2(all, durationMs), raw, all, candidates: all.length, chunks: chunks.length };
}

module.exports = { buildChunksV2, buildPromptV2, parseV2, suggestViral };
