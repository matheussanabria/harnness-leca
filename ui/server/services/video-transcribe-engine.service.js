// @ts-check
"use strict";
/**
 * Transcription engine behind a small interface (EP-27.04, ADR-021):
 *   { name: string, remote: boolean, run({ audioFile, model, language, vad, allowDownload, signal, onEvent }): Promise<void> }
 * The worker engine runs a local program that prints one JSON object per line (see tools/lib/video/transcribe_worker.py):
 * `info`, `segment` (with words), `done` or `error`. It is spawned with an argument vector and no shell, never touches
 * the network from here, and is stopped through the AbortSignal.
 */
const path = require("path");
const readline = require("readline");
const { spawn } = require("child_process");
const { resolveWhisper } = require("../../../tools/lib/video/binaries");

const MODELS = new Set(["tiny", "base", "small", "medium", "large-v3"]);
// Provisional: `base` until the real-speech measurements of EP-27.00 are done (see the report and ADR-021).
const DEFAULT_MODEL = "base";
const WORKER_SCRIPT = path.join(__dirname, "..", "..", "..", "tools", "lib", "video", "transcribe_worker.py");

class EngineError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * One stdout line of a worker. Library noise that is not JSON, or an unknown type, is ignored.
 * @param {string} line @returns {{ type: string, [key: string]: any } | null}
 */
function parseWorkerLine(line) {
  const text = String(line || "").trim();
  if (!text.startsWith("{")) return null;
  try {
    const obj = JSON.parse(text);
    return obj && ["info", "segment", "window", "done", "error"].includes(obj.type) ? obj : null;
  } catch {
    return null;
  }
}

/**
 * @param {{ file: string, args?: string[], name?: string }} command program and the arguments that come before ours
 * @returns {{ name: string, remote: boolean, run: (opts: any) => Promise<void> }}
 */
function createWorkerEngine(command) {
  return {
    name: command.name || "worker",
    remote: false,
    run({ audioFile, model, language, vad = true, allowDownload = false, resumeFrom = 0, signal, onEvent }) {
      return new Promise((resolve, reject) => {
        // Checked before spawning: a child nobody listens to would crash the process if it failed to start.
        if (signal?.aborted) { reject(new EngineError("cancelled", "Transcricao cancelada.")); return; }
        const args = [...(command.args || []), "--audio", audioFile, "--model", model, "--language", language, ...(vad ? [] : ["--no-vad"]), ...(allowDownload ? ["--allow-download"] : []), ...(resumeFrom > 0 ? ["--resume-from", String(resumeFrom)] : [])];
        const child = spawn(command.file, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
        let done = false;
        let failure = "";
        let stderr = "";
        let settled = false;
        const finish = (/** @type {Error | null} */ err) => { if (!settled) { settled = true; signal?.removeEventListener("abort", onAbort); err ? reject(err) : resolve(); } };
        const onAbort = () => { child.kill(); finish(new EngineError("cancelled", "Transcricao cancelada.")); };
        signal?.addEventListener("abort", onAbort, { once: true });
        child.stderr.on("data", (d) => { if (stderr.length < 8192) stderr += d; });
        readline.createInterface({ input: child.stdout }).on("line", (line) => {
          const event = parseWorkerLine(line);
          if (!event) return;
          if (event.type === "done") done = true;
          else if (event.type === "error") failure = String(event.message || "erro no motor");
          else {
            // An error thrown by the caller (disk full, for instance) must reject the job, not crash the process.
            try { onEvent?.(event); } catch (err) { child.kill(); finish(/** @type {Error} */ (err)); }
          }
        });
        child.on("error", (err) => finish(new EngineError("engine_failed", `Nao foi possivel iniciar o motor: ${err.message}`.slice(0, 300))));
        child.on("close", (code) => {
          if (code === 0 && done) return finish(null);
          const lastLine = stderr.trim().split(/\r?\n/).filter(Boolean).pop() || "";
          finish(new EngineError("engine_failed", (failure || lastLine || `o motor terminou com codigo ${code}`).slice(0, 300)));
        });
      });
    },
  };
}

/**
 * The local engine of this machine: HARNESS_WHISPER_CMD (an executable that follows the line protocol) or the isolated
 * faster-whisper environment. Returns null when none is available (the doctor explains how to fix it).
 * @param {import("../../../tools/lib/video/binaries").Deps} [deps]
 */
function resolveLocalEngine(deps) {
  const found = deps ? resolveWhisper(deps) : resolveWhisper();
  if (!found.found || !found.path) return null;
  return found.engine === "custom"
    ? createWorkerEngine({ file: found.path, name: "custom" })
    : createWorkerEngine({ file: found.path, args: [WORKER_SCRIPT], name: found.engine || "faster-whisper" });
}

module.exports = { createWorkerEngine, resolveLocalEngine, parseWorkerLine, EngineError, MODELS, DEFAULT_MODEL, WORKER_SCRIPT };
