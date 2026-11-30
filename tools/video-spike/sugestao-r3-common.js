// @ts-check
"use strict";
/**
 * EP-28.10 spike, round 3 (visual): shared pieces. Output folder rodada-3, ffmpeg resolution, window text,
 * the visual prompt (pt-BR, round-2 virality rubric plus "describe the images") and its JSON parsing.
 */
const fs = require("fs");
const path = require("path");
const { WORK, OUT, readJson, fmt } = require("./sugestao-common");
const { resolveBinary } = require("../lib/video/binaries");

const OUT3 = path.join(OUT, "rodada-3");
const VIDEO = path.join(path.dirname(WORK), "bruto", "live-gta.mp4");

/** @param {string} name @param {any} data */
function writeOut3(name, data) {
  fs.mkdirSync(OUT3, { recursive: true });
  fs.writeFileSync(path.join(OUT3, name), JSON.stringify(data, null, 2), "utf8");
}

/** Absolute path of ffmpeg (same resolution as the product). */
function ffmpegPath() {
  const r = resolveBinary({ name: "ffmpeg", envVar: "FFMPEG_BIN" });
  if (!r.found || !r.path) { console.error("ffmpeg not found (set FFMPEG_BIN to an absolute path)"); process.exit(1); }
  return r.path;
}

/** Sentences of the window as "[second] text" lines. @param {{ startMs: number, endMs: number, text: string }[]} sentences @param {number} startMs @param {number} endMs */
function windowText(sentences, startMs, endMs) {
  return sentences.filter((s) => s.endMs > startMs && s.startMs < endMs).map((s) => `[${Math.floor(s.startMs / 1000)}] ${s.text}`).join("\n");
}

/** @param {{ startMs: number, endMs: number, text: string, reactions: string }} c @param {string[]} frameNames */
function buildVisionPrompt(c, frameNames) {
  const s0 = Math.floor(c.startMs / 1000), s1 = Math.floor(c.endMs / 1000);
  return [
    "Você é editor de cortes virais (YouTube Shorts, Reels, TikTok) de uma live de gameplay de GTA em português do Brasil.",
    `Avalie o trecho do segundo ${s0} ao ${s1} (os segundos contam desde o início da live). Você recebe 4 quadros em baixa resolução, em ordem: início, 1/3, 2/3 e fim do trecho, mais a fala transcrita e marcadores de reação de áudio.`,
    `Quadros: ${frameNames.join(", ")}.`,
    "Primeiro descreva o que acontece nas imagens (cena, ação, mudança entre os quadros), sem inventar o que não aparece.",
    "",
    "Critérios de um corte viral (todos contam):",
    "1. Gancho: algo chamativo nos 3 primeiros segundos (frase forte, ação súbita ou pergunta).",
    "2. História completa: entende-se sozinho, sem ter visto o resto da live.",
    "3. Desfecho: piada, virada, conquista ou falha engraçada no final.",
    "4. Emoção forte: surpresa, raiva, riso ou empolgação visível na imagem ou na voz.",
    "5. Frase marcante: uma fala que dá para citar.",
    "6. Duração de 20 a 60 segundos.",
    "",
    "Nota de 1 a 10, calibrada: 1-3 = fraco ou sem contexto (a maioria dos trechos); 4-5 = tem um critério; 6-7 = tem três ou quatro critérios; 8-10 = SOMENTE se TODOS os critérios forem atendidos. Seja severo. Se os dados não bastam, dê nota baixa e diga isso.",
    `Indique início e fim do corte em segundos, DENTRO de ${s0} a ${s1}.`,
    "Responda SOMENTE com JSON, sem texto extra:",
    "{\"o_que_acontece\":\"<2 a 3 frases sobre as imagens>\",\"gancho\":\"<frase de abertura ou ação dos 3 primeiros segundos>\",\"inicio\":<segundo>,\"fim\":<segundo>,\"nota\":<1-10>}",
    "",
    "Fala transcrita:",
    c.text || "(sem fala neste trecho)",
    "",
    "Reações de áudio:",
    c.reactions || "(nenhuma)",
  ].join("\n");
}

/** Parses the model JSON; clamps start/end inside the candidate window. @param {string} text @param {{ startMs: number, endMs: number }} c */
function parseVision(text, c) {
  const m = /\{[\s\S]*\}/.exec(text.replace(/```(?:json)?/g, ""));
  if (!m) return null;
  let j;
  try { j = JSON.parse(m[0]); } catch { return null; }
  const num = (v) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const clean = (v) => String(v || "").replace(/\s+/g, " ").trim();
  const score = Math.max(1, Math.min(10, num(j.nota) ?? 1));
  const a = num(j.inicio), b = num(j.fim);
  let s = a === null ? c.startMs : Math.max(c.startMs, Math.min(c.endMs, a * 1000));
  let e = b === null ? c.endMs : Math.max(c.startMs, Math.min(c.endMs, b * 1000));
  if (e - s < 20000) { s = c.startMs; e = c.endMs; }
  return { score, hook: clean(j.gancho), what: clean(j.o_que_acontece), startMs: Math.round(s), endMs: Math.round(e) };
}

module.exports = { OUT3, VIDEO, WORK, writeOut3, ffmpegPath, windowText, buildVisionPrompt, parseVision, readJson, fmt };
