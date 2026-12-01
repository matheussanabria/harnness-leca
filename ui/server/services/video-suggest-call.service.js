// @ts-check
"use strict";
/**
 * One call to a suggestion engine (EP-28.03). Only `{ engine, model, prompt }` (text with times) reaches a runner:
 * audio, video and frames never do. Claude runs as a bare CLI call (no tools, no session, no slash commands, no MCP,
 * scratch working directory in the OS temp dir, as in the spike's `run-claude.js`); Ollama runs through
 * `generateStructured` with `think: false`. Each call has a time limit (5 min) and ends with `engine_timeout`.
 * The runner is injectable, so tests never call a real model.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const CALL_TIMEOUT_MS = 5 * 60 * 1000;
const SCRATCH = path.join(os.tmpdir(), "harness-video-suggest");

/** @typedef {{ engine: string, model: string, prompt: string }} CallInput */
/** @typedef {(input: CallInput, signal: AbortSignal) => Promise<{ text: string }>} Runner */

/** @param {string} code @param {string} message */
const coded = (code, message) => Object.assign(new Error(message), { code });

/** @type {Runner} */
function runClaude({ model, prompt }, signal) {
  return new Promise((resolve, reject) => {
    const bin = require("../../../tools/lib/claude-bin").resolveClaudeBin();
    if (!bin) return reject(coded("engine_unavailable", "O Claude Code nao foi encontrado neste computador."));
    fs.mkdirSync(SCRATCH, { recursive: true });
    const args = ["-p", "--model", model, "--output-format", "json", "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config"];
    const child = spawn(bin, args, { shell: false, windowsHide: true, cwd: SCRATCH, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const stop = () => child.kill();
    signal.addEventListener("abort", stop, { once: true });
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => { signal.removeEventListener("abort", stop); reject(e); });
    child.on("close", (code) => {
      signal.removeEventListener("abort", stop);
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(coded("engine_failed", `O Claude recusou o pedido: ${String(j.result || "erro").slice(0, 200)}`));
        resolve({ text: String(j.result || "") });
      } catch { reject(coded("engine_failed", `O Claude terminou com erro (${code}): ${(err || out).slice(0, 200)}`)); }
    });
    child.stdin.on("error", () => { /* the process ended before reading the prompt: close reports it */ });
    child.stdin.end(prompt);
  });
}

/** @type {Runner} */
async function runOllama({ model, prompt }, signal) {
  const { generateStructured } = require("../../../tools/lib/runtime/ollama-client");
  const r = await generateStructured({ prompt, model, temperature: 0.1, numPredict: 1500, numCtx: 16384, think: false, signal });
  return { text: r.raw };
}

/** @type {Record<string, Runner>} */
const RUNNERS = { claude: runClaude, ollama: runOllama };

/**
 * Calls the engine once. Rejects with `engine_timeout` after `timeoutMs` (the runner is aborted), with `cancelled` when
 * `signal` aborts, and with the runner's own coded error otherwise (`engine_failed`).
 * @param {CallInput} input @param {{ signal?: AbortSignal, timeoutMs?: number, runner?: Runner }} [opts] @returns {Promise<{ text: string }>}
 */
function callEngine({ engine, model, prompt }, { signal, timeoutMs = CALL_TIMEOUT_MS, runner } = {}) {
  const run = runner || RUNNERS[engine];
  if (!run) return Promise.reject(coded("engine_unavailable", "Este motor ainda nao pode sugerir recortes."));
  const ctl = new AbortController();
  return new Promise((resolve, reject) => {
    const onOuter = () => { ctl.abort(); reject(coded("cancelled", "Cancelado.")); };
    const timer = setTimeout(() => { ctl.abort(); reject(coded("engine_timeout", "O motor passou de 5 minutos sem responder. Tente com outro modelo.")); }, timeoutMs);
    timer.unref?.();
    if (signal?.aborted) { clearTimeout(timer); return onOuter(); }
    signal?.addEventListener("abort", onOuter, { once: true });
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", onOuter); };
    // The payload is rebuilt here: nothing but text with times can travel.
    Promise.resolve().then(() => run({ engine, model, prompt }, ctl.signal)).then(
      (r) => { done(); resolve({ text: String(r?.text ?? "") }); },
      (e) => { done(); reject(typeof e?.code === "string" && /^[a-z_]+$/.test(e.code) ? e : coded("engine_failed", `O motor falhou: ${String(e?.message || e).slice(0, 200)}`)); },
    );
  });
}

module.exports = { callEngine, CALL_TIMEOUT_MS };
