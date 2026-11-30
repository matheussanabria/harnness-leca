// @ts-check
"use strict";
/**
 * EP-28.10 spike: samples the memory of every `ollama*` process once a second with `tasklist` (no shell).
 * Reports the peak of the SUM (all ollama processes, the model runner included) and of the largest single process.
 */
const { spawnSync } = require("child_process");

/** @returns {number[]} memory in MB of each ollama process now */
function sampleOllama() {
  const r = spawnSync("tasklist", ["/FI", "IMAGENAME eq ollama*", "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true, shell: false, timeout: 10000 });
  const out = [];
  for (const line of String(r.stdout || "").split(/\r?\n/)) {
    const cols = line.match(/"([^"]*)"/g);
    if (!cols || cols.length < 5 || !/^"ollama/i.test(cols[0])) continue;
    const kb = Number(cols[4].replace(/[^0-9]/g, ""));
    if (kb) out.push(kb / 1024);
  }
  return out;
}

function trackOllama() {
  const base = sampleOllama().reduce((a, b) => a + b, 0);
  let peakSum = base, peakOne = Math.max(0, ...sampleOllama()), samples = 0;
  const timer = setInterval(() => {
    const s = sampleOllama();
    samples++;
    peakSum = Math.max(peakSum, s.reduce((a, b) => a + b, 0));
    peakOne = Math.max(peakOne, ...s, 0);
  }, 1000);
  return { stop: () => { clearInterval(timer); return { baselineSumMb: Math.round(base), peakSumMb: Math.round(peakSum), peakSingleMb: Math.round(peakOne), samples }; } };
}

module.exports = { trackOllama, sampleOllama };
