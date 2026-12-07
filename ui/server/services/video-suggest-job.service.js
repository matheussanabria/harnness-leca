// @ts-check
"use strict";
/**
 * Queue job `suggest` (EP-28.03): sends the transcription in chunks of 10 minutes (text with times and reaction
 * markers only) to the chosen engine, picks the best candidates and writes them into `trabalho/recortes.json` as
 * pending suggested items. A new run replaces only the pending suggested items; accepted and manual ones stay.
 * Progress is `trecho i de n`. The result carries counts only: `{ kept, leftOut }`. `seam` lets tests replace the
 * engine call and the reaction reader (no model, no audio).
 */
const crypto = require("crypto");
const { readWords } = require("./video-panel-state.service");
const { readReactions } = require("./video-reactions.service");
const { callEngine } = require("./video-suggest-call.service");
const { buildChunks, buildPrompt, parseAnswer } = require("./video-suggest-prompt.service");
const { selectClips } = require("./video-suggest-select.service");
const { groupByEntity } = require("./video-suggest-entities.service");
const { MAX_DENSE_MS } = require("./video-suggest-series.service");
const { loadTitleExamples } = require("./video-suggest-titles.service");
const { loadGame } = require("./video-suggest-game.service");
const { readClips, saveClips, MAX_ITEMS, MAX_TITLE } = require("./video-clips.service");

const seam = { callEngine, readReactions };
const SAVE_TRIES = 3; // a save over a rev the panel just changed is read again and retried

/** @typedef {{ engine: string, model: string, count: number, target: string, game?: string, source: string, durationMs: number }} SuggestRequest */

/** Reaction markers, or none when the audio was not extracted yet. @param {string} dir */
async function markersOf(dir) {
  try { return (await seam.readReactions(dir)).markers; } catch { return []; }
}

/** @param {Set<string>} taken */
function freshId(taken) {
  for (;;) {
    const id = `s${crypto.randomBytes(4).toString("hex")}`;
    if (!taken.has(id)) { taken.add(id); return id; }
  }
}

/**
 * Replaces the pending suggested items of the list with `clips`.
 * @param {string} dir @param {SuggestRequest} request @param {import("./video-suggest-select.service").Candidate[]} clips
 */
function writeSuggestions(dir, request, clips) {
  for (let attempt = 1; ; attempt++) {
    const current = readClips(dir);
    const kept = current.items.filter((i) => !(i.origin === "suggested" && i.state === "pending"));
    const taken = new Set(kept.map((i) => i.id));
    const added = clips.slice(0, Math.max(0, MAX_ITEMS - kept.length)).map((c) => ({
      id: freshId(taken), origin: /** @type {"suggested"} */ ("suggested"), state: /** @type {"pending"} */ ("pending"),
      startMs: c.startMs, endMs: c.endMs, target: c.target ?? request.target, title: (c.title || c.hook || "Sugestao").slice(0, MAX_TITLE),
      suggestion: { ...(c.title ? { title: c.title.slice(0, MAX_TITLE) } : {}), hook: c.hook, reason: c.reason, score: c.score, engine: request.engine, model: request.model, proposedStartMs: c.startMs, proposedEndMs: c.endMs, ...(c.titleCheck ? { titleCheck: c.titleCheck } : {}), ...(c.category ? { category: c.category } : {}), ...(c.pulledBackMs ? { pulledBackMs: c.pulledBackMs } : {}), ...(c.entities?.length ? { entities: c.entities } : {}), ...(c.series ? { seriesId: c.series.id, parts: c.series.parts, ...(c.series.part ? { part: c.series.part } : {}), ...(c.series.leftOut ? { partsLeftOut: c.series.leftOut } : {}) } : {}) },
    }));
    try {
      saveClips(dir, { ...current, source: current.source ?? request.source, items: [...kept, ...added] }, { durationMs: request.durationMs });
      return added.length;
    } catch (err) {
      if (/** @type {any} */ (err)?.code !== "stale_clips" || attempt >= SAVE_TRIES) throw err;
    }
  }
}

/** @param {{ spec: { dir: string, request: SuggestRequest } }} job
 *  @param {{ signal: AbortSignal, onProgress: (p: { step: string, percent: number }) => void }} ctx */
async function runSuggestJob(job, ctx) {
  const { dir, request } = job.spec;
  const { words } = readWords(dir);
  const chunks = buildChunks(words, await markersOf(dir), request.durationMs);
  const titleExamples = loadTitleExamples();
  const game = request.game ? loadGame(request.game) : null;
  if (request.game && !game) throw Object.assign(new Error("Perfil do jogo indisponivel."), { code: "game_unavailable" });
  /** @type {import("./video-suggest-select.service").Candidate[]} */ const found = [];
  let failed = 0;
  /** @type {any} */ let lastError = null;
  for (const [i, chunk] of chunks.entries()) {
    if (ctx.signal.aborted) throw new Error("aborted");
    ctx.onProgress({ step: `trecho ${i + 1} de ${chunks.length}`, percent: Math.min(98, Math.round((i / chunks.length) * 100)) });
    try {
      const answer = await seam.callEngine({ engine: request.engine, model: request.model, prompt: buildPrompt(chunk, { titleExamples, game }) }, { signal: ctx.signal });
      found.push(...parseAnswer(answer.text, chunk, { game }));
    } catch (err) {
      const code = /** @type {any} */ (err)?.code;
      if (ctx.signal.aborted || code === "engine_timeout" || code === "engine_unavailable") throw err; // the person picks another engine
      failed++; lastError = err; // one bad chunk does not lose the others
    }
  }
  if (chunks.length && failed === chunks.length) throw lastError;
  const { clips, leftOut } = selectClips(groupByEntity(found, { maxMs: MAX_DENSE_MS }), { durationMs: request.durationMs, words, count: request.count });
  const kept = writeSuggestions(dir, request, clips);
  ctx.onProgress({ step: `trecho ${chunks.length} de ${chunks.length}`, percent: 99 });
  return { kept, leftOut };
}

module.exports = { runSuggestJob, writeSuggestions, seam };
