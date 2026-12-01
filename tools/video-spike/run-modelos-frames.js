// @ts-check
"use strict";
/**
 * EP-28.12, frames arm (two stages, user's idea of 2026-12-01): the text models propose the windows, then a vision
 * model looks at frames of those windows only and relates them to the speech around them.
 * Sends transcript TEXT, reaction markers and low-resolution JPEG frames (480 px) of a public live to Claude; run only
 * with the person's consent. Never audio, never the video file.
 * Usage: node tools/video-spike/run-modelos-frames.js [claude model, default sonnet]
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { selectClips } = require("../../ui/server/services/video-suggest-select.service");
const { ffmpegPath, windowText, VIDEO } = require("./sugestao-r3-common");
const { OUT_MODELS, TOP, loadModelInput, askClaudeCli, writeModels, readResults, isComplete } = require("./sugestao-modelos-common");
const { rankWindows, buildFramesPrompt, parseFramesAnswer } = require("./sugestao-modelos-frames-prompt");

const CANDIDATES = 12;
const FRAMES = 6;
const BEFORE_MS = 60000, AFTER_MS = 30000; // speech sent around the window, so the model can place the moment

/** @param {string} dir @param {{ startMs: number, endMs: number }} c @param {number} id @returns {string[]} frame file names */
function extractFrames(dir, c, id) {
  const names = [];
  for (let k = 0; k < FRAMES; k++) {
    const t = (c.startMs + Math.min(c.endMs - c.startMs - 500, ((c.endMs - c.startMs) * k) / (FRAMES - 1))) / 1000;
    const name = `c${String(id).padStart(2, "0")}-f${k + 1}.jpg`;
    const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", "-ss", t.toFixed(2), "-i", VIDEO, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "5", path.join(dir, name)], { shell: false, windowsHide: true });
    if (r.status === 0) names.push(name);
  }
  return names;
}

async function main(/** @type {string} */ model) {
  const { words, sentences, durationMs, markers } = loadModelInput();
  const text = readResults(/^texto-.*\.json$/).filter(isComplete);
  if (!text.length) throw new Error("no text-arm result yet: run run-modelos.js first");
  const windows = rankWindows(text, CANDIDATES);
  const log = (/** @type {string} */ m) => console.log(`${new Date().toISOString()} [frames ${model}] ${m}`);
  log(`start candidates=${windows.length} from ${text.length} text models`);
  const t0 = Date.now();
  const per = [];
  for (const [i, w] of windows.entries()) {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "spike-modelos-frames-"));
    const t1 = Date.now();
    try {
      const frames = extractFrames(scratch, w, i + 1);
      const from = Math.max(0, w.startMs - BEFORE_MS), to = Math.min(durationMs, w.endMs + AFTER_MS);
      const loud = markers.filter((/** @type {any} */ m) => m.atMs >= from && m.atMs < to && m.strength === "forte");
      const prompt = buildFramesPrompt({ window: w, from, to, frames, speech: windowText(sentences, from, to), reactions: loud });
      const r = await askClaudeCli(prompt, { model, cwd: scratch, readFrames: true });
      const parsed = parseFramesAnswer(r.text, { from, to, window: w });
      per.push({ window: w, ms: Date.now() - t1, costUsd: r.costUsd, parsed, raw: r.text.slice(0, 1500) });
      log(`#${i + 1} score=${parsed ? parsed.score : "unparsed"} ${((Date.now() - t1) / 1000).toFixed(0)} s cost=${r.costUsd}`);
    } catch (err) {
      per.push({ window: w, ms: Date.now() - t1, parsed: null, error: String(/** @type {Error} */ (err).message).slice(0, 300) });
      log(`#${i + 1} FAILED ${/** @type {Error} */ (err).message}`);
    } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  }
  const found = per.flatMap((p) => (p.parsed ? [p.parsed] : []));
  const { clips, leftOut } = selectClips(found, { durationMs, words, count: TOP });
  const costs = per.map((p) => p.costUsd).filter((c) => typeof c === "number");
  writeModels(`frames-claude-${model}.json`, {
    mode: `frames:claude:${model}`, arm: "frames", candidates: windows.length, framesPerCandidate: FRAMES, answered: found.length,
    wallMs: Date.now() - t0, reportedCostUsd: costs.length ? costs.reduce((a, b) => Number(a) + Number(b), 0) : null,
    leftOut, scores: found.map((c) => c.score).sort((a, b) => b - a), clips, per,
  });
  log(`done answered=${found.length}/${windows.length} clips=${clips.length} output=${OUT_MODELS}`);
}

main(process.argv[2] || "sonnet").catch((e) => { console.error(`FAILED ${e && e.message}`); process.exit(1); });
