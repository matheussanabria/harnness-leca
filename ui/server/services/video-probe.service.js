// @ts-check
"use strict";
/**
 * Media probe of a recorded video (EP-27.03, ADR-021): runs ffprobe with an argument vector and no shell, describes the
 * file, refuses what is over the limits and writes `trabalho/sonda.json`. The runner is injected so the rules are
 * tested without ffprobe; the real one is `spawn` with a timeout and a cap on the output.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { describeProbe } = require("./video-probe-describe.service");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { resolveInside } = require("../../../tools/lib/video/paths");

const { sourceLimits, logSourceWarningsOnce, CEILING_SOURCE_SECONDS } = require("../../../tools/lib/video/source-limits");

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024 * 1024;
const ABSOLUTE_SOURCE_MS = CEILING_SOURCE_SECONDS * 1000;
const MB = 1024 * 1024;
/** @param {number} ms */
const hours = (ms) => (ms / 3600000).toFixed(1).replace(".", ",");
const TIMEOUT_MS = 60000;
const MAX_OUTPUT = 20 * 1024 * 1024;

class ProbeError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * @param {string} file @param {string[]} args @param {{ timeoutMs?: number, signal?: AbortSignal }} [options]
 * @returns {Promise<{ code: number | null, stdout: string, stderr: string, timedOut: boolean }>}
 */
function runProgram(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, options.timeoutMs || TIMEOUT_MS);
    const onAbort = () => child.kill();
    if (options.signal?.aborted) onAbort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    child.on("close", () => options.signal?.removeEventListener("abort", onAbort));
    child.stdout.on("data", (d) => { if (stdout.length < MAX_OUTPUT) stdout += d; });
    child.stderr.on("data", (d) => { if (stderr.length < 65536) stderr += d; });
    child.on("error", (err) => { clearTimeout(timer); reject(err); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut }); });
  });
}

/**
 * Refuses a source that is too big or too long (EP-28.07). Defaults come from `sourceLimits()`; an explicit limit
 * overrides them, but a duration above the 12 h ceiling is always refused.
 * @param {{ sizeBytes: number | null, durationMs: number }} probe
 * @param {{ maxBytes?: number, maxDurationMs?: number }} [limits]
 */
function checkLimits(probe, limits = {}) {
  const configured = sourceLimits();
  logSourceWarningsOnce(configured.warnings);
  const maxBytes = limits.maxBytes ?? configured.maxBytes;
  const maxDurationMs = Math.min(limits.maxDurationMs ?? configured.maxDurationMs, ABSOLUTE_SOURCE_MS);
  if (probe.sizeBytes !== null && probe.sizeBytes > maxBytes) {
    throw new ProbeError("too_large", `O arquivo tem ${Math.ceil(probe.sizeBytes / MB)} MB; o limite da fonte e ${Math.floor(maxBytes / MB)} MB (HARNESS_VIDEO_MAX_SOURCE_MB).`);
  }
  if (probe.durationMs > maxDurationMs) {
    throw new ProbeError("too_long", `O video tem ${hours(probe.durationMs)} h; o limite da fonte e ${hours(maxDurationMs)} h (HARNESS_VIDEO_MAX_SOURCE_S, maximo ${CEILING_SOURCE_SECONDS / 3600} h).`);
  }
}

/**
 * @param {string} file absolute path of the media file
 * @param {{ ffprobe?: string, run?: typeof runProgram, limits?: { maxBytes?: number, maxDurationMs?: number } }} [options]
 * @returns {Promise<{ probe: Record<string, any>, warnings: { code: string, message: string }[] }>}
 */
async function probeFile(file, options = {}) {
  let stat;
  try { stat = fs.statSync(file); } catch { throw new ProbeError("file_not_found", "Arquivo nao encontrado."); }
  if (!stat.isFile()) throw new ProbeError("file_not_found", "O caminho nao e um arquivo.");
  const bin = options.ffprobe || (resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path);
  if (!bin) throw new ProbeError("ffprobe_missing", "ffprobe nao encontrado. Rode: node tools/video-doctor.js");
  const run = options.run || runProgram;
  let result;
  try {
    // `-i` keeps a file name that starts with "-" from being read as an option.
    result = await run(bin, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", "-i", file], { timeoutMs: TIMEOUT_MS });
  } catch (err) {
    throw new ProbeError("ffprobe_failed", `Nao foi possivel executar o ffprobe: ${String(/** @type {Error} */ (err).message).slice(0, 200)}`);
  }
  if (result.timedOut) throw new ProbeError("probe_timeout", "O ffprobe demorou demais e foi interrompido.");
  if (result.code !== 0) throw new ProbeError("not_media", `O arquivo nao parece um video valido: ${result.stderr.trim().split(/\r?\n/)[0] || "ffprobe falhou"}`.slice(0, 300));
  let raw;
  try { raw = JSON.parse(result.stdout); } catch { throw new ProbeError("invalid_probe_output", "A saida do ffprobe nao e JSON valido."); }
  const described = describeProbe(raw, { sizeBytes: stat.size });
  if (!described.ok) throw new ProbeError(described.code, described.message);
  checkLimits(/** @type {any} */ (described.probe), options.limits);
  return { probe: described.probe, warnings: described.warnings };
}

/**
 * Probes `<video folder>/<relative>` and writes `trabalho/sonda.json` atomically.
 * @param {string} dir absolute folder of the video @param {string} relative e.g. "bruto/gravacao.mp4"
 * @param {Parameters<typeof probeFile>[1]} [options]
 */
async function probeVideo(dir, relative, options = {}) {
  const file = resolveInside(dir, relative);
  const result = await probeFile(file, options);
  const out = resolveInside(dir, "trabalho/sonda.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = `${out}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ ...result.probe, source: relative, warnings: result.warnings }, null, 2)}\n`);
  fs.renameSync(tmp, out);
  return { ...result, file: out };
}

module.exports = { probeFile, probeVideo, checkLimits, runProgram, ProbeError, DEFAULT_MAX_BYTES };
