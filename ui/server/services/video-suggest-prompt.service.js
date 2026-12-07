// @ts-check
"use strict";
/**
 * Prompt of the clip suggestion (EP-28.03). The transcription is cut in chunks of 10 minutes; each chunk carries the
 * lines "[segundo] frase" and the strong reaction markers "[REACAO forte, segundo N (hh:mm:ss), ...]". Text with times
 * only: no audio, video, frame or file path is ever part of a prompt. Ported from the EP-28.10 spike
 * (`tools/video-spike/sugestao-viral.js`, rubric R2-C) with the length raised to 3 minutes and a title added.
 */

const { titleRuleLines, checkTitle } = require("./video-suggest-titles.service");
const { validEntities } = require("./video-suggest-entities.service");
const { gamePromptParts } = require("./video-suggest-game-prompt.service");
const { scoreFrom } = require("./video-suggest-score.service");

const CHUNK_MS = 10 * 60 * 1000;
const LINE_GAP_MS = 1200; // a pause this long ends a line
const LINE_MAX_CHARS = 160;
const SENTENCE_END = /[.!?]$/;

/** @typedef {{ startMs: number, endMs: number, text: string }} Word */
/** @typedef {{ atMs: number, strength: string, kind: string }} Marker */
/** @typedef {{ startMs: number, endMs: number, lines: string, markers: number }} Chunk */
/** @typedef {{ startMs: number, endMs: number, title: string, hook: string, reason: string, score: number, titleCheck?: "ok" | "revisar", premiseMs?: number, entities?: { name: string, type: string }[], parts?: { startMs: number, endMs: number, title?: string }[] }} Candidate */

/** @param {number} s seconds @returns {string} hh:mm:ss */
const hms = (s) => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** Words into lines of speech with the second they start. @param {Word[]} words @returns {{ t: number, line: string }[]} */
function speechLines(words) {
  /** @type {{ t: number, line: string }[]} */ const rows = [];
  /** @type {Word[]} */ let cur = [];
  const flush = () => {
    if (!cur.length) return;
    rows.push({ t: Math.floor(cur[0].startMs / 1000), line: `[${Math.floor(cur[0].startMs / 1000)}] ${cur.map((w) => w.text).join(" ")}` });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    const size = cur.reduce((n, x) => n + x.text.length + 1, 0);
    if (prev && (w.startMs - prev.endMs > LINE_GAP_MS || size + w.text.length > LINE_MAX_CHARS || SENTENCE_END.test(prev.text))) flush();
    cur.push(w);
  }
  flush();
  return rows;
}

/**
 * Chunks of 10 minutes with their lines and reaction markers; chunks with nothing in them are left out.
 * @param {Word[]} words @param {Marker[]} markers @param {number} durationMs @returns {Chunk[]}
 */
function buildChunks(words, markers, durationMs) {
  /** @type {Chunk[]} */ const chunks = [];
  for (let start = 0; start < durationMs; start += CHUNK_MS) {
    const end = Math.min(durationMs, start + CHUNK_MS);
    const rows = speechLines(words.filter((w) => w.startMs >= start && w.startMs < end));
    let marks = 0;
    for (const m of markers) {
      if (m.strength !== "forte" || m.atMs < start || m.atMs >= end) continue;
      const s = Math.floor(m.atMs / 1000);
      rows.push({ t: s, line: `[REACAO forte, segundo ${s} (${hms(s)})${m.kind === "grito" ? ", timbre de grito ou risada provavel" : ""}]` });
      marks++;
    }
    if (!rows.length) continue;
    rows.sort((a, b) => a.t - b.t);
    chunks.push({ startMs: start, endMs: end, lines: rows.map((r) => r.line).join("\n"), markers: marks });
  }
  return chunks;
}

/**
 * @param {Chunk} chunk
 * @param {{ examples?: { proposed: [number, number], approved: [number, number] }[], titleExamples?: string[], game?: import("./video-suggest-game.service").GameProfile | null }} [options] `examples`: adjustments the person made before (EP-35.05), in seconds, times only; `titleExamples`: titles the person approves (EP-35.04); `game`: profile chosen for the video (EP-35.06), none keeps the generic request
 * @returns {string}
 */
