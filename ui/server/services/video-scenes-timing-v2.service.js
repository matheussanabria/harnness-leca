// @ts-check
"use strict";
/**
 * The video-script@2 side of the caption timing (EP-30.16): the voice reads the approved narration of the scene's
 * script line, never the caption, and each screen text is timed by the span of narration words it follows.
 * The scene keeps its kinetic-caption block (or none): the block only shows text, and the script says what is spoken.
 */
const fs = require("fs");
const { spokenForm, remapSpan } = require("./video-narration-normalize.service");
const { captionWordTimes, spanWindow } = require("./video-caption-span.service");
const { recordTiming, wavDurationMs } = require("./video-timing-store.service");

/** @param {string} text @returns {string} */
const flat = (text) => String(text ?? "").trim().replace(/\s+/g, " ");

/** @param {any} script the script read as @2 @param {string} sceneId @returns {any | null} the line of a native video-script@2, or null (a @1 script keeps the caption behaviour) */
function lineFor(script, sceneId) {
  if (!script || script.source !== "video-script@2") return null;
  return (script.lines || []).find((/** @type {any} */ l) => l.id === sceneId) || null;
}

/**
 * @param {any} scene @param {any} line a video-script@2 line
 * @returns {{ block: any | null, text: string, line: any }} the text the voice reads (the spoken form derived from the approved narration) and the caption block, if any
 */
function narrationOf(scene, line) {
  const block = (scene.blocks || []).find((/** @type {any} */ b) => b && b.type === "kinetic-caption" && b.props && typeof b.props.text === "string") || null;
  return { block, text: spokenForm(line.narration).spoken, line };
}

/**
 * @param {any} line @param {string} captionText
 * @returns {[number, number]} the span of the screen text the caption shows, else of the first one, else all words,
 * moved from written-word indices to spoken-word indices (the timed words are the spoken ones)
 */
function spanOfCaption(line, captionText) {
  const shown = flat(captionText);
  const hit = (line.screen || []).find((/** @type {any} */ s) => flat(s.text) === shown) || (line.screen || [])[0];
  const written = line.narration.split(/\s+/).filter(Boolean).length;
  const span = hit ? hit.span : [0, Math.max(0, written - 1)];
  return remapSpan(spokenForm(line.narration).map, span);
}

/**
 * Persists timing@1 for the scene and sets the caption's word times from its span.
 * @param {{ audioDir: string, scene: any, cap: ReturnType<typeof narrationOf>, sp: { hash: string, words: any[], speechMs: number, wav: string },
 *   voiceId: string, alignerId: string, dur: number }} a
 * @returns {{ keptManual: number, droppedManual: number[], captionWindow: { startMs: number, endMs: number } | null }}
 */
function timeSceneV2(a) {
  const { cap, sp, dur } = a;
  let fileMs = null;
  try { fileMs = wavDurationMs(fs.readFileSync(sp.wav)); } catch { /* the duration stays unknown: the speech end stands in */ }
  const rec = recordTiming(a.audioDir, { scene: a.scene.id, audio: `audio/voice/${sp.hash}.wav`, fileMs, speechMs: sp.speechMs, voice: a.voiceId, aligner: `${a.alignerId}+order`, words: sp.words });
  let captionWindow = null;
  if (cap.block) {
    const span = spanOfCaption(cap.line, cap.block.props.text);
    const count = flat(cap.block.props.text).split(" ").filter(Boolean).length;
    cap.block.props.wordTimes = captionWordTimes(rec.timing.words, span, count).map((t) => Math.min(dur, t));
    captionWindow = spanWindow(rec.timing.words, span);
  }
  return { keptManual: rec.keptManual, droppedManual: rec.droppedManual, captionWindow };
}

module.exports = { lineFor, narrationOf, timeSceneV2, spanOfCaption };
