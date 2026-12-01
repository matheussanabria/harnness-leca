// @ts-check
"use strict";
/**
 * EP-28.12 spike: shared pieces of the model comparison. Same live, same product prompt and same selection rules for
 * every model; only the model changes. Outputs go to `trabalho/spike-sugestao/modelos/` (local data, not tracked).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { OUT, WORK, loadInput, readJson } = require("./sugestao-common");
const { resolveClaudeBin } = require("../lib/claude-bin");
const { askDetailed } = require("../lib/llm");

const OUT_MODELS = path.join(OUT, "modelos");
const TIMEOUT_MS = 5 * 60 * 1000;
/** Clips kept per model, fixed before the blind review. */
const TOP = 3;

/** @param {string} spec `claude:<model>` or `opencode:<provider/model>` */
function parseSpec(spec) {
  const i = spec.indexOf(":");
  const engine = spec.slice(0, i), model = spec.slice(i + 1);
  if (!["claude", "opencode"].includes(engine) || !model) throw new Error(`invalid model spec "${spec}" (claude:<model> or opencode:<provider/model>)`);
  return { engine, model, slug: spec.replace(/[^A-Za-z0-9.-]+/g, "-") };
}

/** Words, duration and the strong-reaction markers the product cached for this live. */
function loadModelInput() {
  const { words, sentences, durationMs } = loadInput();
  const file = path.join(WORK, "reacoes.json");
  const cached = fs.existsSync(file) ? readJson(file) : null;
  const markers = cached?.markers || cached?.reactions?.markers || [];
  return { words, sentences, durationMs, markers };
}

/**
 * Claude CLI call: scratch cwd outside the repo, no session, no slash commands, no MCP, prompt on stdin.
 * Tools are off unless `readFrames` (then only Read, limited to `cwd`).
 * @param {string} prompt @param {{ model: string, cwd?: string, readFrames?: boolean }} opts
 * @returns {Promise<{ text: string, costUsd: number | null }>}
 */
function askClaudeCli(prompt, { model, cwd, readFrames = false }) {
  const bin = resolveClaudeBin();
  if (!bin) return Promise.reject(new Error("claude CLI not found (set CLAUDE_BIN)"));
  const dir = cwd || path.join(os.tmpdir(), "spike-modelos-claude");
  fs.mkdirSync(dir, { recursive: true });
  const tools = readFrames ? ["--tools", "Read", "--allowedTools", "Read"] : ["--tools", ""];
  const args = ["-p", "--model", model, "--output-format", "json", ...tools, "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config"];
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { shell: false, windowsHide: true, cwd: dir, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("timeout 5 min")); }, TIMEOUT_MS);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(new Error(String(j.result || "cli error").slice(0, 300)));
        resolve({ text: String(j.result || ""), costUsd: j.total_cost_usd ?? null });
      } catch { reject(new Error(`exit ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    child.stdin.on("error", () => { /* close reports it */ });
    child.stdin.end(prompt);
  });
}

/**
 * One text-only question. OpenCode models outside the free tier use the person's keys and may cost money.
 * @param {{ engine: string, model: string }} spec @param {string} prompt
 * @returns {Promise<{ text: string, costUsd: number | null }>}
 */
async function askModel({ engine, model }, prompt) {
  if (engine === "claude") return askClaudeCli(prompt, { model });
  const r = askDetailed({ engine: "opencode", model, prompt, allowPaid: true });
  return { text: r.text, costUsd: r.usage ? r.usage.cost : null };
}

/** @param {string} name @param {any} data */
function writeModels(name, data) {
  fs.mkdirSync(OUT_MODELS, { recursive: true });
  fs.writeFileSync(path.join(OUT_MODELS, name), JSON.stringify(data, null, 2), "utf8");
}

/** A text model that did not answer the whole live cannot be compared with the others: it stays out of the review. */
const isComplete = (/** @type {any} */ r) => r.arm !== "texto" || r.answered === r.chunks;

/** Every `texto-*.json` and `frames-*.json` result written so far. @param {RegExp} [pattern] */
function readResults(pattern = /^(texto|frames)-.*\.json$/) {
  if (!fs.existsSync(OUT_MODELS)) return [];
  return fs.readdirSync(OUT_MODELS).filter((f) => pattern.test(f)).sort().map((f) => readJson(path.join(OUT_MODELS, f)));
}

module.exports = { OUT_MODELS, TOP, parseSpec, loadModelInput, askClaudeCli, askModel, writeModels, readResults, isComplete };