function buildPrompt(chunk, { examples = [], titleExamples = [], game = null } = {}) {
  const g = game ? gamePromptParts(game) : null;
  return [
    "Voce e editor de cortes virais (YouTube Shorts, Reels, TikTok) de uma live em portugues do Brasil.",
    "A live pode ter pouca fala e muita acao visual. Abaixo ha um trecho com frases transcritas \"[segundo] frase\" e marcadores de reacao de audio \"[REACAO forte, segundo N ...]\" (picos subitos de volume, possivelmente gritos, risadas ou explosoes; o texto desses momentos pode estar ausente porque o filtro de voz descarta gritos).",
    `O trecho vai do segundo ${Math.floor(chunk.startMs / 1000)} ao ${Math.floor(chunk.endMs / 1000)}. Os segundos contam desde o inicio da live.`,
    "",
    ...(g ? g.context : []),
    "Criterios de um corte viral (todos contam):",
    "1. Gancho: algo chamativo nos 3 primeiros segundos (frase forte, acao subita ou pergunta).",
    "2. Historia completa: entende-se sozinho, sem ter visto o resto da live.",
    "3. Desfecho: piada, virada, conquista ou falha engracada no final.",
    "4. Emocao forte: surpresa, raiva, riso ou empolgacao visivel na voz.",
    "5. Frase marcante: uma fala que da para citar.",
    "6. Duracao de 20 segundos a 3 minutos; use o tempo que a historia pedir para o contexto nao ser cortado. O inicio deve ser ANTES da reacao, para dar contexto. Se o assunto rende mais de 4 minutos seguidos dentro deste trecho, devolva UM momento denso (inicio a fim do assunto) e liste em partes os cortes verticais de ate 3 minutos, em ordem, cada um com titulo gancho; as partes podem pular enchimento.",
    "7. Premissa: o inicio traz a pergunta ou a ideia sem a qual o trecho nao se entende, nao so o pico do assunto. Nunca comece em \"entao\", \"isso\", \"ele\" ou outra palavra que aponte para algo dito antes. Informe em premissa_em o segundo em que a pergunta ou a premissa comeca (no maximo 60 segundos antes do inicio).",
    "",
    "Preferencias de escolha: (a) um momento denso deve ter arco fechado: abre um tema ou pergunta, desenvolve com exemplo ou historia concreta e chega a uma conclusao antes de mudar de assunto, de modo que se sustente como video independente; (b) cada parte vertical comeca em um gancho forte nos 3 primeiros segundos: quebra de expectativa ou curiosidade contraintuitiva (um genio errando feio, uma anedota surpreendente), explicacao simples de algo complexo com analogia do dia a dia, ou reflexao provocativa que gera debate; (c) as partes seguem a ordem do raciocinio, para publicar como Parte 1, 2, 3; prefira partes de 45 segundos a 2 minutos.",
    "Descarte: trecho que comeca no meio de uma frase sem contexto, piada interna sem explicacao, apresentacao, agradecimento, fala so introdutoria ou de transicao e conversa paralela.",
    ...(g ? g.grading : ["Nota de 1 a 10, calibrada: 1-3 = fraco ou sem contexto (a maioria dos trechos); 4-5 = tem um criterio; 6-7 = tem tres ou quatro criterios; 8-10 = SOMENTE se TODOS os criterios forem atendidos. Seja severo: um pico de volume sozinho nao e um corte. Se os dados nao bastam para julgar uma historia, de nota baixa e diga isso."]),
    "Entidades: liste em entidades as pessoas, regioes, simbolos e conceitos que o momento realmente cita, com o nome como aparece na fala (tipo: pessoa, regiao, simbolo ou conceito). Nunca liste um nome que nao esta nos dados.",
    ...titleRuleLines(titleExamples),
    "Devolva no maximo 4 momentos, so os melhores, e use {\"momentos\":[]} se nada servir. Nao invente o que nao esta nos dados.",
    "Responda SOMENTE com JSON, sem texto extra:",
    g ? g.format : "{\"momentos\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"premissa_em\":<segundo em que a pergunta ou premissa comeca>,\"titulo\":\"<titulo gancho, ate 80 caracteres>\",\"gancho\":\"<frase de abertura ou acao dos 3 primeiros segundos>\",\"por_que_viraliza\":\"<uma ou duas frases>\",\"partes\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"titulo\":\"<titulo gancho da parte>\"}],\"entidades\":[{\"nome\":\"<nome na fala>\",\"tipo\":\"pessoa|regiao|simbolo|conceito\"}],\"nota\":<1-10>}]}",
    ...(examples.length ? ["", `Ajustes que a pessoa fez em cortes anteriores (segundos, proposto -> aprovado): ${examples.map((e) => `${e.proposed[0]}-${e.proposed[1]} -> ${e.approved[0]}-${e.approved[1]}`).join("; ")}. Use como pista de preferencia, sem copiar os tempos.`] : []),
    "",
    "Dados:",
    chunk.lines,
  ].join("\n");
}

