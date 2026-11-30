// @ts-check
"use strict";
/**
 * EP-28.10 round 3, mode V-H (haiku-vision): Claude CLI haiku looks at 4 low-resolution frames per candidate.
 * Sends transcript TEXT, reaction markers and 4 JPEG frames (480 px) of a public live to an external service: only with
 * the person's consent (given 2026-11-30). Never audio, never the video file.
 * How the CLI reads the images: the frames are COPIED into a fresh scratch folder in the OS temp dir (outside the repo),
 * the CLI runs with that folder as cwd, `--tools Read` (the only built-in tool) and `--allowedTools Read`; Read is
 * limited to the working directory by default, nothing else is reachable. The scratch folder is deleted afterwards.
 * Same flags as run-claude.js otherwise (no session, no slash commands, strict empty MCP config). Prompt on stdin.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { OUT3, writeOut3, readJson, buildVisionPrompt, parseVision } = require("./sugestao-r3-common");
const { resolveClaudeBin } = require("../lib/claude-bin");

const MODEL = process.env.SPIKE_CLAUDE_MODEL || "haiku";
const bin = resolveClaudeBin();
if (!bin) { console.error("claude CLI not found (set CLAUDE_BIN)"); process.exit(1); }
const logFile = path.join(OUT3, "haiku-vision.log");
const log = (/** @type {string} */ m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(logFile, l + "\n"); };

/** @param {string} prompt @param {string} cwd @returns {Promise<{ text: string, usage: any }>} */
function ask(prompt, cwd) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--model", MODEL, "--output-format", "json", "--tools", "Read", "--allowedTools", "Read", "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config"];
    const child = spawn(/** @type {string} */ (bin), args, { shell: false, windowsHide: true, cwd, stdio: ["pipe", "pipe", "pipe"] });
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
        resolve({ text: String(j.result || ""), usage: { usage: j.usage || null, totalCostUsd: j.total_cost_usd ?? null, durationMs: j.duration_ms ?? null, turns: j.num_turns ?? null } });
      } catch { reject(new Error(`exit ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    child.stdin.end(prompt);
  });
}

(async () => {
  fs.mkdirSync(OUT3, { recursive: true });
  fs.writeFileSync(logFile, "");
  const { candidates } = readJson(path.join(OUT3, "candidatos.json"));
  const limit = Number(process.env.SPIKE_LIMIT || candidates.length);
  const t0 = Date.now();
  log(`start model=${MODEL} candidates=${Math.min(limit, candidates.length)}`);
  const per = [];
  for (const c of candidates.slice(0, limit)) {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "spike-vision-"));
    const t1 = Date.now();
    try {
      for (const f of c.frames) fs.copyFileSync(path.join(OUT3, f), path.join(scratch, f));
      const r = await ask(buildVisionPrompt(c, c.frames), scratch);
      const v = parseVision(r.text, c);
      per.push({ id: c.id, ms: Date.now() - t1, parsed: v, raw: r.text.slice(0, 1500), usage: r.usage });
      log(`#${c.id} ${((Date.now() - t1) / 1000).toFixed(1)} s score=${v ? v.score : "unparsed"} cost=${r.usage.totalCostUsd} turns=${r.usage.turns}`);
    } catch (e) {
      per.push({ id: c.id, ms: Date.now() - t1, parsed: null, error: String(e && /** @type {Error} */ (e).message) });
      log(`#${c.id} FAILED ${e && /** @type {Error} */ (e).message}`);
    } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  }
  const wallMs = Date.now() - t0;
  const u = (/** @type {any} */ x, /** @type {string} */ k) => (x.usage && x.usage.usage && x.usage.usage[k]) || 0;
  const sum = (/** @type {string} */ k) => per.reduce((n, x) => n + u(x, k), 0);
  const costs = per.map((x) => x.usage && x.usage.totalCostUsd).filter((c) => typeof c === "number");
  const ok = per.filter((x) => x.parsed);
  const top = [...ok].sort((a, b) => b.parsed.score - a.parsed.score).slice(0, 5).map((x) => ({ id: x.id, ...x.parsed }));
  writeOut3("modo-haiku-vision.json", {
    mode: "haiku-vision", model: MODEL, wallMs, perCandidateMs: Math.round(wallMs / Math.max(1, per.length)),
    tokens: { input: sum("input_tokens"), output: sum("output_tokens"), cacheCreation: sum("cache_creation_input_tokens"), cacheRead: sum("cache_read_input_tokens") },
    reportedCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null, costNote: "reported by the CLI itself",
    failed: per.length - ok.length, top, per,
  });
  log(`done wall=${(wallMs / 1000).toFixed(0)} s ok=${ok.length}/${per.length}`);
})().catch((e) => { log(`FAILED ${e && e.message}`); process.exit(1); });
