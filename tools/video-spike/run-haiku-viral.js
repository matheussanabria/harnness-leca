// @ts-check
"use strict";
/**
 * EP-28.10 round 2, mode R2-C (haiku-viral): Claude CLI haiku, text only, virality prompt + reaction markers.
 * Same privacy flags as run-claude.js: scratch cwd outside the repo, no tools, no session, no MCP, prompt on stdin.
 * Sends transcript TEXT and reaction markers to an external service; run only with the person's consent.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { loadInput } = require("./sugestao-common");
const { OUT2, writeOut2, loadReactions } = require("./sugestao-r2-common");
const { buildChunksV2, suggestViral } = require("./sugestao-viral");
const { resolveClaudeBin } = require("../lib/claude-bin");

const MODEL = process.env.SPIKE_CLAUDE_MODEL || "haiku";
const scratch = path.join(os.tmpdir(), "spike-sugestao-claude");
fs.mkdirSync(scratch, { recursive: true });
fs.mkdirSync(OUT2, { recursive: true });
const logFile = path.join(OUT2, "haiku-viral.log");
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
        resolve({ text: String(j.result || ""), usage: { usage: j.usage || null, totalCostUsd: j.total_cost_usd ?? null, durationMs: j.duration_ms ?? null } });
      } catch { reject(new Error(`exit ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    child.stdin.end(prompt);
  });
}

(async () => {
  fs.writeFileSync(logFile, "");
  const input = loadInput();
  const { events } = loadReactions();
  const nf = path.join(OUT2, "nvad.json");
  const nvad = fs.existsSync(nf) ? JSON.parse(fs.readFileSync(nf, "utf8")).results : [];
  const chunks = buildChunksV2(input.sentences, events, nvad, input.durationMs);
  log(`start model=${MODEL} chunks=${chunks.length} nvadWindows=${nvad.length}`);
  const t0 = Date.now();
  const r = await suggestViral(chunks, input.durationMs, ask, log);
  const wallMs = Date.now() - t0;
  const u = (x, k) => (x.usage && x.usage.usage && x.usage.usage[k]) || 0;
  const sum = (k) => r.raw.reduce((n, x) => n + u(x, k), 0);
  const costs = r.raw.map((x) => x.usage && x.usage.totalCostUsd).filter((c) => typeof c === "number");
  const failed = r.raw.filter((x) => x.usage && x.usage.error).length;
  writeOut2("modo-haiku-viral.json", {
    mode: "haiku-viral", model: MODEL, clips: r.clips, wallMs,
    tokens: { input: sum("input_tokens"), output: sum("output_tokens"), cacheCreation: sum("cache_creation_input_tokens"), cacheRead: sum("cache_read_input_tokens") },
    reportedCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null, costNote: "reported by the CLI itself",
    chunks: r.chunks, candidates: r.candidates, failedChunks: failed, nvadWindows: nvad.length, allCandidates: r.all, raw: r.raw,
  });
  log(`done wall=${(wallMs / 1000).toFixed(0)} s clips=${r.clips.length} candidates=${r.candidates} failed=${failed}`);
})().catch((e) => { log(`FAILED ${e && e.message}`); process.exit(1); });
