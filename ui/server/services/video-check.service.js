// @ts-check
"use strict";
/**
 * Automatic check of a finished video (EP-27.08, ADR-021): probe, contact sheet, loudness, frozen frames and caption
 * boxes, written as `saida/conferencia[-n].md` and `.json`. The json carries the SHA-256 of the video, so an approval
 * (27.09) refers to exactly the file that was checked.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { probeVideo, runProgram } = require("./video-probe.service");
const rules = require("./video-check-rules.service");
const { layerHash } = require("./video-render-files.service");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { resolveInside } = require("../../../tools/lib/video/paths");

// saida/final.mp4, or one folder deeper for a batch clip: saida/recortes/<folder>/final.mp4 (EP-28.05).
const OUTPUT_RE = /^(saida(?:\/recortes\/[\w-]{1,90})?)\/final(-\d{1,5})?\.mp4$/;
const TIMEOUT_MS = 15 * 60 * 1000;
const SHEET = { columns: 4, rows: 3, width: 270, height: 480 };
const FREEZE_SECONDS = 2;

class CheckError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** SHA-256 read in chunks: the video may be large. @param {string} file */
function hashFile(file) {
  const hash = crypto.createHash("sha256");
  const buffer = Buffer.alloc(1024 * 1024);
  const handle = fs.openSync(file, "r");
  try {
    for (let n = fs.readSync(handle, buffer); n > 0; n = fs.readSync(handle, buffer)) hash.update(buffer.subarray(0, n));
  } finally {
    fs.closeSync(handle);
  }
  return hash.digest("hex");
}

/** Names of the files written for one output. @param {string} output e.g. "saida/final-2.mp4" */
function reportNames(output) {
  const m = OUTPUT_RE.exec(output);
  if (!m) throw new CheckError("invalid_output", "Informe um video de saida, por exemplo saida/final.mp4.");
  const [, base, n = ""] = m;
  return { markdown: `${base}/conferencia${n}.md`, json: `${base}/conferencia${n}.json`, sheet: `${base}/folha-contato${n}.jpg` };
}

/** @param {string} ffmpeg @param {string[]} args @param {typeof runProgram} run */
async function ffmpegOutput(ffmpeg, args, run) {
  const result = await run(ffmpeg, ["-v", "error", "-nostats", ...args], { timeoutMs: TIMEOUT_MS });
  if (result.timedOut || result.code !== 0) throw new CheckError("check_failed", `O ffmpeg falhou na conferencia: ${result.stderr.trim().split(/\r?\n/)[0] || "tempo esgotado"}`.slice(0, 300));
  return result.stdout;
}

/**
 * Pixel box of every caption image, from its alpha channel. Null when the layer on disk is not the one of this output.
 * @param {string} dir @param {string} ffmpeg @param {typeof runProgram} run
 */
async function captionBoxes(dir, ffmpeg, run) {
  const statesFile = resolveInside(dir, "trabalho/legenda/estados.json");
  if (!fs.existsSync(statesFile)) return null;
  const items = JSON.parse(fs.readFileSync(statesFile, "utf8")).items || [];
  const images = [...new Set(items.map((/** @type {any} */ i) => i.image).filter((/** @type {any} */ n) => typeof n === "string" && /^\d{5}\.png$/.test(n)))];
  /** @type {import("./video-check-rules.service").Box[]} */ const boxes = [];
  for (const image of /** @type {string[]} */ (images)) {
    const out = await ffmpegOutput(ffmpeg, ["-i", resolveInside(dir, `trabalho/legenda/${image}`), "-vf", "alphaextract,bbox,metadata=mode=print:file=-", "-f", "null", "-"], run);
    const [x1, x2, y1, y2] = ["x1", "x2", "y1", "y2"].map((k) => rules.metadataValues(out, `lavfi.bbox.${k}`)[0]);
    if (x1 !== undefined) boxes.push({ image, x1, x2, y1, y2 });
  }
  return boxes;
}

/**
 * @param {string} dir absolute folder of the video
 * @param {{ output?: string, ffmpeg?: string, ffprobe?: string, run?: typeof runProgram, signal?: AbortSignal }} [options]
 *   without `output`, the last render (trabalho/render.json) is checked
 */