/** @param {unknown} v @param {number} max */
const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The parts the engine listed for a dense moment (EP-35.01): up to 8, each with seconds and an optional title. @param {unknown} raw @returns {{ startMs: number, endMs: number, title?: string }[]} */
function readParts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 8).flatMap((p) => {
    const startMs = Math.round(Number(p?.inicio) * 1000), endMs = Math.round(Number(p?.fim) * 1000), title = clean(p?.titulo, 80);
    return Number.isFinite(startMs) && Number.isFinite(endMs) && startMs >= 0 && endMs > startMs ? [{ startMs, endMs, ...(title ? { title } : {}) }] : [];
  });
}

/**
 * Candidates from the model's answer; anything that is not valid JSON or does not start inside the chunk is ignored.
 * @param {string} text @param {{ startMs: number, endMs: number, lines?: string }} chunk
 * @param {{ game?: import("./video-suggest-game.service").GameProfile | null }} [options] with a game the server computes the score from six grades and a moment without them, or with a category outside the catalog, is dropped (EP-35.06)
 * @returns {Candidate[]}
 */
function parseAnswer(text, chunk, { game = null } = {}) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return [];
  let data;
  try { data = JSON.parse(text.slice(a, b + 1)); } catch { return []; }
  /** @type {Candidate[]} */ const out = [];
  for (const m of Array.isArray(data?.momentos) ? data.momentos : []) {
    const startMs = Math.round(Number(m?.inicio) * 1000), endMs = Math.round(Number(m?.fim) * 1000);
    const graded = game ? scoreFrom(m?.notas) : null;
    const category = game ? game.categories.get(String(m?.categoria ?? "").trim()) : undefined;
    if (game && (!graded || !category)) continue;
    const score = graded ? graded.score : Number(m?.nota);
    if (![startMs, endMs, score].every(Number.isFinite) || endMs <= startMs || startMs < chunk.startMs - 5000 || startMs > chunk.endMs) continue;
    const title = clean(m.titulo, 80);
    const entities = validEntities(m.entidades, /** @type {string} */ (chunk.lines));
    const premiseMs = m.premissa_em === undefined || m.premissa_em === null ? NaN : Math.round(Number(m.premissa_em) * 1000);
    const parts = readParts(m.partes);
    out.push({ startMs: Math.max(0, startMs), endMs, score: Math.min(10, Math.max(0, score)), title, hook: clean(m.gancho, 200), reason: graded ? `${clean(m.por_que_viraliza, 400)} ${graded.note}` : clean(m.por_que_viraliza, 400), ...(category ? { category } : {}), ...(Number.isFinite(premiseMs) && premiseMs >= 0 && premiseMs < startMs ? { premiseMs } : {}), ...(entities.length ? { entities } : {}), ...(parts.length ? { parts } : {}), ...(typeof chunk.lines === "string" && title ? { titleCheck: checkTitle(title, chunk.lines) } : {}) });
  }
  return out;
}

module.exports = { buildChunks, buildPrompt, parseAnswer, speechLines, CHUNK_MS };
