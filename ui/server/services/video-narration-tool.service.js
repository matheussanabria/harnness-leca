// @ts-check
"use strict";
/** Atelier agent tool `video_narrate` (EP-30.20): narrates the video of the prototype and waits for the result. */
const { startNarration, narrationStatus } = require("./video-narration.service");
const { publicError } = require("./video-narration-messages.service");

const NARRATION_TOOL_DEFINITIONS = [
  {
    name: "video_narrate",
    description: "Gera a narração local (voz e tempos) do vídeo já gravado deste protótipo. Só funciona com o roteiro aprovado. Use depois de video_scenes_write; gravar ou ajustar cenas depois disso exige narrar de novo. Demora alguns minutos.",
    parameters: { type: "object", properties: {} },
  },
];

/** @param {{ projectDir: string, protoId: string, author?: string, signal?: AbortSignal }} ctx @returns {Promise<{ ok: boolean, result?: object, error?: string }>} */
async function executeNarrationTool(ctx) {
  try {
    return await narrate(ctx);
  } catch (err) { // engine and file errors carry absolute paths: only the fixed text goes back
    const { code, message } = publicError(err);
    return { ok: false, error: `${message} (${code})` };
  }
}

/** @param {Parameters<typeof executeNarrationTool>[0]} ctx @returns {ReturnType<typeof executeNarrationTool>} */
async function narrate(ctx) {
  const started = startNarration(ctx.projectDir, ctx.protoId, { author: ctx.author || "agent", signal: ctx.signal });
  if (!started.ok) return { ok: false, error: `${/** @type {any} */ (started).message} (${/** @type {any} */ (started).code})` };
  const result = await started.done;
  if (!result.ok) return { ok: false, error: `${result.error.message} (${result.error.code})` };
  const { scenes, voice } = narrationStatus(ctx.projectDir, ctx.protoId);
  const fallback = voice?.fallbackReason ? ` Foi usada a voz do Windows (SAPI) porque ${voice.fallbackReason}.` : "";
  return { ok: true, result: { message: `Narração gerada.${fallback} Para ouvir, a pessoa exporta o vídeo com áudio.`, narratedScenes: scenes.narrated, duration: result.totalMs } };
}

module.exports = { NARRATION_TOOL_DEFINITIONS, executeNarrationTool };