async function checkVideo(dir, options = {}) {
  const base = options.run || runProgram;
  /** @type {typeof runProgram} */
  const run = (file, args, opts) => {
    if (options.signal?.aborted) throw new CheckError("cancelled", "Conferencia cancelada.");
    return base(file, args, { ...opts, signal: options.signal });
  };
  const renderFile = resolveInside(dir, "trabalho/render.json");
  /** @type {any} */ const render = fs.existsSync(renderFile) ? JSON.parse(fs.readFileSync(renderFile, "utf8")) : null;
  const output = options.output || render?.output;
  if (!output) throw new CheckError("no_output", "Nenhum video renderizado para conferir.");
  const names = reportNames(output);
  const file = resolveInside(dir, output);
  if (!fs.existsSync(file)) throw new CheckError("file_not_found", "Video de saida nao encontrado.");
  const ffmpeg = options.ffmpeg || resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
  if (!ffmpeg) throw new CheckError("ffmpeg_missing", "ffmpeg nao encontrado. Rode: node tools/video-doctor.js");

  const { probe } = await probeVideo(dir, output, { ffprobe: options.ffprobe });
  const isLast = render?.output === output;
  /** @type {import("./video-check-rules.service").Item[]} */ const items = [];
  items.push(isLast ? rules.checkDuration(/** @type {any} */ (probe), render.durationMs)
    : { id: "duracao", status: "warn", message: `Duracao de ${(probe.durationMs / 1000).toFixed(1)} s; sem referencia para comparar.` });
  items.push(rules.checkRatio(/** @type {any} */ (probe), render?.size));

  let lufs = null;
  if (probe.hasAudio) {
    const out = await ffmpegOutput(ffmpeg, ["-i", file, "-vn", "-af", "ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.I:file=-", "-f", "null", "-"], run);
    lufs = rules.metadataValues(out, "lavfi.r128.I").pop() ?? null;
  }
  items.push(rules.checkLoudness(lufs));

  const frozen = await ffmpegOutput(ffmpeg, ["-i", file, "-an", "-vf", `freezedetect=n=-60dB:d=${FREEZE_SECONDS},metadata=mode=print:file=-`, "-f", "null", "-"], run);
  const starts = rules.metadataValues(frozen, "lavfi.freezedetect.freeze_start");
  const lengths = rules.metadataValues(frozen, "lavfi.freezedetect.freeze_duration");
  // A freeze still open at the end of the video has a start and no duration.
  items.push(rules.checkFreezes(starts.map((s, i) => ({ startMs: s * 1000, durationMs: lengths[i] === undefined ? probe.durationMs - s * 1000 : lengths[i] * 1000 }))));

  // A later render that did not finish may have replaced the layer on disk.
  const sameLayer = () => Boolean(render.captionsHash) && render.captionsHash === layerHash(resolveInside(dir, "trabalho/legenda"));
  const boxes = !isLast || render.captions === undefined ? null : !render.captions ? [] : sameLayer() ? await captionBoxes(dir, ffmpeg, run) : null;
  items.push(rules.checkCaptionBoxes(boxes, { width: probe.width, height: probe.height }));

  const frames = Math.max(1, Math.floor((probe.durationMs / 1000) * (probe.fps || 30)));
  const step = Math.max(1, Math.floor(frames / (SHEET.columns * SHEET.rows)));
  const sheet = resolveInside(dir, names.sheet);
  await ffmpegOutput(ffmpeg, ["-y", "-i", file, "-an", "-vf", `select='not(mod(n\\,${step}))',scale=${SHEET.width}:${SHEET.height},tile=${SHEET.columns}x${SHEET.rows}`, "-frames:v", "1", "-update", "1", sheet], run);

  const report = {
    schema: "video-check@1", output, sha256: hashFile(file), status: rules.overallStatus(items), items,
    sheet: path.posix.basename(names.sheet), checkedAt: new Date().toISOString(),
  };
  fs.writeFileSync(resolveInside(dir, names.json), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(resolveInside(dir, names.markdown), rules.toMarkdown(report));
  return { ...report, report: names.markdown, sheetPath: names.sheet };
}

/**
 * The check that follows a render. A check that cannot run never throws away the finished video: it is reported as
 * `error`, and an unchecked video cannot be approved.
 * @param {string} dir @param {string} output @param {Parameters<typeof checkVideo>[1]} [options]
 */
async function checkAfterRender(dir, output, options = {}) {
  try {
    const r = await checkVideo(dir, { ...options, output });
    return { status: r.status, report: r.report, sheet: r.sheetPath, problems: r.items.filter((i) => i.status !== "ok") };
  } catch (err) {
    if (options.signal?.aborted) throw err;
    const message = String(/** @type {Error} */ (err).message || err).split(dir).join("").slice(0, 300);
    return { status: "error", report: null, sheet: null, problems: [{ id: "conferencia", status: "fail", message }] };
  }
}

module.exports = { checkVideo, checkAfterRender, captionBoxes, reportNames, hashFile, CheckError };
