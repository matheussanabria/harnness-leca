// @ts-check
"use strict";
/**
 * Optional local voices that run in an isolated Python environment (EP-30.19, ADR-024): Piper and Kokoro. The
 * interpreter comes from HARNESS_VOICE_PY (or the default venv folder), the models from HARNESS_VOICE_DIR (or the
 * default folder). Nothing is installed here: when the venv or a model file is missing the voice reports
 * `voice_unavailable` (the adapter then falls back to SAPI). The text travels in an environment variable and the
 * runner is spawned without a shell, with an argument array, a timeout and a cleaned-up temporary file.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { resolveBinary } = require("../../../../tools/lib/video/binaries");

const RUNNER = path.join(__dirname, "synth.py");
const TIMEOUT_MS = 120000;
const MAX_CHARS = 600;
const KOKORO_MODEL = "kokoro-v1.0.int8.onnx";
const KOKORO_VOICES = ["pf_dora", "pm_alex", "pm_santa"];
const PIPER_VOICES = ["faber-medium", "cadu-medium", "jeff-medium", "edresson-low"];
/** Voices each engine accepts; anything else is refused before a process starts. */
const VOICES = { piper: PIPER_VOICES, kokoro: KOKORO_VOICES };
const DEFAULT_VOICE = { piper: "faber-medium", kokoro: "pf_dora" };

/** @typedef {{ env: NodeJS.ProcessEnv, platform: string, home: string, exists: (p: string) => boolean }} Env */
/** @returns {Env} */
const realEnv = () => ({ env: process.env, platform: process.platform, home: os.homedir(), exists: (p) => fs.existsSync(p) });

/** @param {Env} e @returns {string} the isolated tools folder, outside the repository */
function toolsHome(e) {
  return e.platform === "win32" ? path.join(e.env.LOCALAPPDATA || path.join(e.home, "AppData", "Local"), "harness-tools") : path.join(e.home, ".harness-tools");
}
/** @param {Env} e @returns {string} */
const pythonPath = (e) => e.env.HARNESS_VOICE_PY || path.join(toolsHome(e), "voice-venv", e.platform === "win32" ? "Scripts" : "bin", e.platform === "win32" ? "python.exe" : "python");
/** @param {Env} e @returns {string} */
const modelsDir = (e) => e.env.HARNESS_VOICE_DIR || path.join(toolsHome(e), "voices");

/**
 * Is the engine usable for this voice? Looks only at files, never starts Python.
 * @param {string} engine "piper" or "kokoro" @param {string} voice @param {Env} [e]
 * @returns {{ ok: boolean, problem?: string }}
 */
function availability(engine, voice, e = realEnv()) {
  const list = /** @type {Record<string, string[]>} */ (VOICES)[engine];
  if (!list) return { ok: false, problem: `unknown engine "${engine}"` };
  if (!list.includes(voice)) return { ok: false, problem: `unknown ${engine} voice "${voice}" (use ${list.join(", ")})` };
  if (!e.exists(pythonPath(e))) return { ok: false, problem: `Python environment not found at ${pythonPath(e)} (set HARNESS_VOICE_PY)` };
  const dir = modelsDir(e);
  const files = engine === "piper" ? [path.join(dir, "piper", `pt_BR-${voice}.onnx`)] : [path.join(dir, "kokoro", KOKORO_MODEL), path.join(dir, "kokoro", "voices-v1.0.bin")];
  const missing = files.find((f) => !e.exists(f));
  return missing ? { ok: false, problem: `model file not found: ${missing} (set HARNESS_VOICE_DIR)` } : { ok: true };
}

/** @param {typeof execFile} run @param {string} file @param {string[]} args @param {NodeJS.ProcessEnv} env @returns {Promise<void>} */
const exec = (run, file, args, env) => new Promise((resolve, reject) => run(file, args, { timeout: TIMEOUT_MS, windowsHide: true, env }, (err) => (err ? reject(err) : resolve())));

/**
 * @param {{ engine: "piper" | "kokoro", voice?: string, env?: Env, run?: typeof execFile, ffmpeg?: string | null }} opts
 * @param {(code: string, message: string) => Error} fail builds the adapter's error
 * @returns {{ id: string, speak: (text: string, outFile: string) => Promise<void> }}
 */
function createPythonVoice(opts, fail) {
  const voice = opts.voice || DEFAULT_VOICE[opts.engine];
  const e = opts.env || realEnv();
  const run = opts.run || execFile;
  return {
    id: `${opts.engine}:${voice}`,
    async speak(text, outFile) {
      if (typeof text !== "string" || !text.trim() || text.length > MAX_CHARS) throw fail("text_invalid", `The spoken text must have 1 to ${MAX_CHARS} characters.`);
      const a = availability(opts.engine, voice, e);
      if (!a.ok) throw fail("voice_unavailable", `The ${opts.engine} voice is not available: ${a.problem}`);
      const ffmpeg = opts.ffmpeg === undefined ? resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path : opts.ffmpeg;
      if (!ffmpeg) throw fail("voice_unavailable", "ffmpeg is needed to bring the voice to 16 kHz mono and was not found.");
      const raw = `${outFile}.native.wav`;
      try {
        await exec(run, pythonPath(e), ["-I", RUNNER, opts.engine, voice, raw], { ...e.env, HARNESS_VOICE_DIR: modelsDir(e), HARNESS_TTS_TEXT: text });
        await exec(run, ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", outFile], e.env);
      } catch (err) {
        fs.rmSync(outFile, { force: true });
        throw fail("voice_failed", `The ${opts.engine} voice failed: ${/** @type {Error} */ (err).message}`.slice(0, 300));
      } finally {
        fs.rmSync(raw, { force: true });
      }
    },
  };
}

module.exports = { createPythonVoice, availability, MAX_CHARS, pythonPath, modelsDir, VOICES, DEFAULT_VOICE, RUNNER };
