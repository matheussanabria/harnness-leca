// @ts-check
"use strict";
/**
 * EP-28.10 spike, modes A and A+: sliding-window scoring of the transcript (and optionally loudness per second).
 * Text signals: exclamations, laughter, strong words, questions to the chat, game events, speech-density bursts.
 */
const { N, pickTop } = require("./sugestao-common");

const WIN_S = 45;
const STEP_S = 5;

const LAUGH = /^(k{3,}|(ha){2,}h?|(he){2,}h?|(hi){2,}|rs+|kkk+)[!?.,]*$/i;
const STRONG = new Set(["caramba", "porra", "nossa", "socorro", "loucura", "insano", "absurdo", "inacreditável", "pqp", "caralho", "puta", "putz", "demais", "incrível", "maluco", "doido", "bizarro", "impressionante", "perigo", "cuidado", "morreu", "morri", "morri,"]);
const EVENTS = new Set(["polícia", "policia", "estrelas", "estrela", "perseguição", "tiro", "tiros", "explodiu", "explosão", "helicóptero", "helicoptero", "assalto", "fugindo", "fuga", "capotou", "bateu", "pulou", "atropelei", "atropelou", "preso", "morto", "matou", "armas", "arma", "carro", "moto", "avião", "barco", "ganhei", "perdi", "missão", "boss", "chefe"]);
const CHAT = /\b(chat|galera|pessoal|gente)\b/i;

const clean = (w) => w.toLowerCase().replace(/[!?.,;:"()]/g, "");

/**
 * Per-second feature bins.
 * @param {import("./sugestao-common").Word[]} words @param {import("./sugestao-common").Sentence[]} sentences @param {number} secs
 */
function bins(words, sentences, secs) {
  const mk = () => new Float64Array(secs + 1);
  const b = { excl: mk(), laugh: mk(), strong: mk(), event: mk(), question: mk(), words: mk() };
  const at = (ms) => Math.min(secs, Math.max(0, Math.floor(ms / 1000)));
  for (const w of words) {
    const s = at(w.startMs), c = clean(w.text);
    b.words[s] += 1;
    if (/!$/.test(w.text)) b.excl[s] += 1;
    if (LAUGH.test(w.text)) b.laugh[s] += 1;
    if (STRONG.has(c)) b.strong[s] += 1;
    if (EVENTS.has(c)) b.event[s] += 1;
  }
  for (const se of sentences) {
    if (/\?\s*$/.test(se.text)) b.question[at(se.startMs)] += CHAT.test(se.text) ? 2 : 0.5;
  }
  return b;
}

/** @param {Float64Array} a */
function prefix(a) { const p = new Float64Array(a.length + 1); for (let i = 0; i < a.length; i++) p[i + 1] = p[i] + a[i]; return p; }

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] || 0; };
const stats = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return { m, sd: Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1 }; };

/** Reason in Portuguese from the dominant signals of a window. */
function reasonOf(f, audioZ) {
  const parts = [];
  if (f.laugh) parts.push(`${f.laugh} risadas`);
  if (f.excl >= 3) parts.push(`${f.excl} exclamações`);
  if (f.strong >= 2) parts.push(`${f.strong} palavras fortes`);
  if (f.event >= 2) parts.push(`${f.event} termos de ação do jogo`);
  if (f.question >= 2) parts.push("pergunta ao chat");
  if (f.burst > 0.5) parts.push("rajada de fala");
  if (audioZ !== null && audioZ > 1) parts.push("pico de volume");
  return parts.length ? `Trecho com ${parts.join(", ")}.` : "Trecho com maior pontuação geral de fala.";
}

/**
 * @param {{ words: import("./sugestao-common").Word[], sentences: import("./sugestao-common").Sentence[], durationMs: number }} input
 * @param {number[] | null} loud dBFS per second, or null for mode A
 * @returns {import("./sugestao-common").Clip[]}
 */
function suggestByRules(input, loud) {
  const secs = Math.floor(input.durationMs / 1000);
  const b = bins(input.words, input.sentences, secs);
  const P = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, prefix(v)]));
  const sum = (k, s, e) => P[k][e] - P[k][s];
  const wins = [];
  for (let s = 0; s + WIN_S <= secs; s += STEP_S) wins.push(s);
  const medWords = median(wins.map((s) => sum("words", s, s + WIN_S))) || 1;
  const rows = wins.map((s) => {
    const e = s + WIN_S;
    const f = { laugh: sum("laugh", s, e), excl: sum("excl", s, e), strong: sum("strong", s, e), event: sum("event", s, e), question: sum("question", s, e), burst: Math.max(0, sum("words", s, e) / medWords - 1) };
    const text = 3 * f.laugh + f.excl + 1.5 * f.strong + f.event + 2 * f.question + 4 * f.burst;
    let audio = null;
    if (loud) {
      const top = loud.slice(s, e).sort((x, y) => y - x).slice(0, 5);
      audio = top.reduce((x, y) => x + y, 0) / Math.max(1, top.length);
    }
    return { s, e, f, text, audio };
  });
  const tz = stats(rows.map((r) => r.text));
  const az = loud ? stats(rows.map((r) => /** @type {number} */ (r.audio))) : null;
  const cands = rows.map((r) => {
    const zt = (r.text - tz.m) / tz.sd;
    const za = az ? (/** @type {number} */ (r.audio) - az.m) / az.sd : null;
    return { startMs: r.s * 1000, endMs: r.e * 1000, score: za === null ? zt : zt + za, reason: reasonOf(r.f, za) };
  });
  return pickTop(cands, input.durationMs, N);
}

module.exports = { suggestByRules };
