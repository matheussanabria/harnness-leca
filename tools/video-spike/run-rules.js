// @ts-check
"use strict";
/** EP-28.10 spike: runs mode A (rules) and mode A+ (rules plus audio loudness), times them and writes modo-*.json. */
const path = require("path");
const { WORK, loadInput, writeOut, trackOwnRss, fmt } = require("./sugestao-common");
const { loudnessPerSecond } = require("./sugestao-audio");
const { suggestByRules } = require("./sugestao-rules");

function run(mode, withAudio) {
  const mem = trackOwnRss();
  const t0 = process.hrtime.bigint();
  const input = loadInput();
  const loud = withAudio ? loudnessPerSecond(path.join(WORK, "audio-16k.wav")) : null;
  const clips = suggestByRules(input, loud);
  const wallMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const peakRssMb = mem.stop();
  const hours = input.durationMs / 3600000;
  const res = { mode, clips, wallMs: Math.round(wallMs), wallPerHourMs: Math.round(wallMs / hours), peakRssMb, memoryNote: "process.memoryUsage().rss of this Node process, sampled every second", tokens: null };
  writeOut(`modo-${mode}.json`, res);
  console.log(`${mode}: ${Math.round(wallMs)} ms, peak ${peakRssMb} MB`);
  for (const c of clips) console.log(`  ${fmt(c.startMs)}-${fmt(c.endMs)} ${c.score.toFixed(2)} ${c.reason}`);
}

run("rules", false);
run("rules-audio", true);
