// @ts-check
"use strict";
/**
 * EP-28.10 spike, mode C: Claude CLI with model haiku, text only (timestamps + words), same prompt as mode B.
 * Runs from a scratch folder OUTSIDE the repo so no project hooks or CLAUDE.md load; no tools; prompt on stdin.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { OUT, loadInput, writeOut } = require("./sugestao-common");
const { suggestByModel } = require("./sugestao-llm");
const { resolveClaudeBin } = require("../lib/claude-bin");

const MODEL = process.env.SPIKE_CLAUDE_MODEL || "haiku";
const scratch = path.join(os.tmpdir(), "spike-sugestao-claude");
fs.mkdirSync(scratch, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
const logFile = path.join(OUT, "claude.log");
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(logFile, l + "\n"); };
const bin = resolveClaudeBin();
if (!bin) { console.error("claude CLI not found (set CLAUDE_BIN)"); process.exit(1); }

/** @param {string} prompt @returns {Promise<{ text: string, usage: any }>} */
function ask(prompt) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--model", MODEL, "--output-format", "json", "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config"];
    const child = spawn(bin, args, { shell: false, windowsHide: true, cwd: scratch, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("timeout 5 min")); }, 5 * 60 * 1000);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(new Error(String(j.result || "cli error").slice(0, 300)));
        resolve({ text: String(j.result || ""), usage: { usage: j.usage || null, totalCostUsd: j.total_cost_usd ?? null, durationMs: j.duration_ms ?? null, modelUsage: j.modelUsage || null } });
      } catch { reject(new Error(`exit ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    child.stdin.end(prompt);
  });
}

(async () => {
  fs.writeFileSync(logFile, "");
  const input = loadInput();
  const t0 = Date.now();
  let peak = process.memoryUsage().rss;
  const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 1000);
  log(`start model=${MODEL}`);
  const r = await suggestByModel(input.sentences, input.durationMs, ask, log);
  clearInterval(timer);
  const wallMs = Date.now() - t0;
  const u = (x, k) => (x.usage && x.usage.usage && x.usage.usage[k]) || 0;
  const tokens = {
    input: r.raw.reduce((n, x) => n + u(x, "input_tokens"), 0),
    output: r.raw.reduce((n, x) => n + u(x, "output_tokens"), 0),
    cacheCreation: r.raw.reduce((n, x) => n + u(x, "cache_creation_input_tokens"), 0),
    cacheRead: r.raw.reduce((n, x) => n + u(x, "cache_read_input_tokens"), 0),
  };
  const costs = r.raw.map((x) => x.usage && x.usage.totalCostUsd).filter((c) => typeof c === "number");
  const failed = r.raw.filter((x) => x.usage && x.usage.error).length;
  const hours = input.durationMs / 3600000;
  writeOut("modo-external.json", {
    mode: "external", model: MODEL, clips: r.clips, wallMs, wallPerHourMs: Math.round(wallMs / hours),
    memory: { nodeClientPeakRssMb: Math.round(peak / 1048576), note: "the model runs remotely; only the local Node client is measured" },
    tokens, reportedCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null, costNote: "reported by the CLI itself; official pricing page still to be consulted",
    chunks: r.chunks, candidates: r.candidates, failedChunks: failed, raw: r.raw,
  });
  log(`done wall=${(wallMs / 1000).toFixed(0)} s clips=${r.clips.length} candidates=${r.candidates} failed=${failed}`);
})().catch((e) => { log(`FAILED ${e && e.message}`); process.exit(1); });
