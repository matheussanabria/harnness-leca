// @ts-check
"use strict";
/**
 * What the person reads about a narration problem (EP-30.20). Engine errors carry command lines and absolute paths, so
 * no raw message is ever passed on: each known code or reason maps to a fixed Portuguese text.
 */

/** @type {Record<string, string>} */
const BY_CODE = {
  voice_unavailable: "A voz local não está disponível neste computador. Rode o doctor de vídeo para ver o que falta.",
  voice_failed: "A voz local falhou ao gerar o áudio. Rode o doctor de vídeo e tente de novo.",
  text_invalid: "Uma cena tem fala vazia ou longa demais para a voz (máximo de 600 caracteres).",
  transcriber_unavailable: "A transcrição local não está instalada. Rode o doctor de vídeo para ver o que falta.",
  engine_timeout: "A voz ou a transcrição local demorou demais e a narração foi interrompida. Tente de novo.",
  narration_cancelled: "A narração foi cancelada.",
  no_speech: "Nenhuma fala foi reconhecida no áudio gerado para uma das cenas.",
  total_too_long: "A fala deixaria o vídeo acima do limite de 60 s. Encurte ou remova uma cena.",
  rev_conflict: "O vídeo mudou durante a narração. Gere a narração de novo.",
  invalid_video: "O vídeo com os novos tempos não compilou. Revise as cenas e tente de novo.",
};
const GENERIC = "A narração falhou. Rode o doctor de vídeo (voz e transcrição locais) e tente de novo.";

/** @param {any} err an Error or `{ code }` @returns {{ code: string, message: string }} */
function publicError(err) {
  const code = typeof err?.code === "string" && Object.hasOwn(BY_CODE, err.code) ? err.code : "narration_failed";
  return { code, message: BY_CODE[code] || GENERIC };
}

/** Why the default voice (Piper) was replaced by SAPI, without the paths of the technical reason. @param {string} [reason] */
function fallbackText(reason) {
  const r = String(reason || "");
  if (/^model file not found/.test(r)) return "o modelo de voz do Piper não foi encontrado";
  if (/^Python environment not found/.test(r)) return "o ambiente Python do Piper não foi encontrado";
  if (/ffmpeg/.test(r)) return "o ffmpeg, necessário para o Piper, não foi encontrado";
  return "o Piper não está disponível";
}

module.exports = { publicError, fallbackText };
