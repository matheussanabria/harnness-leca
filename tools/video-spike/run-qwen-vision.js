// @ts-check
"use strict";
/**
 * EP-28.10 round 3, mode V-L (qwen-vision): local Ollama (qwen3.5:4b has vision) with the same candidates, frames and
 * prompt as V-H. Frames go as base64 in the `images` field of /api/chat to the fixed local destination; nothing leaves
 * the machine. CPU heavy: run only when no other long job is using the machine.
 * If the mean time per candidate passes 90 s (checked from the 3rd candidate on), it stops after 5 candidates.
 */
const fs = require("fs");
const path = require("path");
const { OUT3, writeOut3, readJson, buildVisionPrompt, parseVision } = require("./sugestao-r3-common");

const BASE = "http://localhost:11434"; // fixed local destination
const MODEL = process.env.SPIKE_OLLAMA_MODEL || "qwen3.5:4b";
const SLOW_MS = 90000, MIN_AFTER_SLOW = 5;
const logFile = path.join(OUT3, "qwen-vision.log");
const log = (/** @type {string} */ m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(logFile, l + "\n"); };

(async () => {
  fs.mkdirSync(OUT3, { recursive: true });
  fs.writeFileSync(logFile, "");
  const { candidates } = readJson(path.join(OUT3, "candidatos.json"));
  const t0 = Date.now();
  log(`start model=${MODEL} candidates=${candidates.length}`);
  const per = [];
  let stoppedSlow = false;
  for (const c of candidates) {
    const t1 = Date.now();
    try {
      const images = c.frames.map((/** @type {string} */ f) => fs.readFileSync(path.join(OUT3, f)).toString("base64"));
      const res = await fetch(`${BASE}/api/chat`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: MODEL, stream: false, think: false, format: "json", messages: [{ role: "user", content: buildVisionPrompt(c, c.frames), images }], options: { temperature: 0.2, num_ctx: 8192 } }),
        signal: AbortSignal.timeout(15 * 60 * 1000),
      });
      if (!res.ok) throw new Error(`ollama ${res.status}`);
      const j = /** @type {any} */ (await res.json());
      const text = String((j.message && j.message.content) || "");
      per.push({ id: c.id, ms: Date.now() - t1, parsed: parseVision(text, c), raw: text.slice(0, 1500), promptTokens: j.prompt_eval_count || 0, outputTokens: j.eval_count || 0 });
    } catch (e) { per.push({ id: c.id, ms: Date.now() - t1, parsed: null, error: String(e && /** @type {Error} */ (e).message) }); }
    const last = per[per.length - 1];
    log(`#${c.id} ${(last.ms / 1000).toFixed(1)} s score=${last.parsed ? last.parsed.score : "unparsed"} tokens in/out=${last.promptTokens}/${last.outputTokens}`);
    const mean = per.reduce((n, x) => n + x.ms, 0) / per.length;
    if (per.length >= MIN_AFTER_SLOW && mean > SLOW_MS) { stoppedSlow = true; log(`mean ${(mean / 1000).toFixed(0)} s per candidate is over 90 s: stopping after ${per.length}`); break; }
  }
  const wallMs = Date.now() - t0;
  const ok = per.filter((x) => x.parsed);
  const top = [...ok].sort((a, b) => b.parsed.score - a.parsed.score).slice(0, 5).map((x) => ({ id: x.id, ...x.parsed }));
  writeOut3("modo-qwen-vision.json", {
    mode: "qwen-vision", model: MODEL, wallMs, perCandidateMs: Math.round(wallMs / Math.max(1, per.length)), candidatesRun: per.length, stoppedSlow,
    tokens: { prompt: per.reduce((n, x) => n + (x.promptTokens || 0), 0), output: per.reduce((n, x) => n + (x.outputTokens || 0), 0) },
    failed: per.length - ok.length, top, per,
  });
  log(`done wall=${(wallMs / 1000).toFixed(0)} s ok=${ok.length}/${per.length}`);
})().catch((e) => { log(`FAILED ${e && e.message}`); process.exit(1); });
