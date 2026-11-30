// @ts-check
"use strict";
/** EP-28.10 spike, mode B: local Ollama (think off). Logs to spike-sugestao/ollama.log; memory = ollama process RSS via tasklist. */
const fs = require("fs");
const path = require("path");
const { OUT, loadInput, writeOut } = require("./sugestao-common");
const { suggestByModel } = require("./sugestao-llm");
const { trackOllama } = require("./sugestao-procmem");

const BASE = "http://localhost:11434"; // fixed local destination
const MODEL = process.env.SPIKE_OLLAMA_MODEL || "qwen3.5:4b";
fs.mkdirSync(OUT, { recursive: true });
const logFile = path.join(OUT, "ollama.log");
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(logFile, l + "\n"); };

/** @param {string} prompt */
async function ask(prompt) {
  const res = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, stream: false, think: false, format: "json", messages: [{ role: "user", content: prompt }], options: { temperature: 0.2, num_ctx: 8192 } }),
    signal: AbortSignal.timeout(20 * 60 * 1000),
  });
  if (!res.ok) throw new Error(`ollama HTTP ${res.status}`);
  const d = await res.json();
  return { text: (d.message && d.message.content) || "", usage: { promptTokens: d.prompt_eval_count, outputTokens: d.eval_count, totalDurationMs: Math.round((d.total_duration || 0) / 1e6) } };
}

(async () => {
  fs.writeFileSync(logFile, "");
  const input = loadInput();
  const mem = trackOllama();
  const t0 = Date.now();
  log(`start model=${MODEL}`);
  const r = await suggestByModel(input.sentences, input.durationMs, ask, log);
  const wallMs = Date.now() - t0;
  const memory = mem.stop();
  const sum = (k) => r.raw.reduce((n, x) => n + ((x.usage && x.usage[k]) || 0), 0);
  const failed = r.raw.filter((x) => x.usage && x.usage.error).length;
  const hours = input.durationMs / 3600000;
  writeOut("modo-ollama.json", { mode: "ollama", model: MODEL, clips: r.clips, wallMs, wallPerHourMs: Math.round(wallMs / hours), memory, tokens: { prompt: sum("promptTokens"), output: sum("outputTokens") }, chunks: r.chunks, candidates: r.candidates, failedChunks: failed, raw: r.raw });
  log(`done wall=${(wallMs / 1000).toFixed(0)} s clips=${r.clips.length} candidates=${r.candidates} failed=${failed}`);
})().catch((e) => { log(`FAILED ${e && e.message}`); process.exit(1); });
