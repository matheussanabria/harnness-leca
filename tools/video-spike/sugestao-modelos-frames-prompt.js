// @ts-check
"use strict";
/**
 * EP-28.12, frames arm: pure rules. Which windows deserve a look (proposed by more text models first, then by score),
 * the prompt that relates frames to the speech around them, and the parser of the answer.
 */

/** @typedef {{ startMs: number, endMs: number, score: number, models: number }} Window */

const overlaps = (/** @type {{ startMs: number, endMs: number }} */ a, /** @type {{ startMs: number, endMs: number }} */ b) =>
  Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs) >= 0.5 * Math.min(a.endMs - a.startMs, b.endMs - b.startMs);

/**
 * Candidates of every text model merged by overlap. @param {{ mode: string, allCandidates?: any[] }[]} results
 * @param {number} limit @returns {Window[]}
 */
function rankWindows(results, limit) {
  const all = results.flatMap((r) => (r.allCandidates || []).map((c) => ({ ...c, mode: r.mode })))
    .map((c) => ({ ...c, endMs: Math.min(c.endMs, c.startMs + 90000) }))
    .sort((a, b) => b.score - a.score || a.startMs - b.startMs);
  /** @type {{ startMs: number, endMs: number, scores: number[], modes: Set<string> }[]} */ const groups = [];
  for (const c of all) {
    const g = groups.find((x) => overlaps(x, c));
    if (g) { g.scores.push(c.score); g.modes.add(c.mode); }
    else groups.push({ startMs: c.startMs, endMs: Math.max(c.endMs, c.startMs + 20000), scores: [c.score], modes: new Set([c.mode]) });
  }
  return groups
    .map((g) => ({ startMs: g.startMs, endMs: g.endMs, models: g.modes.size, score: g.scores.reduce((a, b) => a + b, 0) / g.scores.length }))
    .sort((a, b) => b.models - a.models || b.score - a.score || a.startMs - b.startMs)
    .slice(0, limit);
}

/** @param {{ window: { startMs: number, endMs: number }, from: number, to: number, frames: string[], speech: string, reactions: { atMs: number }[] }} input */
function buildFramesPrompt({ window, from, to, frames, speech, reactions }) {
  const s = (/** @type {number} */ ms) => Math.floor(ms / 1000);
  return [
    "Você é editor de cortes virais (YouTube Shorts, Reels, TikTok) de uma live em português do Brasil.",
    `Outro modelo, lendo só o texto, indicou um possível corte do segundo ${s(window.startMs)} ao ${s(window.endMs)} (os segundos contam desde o início da live).`,
    `Leia os ${frames.length} quadros em baixa resolução desta pasta, em ordem do início ao fim do corte indicado: ${frames.join(", ")}.`,
    `Abaixo está a fala do segundo ${s(from)} ao ${s(to)}, com contexto antes e depois do corte indicado.`,
    "Faça nesta ordem: (1) descreva o que acontece nas imagens, sem inventar o que não aparece; (2) diga se a fala combina com a imagem; (3) ligue imagem e fala ao contexto: há começo, acontecimento e desfecho?",
    "",
    "Critérios de um corte viral (todos contam): gancho nos 3 primeiros segundos; história que se entende sozinha; desfecho; emoção forte na imagem ou na voz; frase marcante.",
    "Nota de 1 a 10, calibrada: 1-3 = fraco ou sem contexto (a maioria); 4-5 = um critério; 6-7 = três ou quatro; 8-10 = SOMENTE todos. Seja severo: imagem bonita sem acontecimento não é corte.",
    `Escolha início e fim DENTRO de ${s(from)} a ${s(to)}, de 20 segundos a 3 minutos, começando antes do acontecimento.`,
    "Responda SOMENTE com JSON, sem texto extra:",
    "{\"o_que_acontece\":\"<2 a 3 frases>\",\"titulo\":\"<título curto>\",\"gancho\":\"<abertura>\",\"por_que_viraliza\":\"<uma ou duas frases>\",\"inicio\":<segundo>,\"fim\":<segundo>,\"nota\":<1-10>}",
    "",
    "Fala transcrita:",
    speech || "(sem fala neste trecho)",
    "",
    "Picos fortes de volume (segundos):",
    reactions.map((r) => s(r.atMs)).join(", ") || "(nenhum)",
  ].join("\n");
}

/** @param {string} text @param {{ from: number, to: number, window: { startMs: number, endMs: number } }} ctx */
function parseFramesAnswer(text, { from, to, window }) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  let j;
  try { j = JSON.parse(text.slice(a, b + 1)); } catch { return null; }
  const score = Number(j.nota);
  if (!Number.isFinite(score)) return null;
  const clean = (/** @type {unknown} */ v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
  let startMs = Number(j.inicio) * 1000, endMs = Number(j.fim) * 1000;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < from || endMs > to || endMs <= startMs) ({ startMs, endMs } = window);
  return {
    startMs: Math.round(startMs), endMs: Math.round(endMs), score: Math.max(0, Math.min(10, score)), title: clean(j.titulo),
    hook: clean(j.gancho), reason: `${clean(j.por_que_viraliza)} Imagem: ${clean(j.o_que_acontece)}`.trim(),
  };
}

module.exports = { rankWindows, buildFramesPrompt, parseFramesAnswer };
