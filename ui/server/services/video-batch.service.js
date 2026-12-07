// @ts-check
"use strict";
/**
 * Batch of clips from one source (EP-28.05): the state file `trabalho/lote.json` (contract `video-batch@1`), the
 * plan made from the approved clip list and the request of one clip. The runner is in video-batch-job.service.js.
 * Writes are atomic (temp file and rename): the panel polls the file while the runner updates it.
 */
const fs = require("fs");
const path = require("path");
const { readClips, ClipsError } = require("./video-clips.service");
const { targetFor, isVertical } = require("./video-targets");
const { splitUnit } = require("./video-platform-split.service");
const { readWords } = require("./video-panel-state.service");
const { resolveInside } = require("../../../tools/lib/video/paths");

const SCHEMA = "video-batch@1";
const DEFAULT_STYLE = "band"; // the most legible caption preset (video-captions-style.js)
const SLUG_MAX = 40;
const BATCH_DIR = "saida/recortes";

/**
 * @typedef {{ clipId: string, parentId?: string, title: string, target: string, folder: string, status: "queued" | "running" | "done" | "error" | "cancelled",
 *   output: string | null, check: { status: string, report: string | null, sheet: string | null, problems: unknown[] } | null,
 *   error: string | null, code: string | null, durationMs: number | null }} BatchItem
 * @typedef {{ id: string, parentId?: string, title: string, target: string, startMs: number, endMs: number, cropX?: number, cropKeys?: import("./video-crop-keys.service").CropKey[], layout?: "frame" | "fit", view?: number, facecam?: import("./video-facecam.service").Facecam }} BatchClip what the runner needs of one output of an accepted clip: one per destination (EP-37.03); `id` is the clip id for the first destination and `<id>-<target>` for the others, which also carry `parentId`
 * @typedef {{ schema: "video-batch@1", approvedRev: number, approvedAt: string, approvedBy: string, jobId: string | null, items: BatchItem[],
 *   snapshot?: { source: string, clips: BatchClip[] } }} BatchDoc `snapshot` is the approved list a retry runs over; it is not sent to the panel
 */

/** Lowercase ascii, digits and hyphens of a title, at most 40 characters. @param {string} title */
function slugify(title) {
  const slug = title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "");
  return slug.slice(0, SLUG_MAX).replace(/-+$/, "");
}

/** Folder of a clip under saida/recortes/: its id plus the slug of the title, e.g. `c3-helicoptero-cai`. @param {{ id: string, title: string }} clip */
function folderFor(clip) {
  const slug = slugify(clip.title);
  return slug ? `${clip.id}-${slug}` : clip.id;
}

/**
 * The outputs of an accepted clip, one per destination, in order (EP-37.03). A clip without `destinations` gives the
 * single output it always gave. @param {import("./video-clips.service").Clip} clip @returns {BatchClip[]}
 */
function unitsOf(clip) {
  const { id, title, target, startMs, endMs } = clip;
  const list = clip.destinations ?? [{ target }];
  return list.map((d, i) => ({
    id: i === 0 ? id : `${id}-${d.target}`, ...(i === 0 ? {} : { parentId: id }), title, target: d.target, startMs, endMs, ...(d.cropX === undefined ? {} : { cropX: d.cropX }), ...(d.cropKeys ? { cropKeys: d.cropKeys } : {}), ...(d.layout ? { layout: d.layout } : {}), ...(d.view === undefined ? {} : { view: d.view }), ...(d.facecam ? { facecam: d.facecam } : {}),
  }));
}

/** Output folder of a clip, relative to the video folder. @param {{ id: string, title: string }} clip */
const outputDirFor = (clip) => `${BATCH_DIR}/${folderFor(clip)}`;

/** @param {string} dir @returns {BatchDoc | null} null when no batch was started */
function readBatch(dir) {
  let raw;
  try { raw = fs.readFileSync(resolveInside(dir, "trabalho/lote.json"), "utf8"); } catch { return null; }
  let doc;
  try { doc = JSON.parse(raw); } catch { doc = null; }
  if (!doc || doc.schema !== SCHEMA || !Array.isArray(doc.items)) throw new ClipsError(500, "batch_corrupt", "O arquivo do lote esta corrompido.");
  return doc;
}

/** @param {string} dir @param {BatchDoc} doc */
function writeBatch(dir, doc) {
  const file = resolveInside(dir, "trabalho/lote.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

/** Read, change and write back in one synchronous step, so two writers never lose an update. @param {string} dir @param {(doc: BatchDoc) => void} change */
function patchBatch(dir, change) {
  const doc = readBatch(dir);
  if (!doc) return null;
  change(doc);
  writeBatch(dir, doc);
  return doc;
}

/** @param {string} dir @param {string} clipId @param {Partial<BatchItem>} patch */
function patchItem(dir, clipId, patch) {
  return patchBatch(dir, (doc) => { const item = doc.items.find((i) => i.clipId === clipId); if (item) Object.assign(item, patch); });
}

/** Words of the transcription, or none when the video was not transcribed: the split then falls back to equal shares. @param {string} dir */
function wordsOf(dir) {
  try { return readWords(dir).words; } catch { return []; }
}

/**
 * Splits each output that is longer than the limit of its destination into parts (EP-35.07).
 * @param {BatchClip[]} units @param {string} dir @returns {{ clips: BatchClip[], leftOut: { clipId: string, target: string, parts: number }[] }}
 */
function splitByPlatform(units, dir) {
  const words = units.some((u) => (targetFor(u.target)?.maxSeconds ?? Infinity) * 1000 < u.endMs - u.startMs) ? wordsOf(dir) : [];
  /** @type {{ clipId: string, target: string, parts: number }[]} */ const leftOut = [];
  const clips = units.flatMap((u) => {
    const r = splitUnit(u, words);
    if (r.leftOut) leftOut.push({ clipId: u.id, target: u.target, parts: r.leftOut });
    return r.units;
  });
  return { clips, leftOut };
}

/**
 * What a batch would render, or the reason it cannot start. The list must be the one the person approved (`rev`) and
 * only accepted clips are taken, in list order; pending suggestions stay out.
 * @param {string} dir @param {unknown} rev @returns {{ source: string, clips: BatchClip[], leftOut: { clipId: string, target: string, parts: number }[] }} `leftOut`: parts beyond the limit that were not planned (EP-35.07)
 */
function planBatch(dir, rev) {
  if (!Number.isInteger(rev)) throw new ClipsError(400, "invalid_rev", "Informe o rev da lista aprovada.");
  const doc = readClips(dir);
  if (rev !== doc.rev) throw new ClipsError(409, "stale_clips", "A lista mudou desde que voce a abriu. Recarregue para ver a versao atual.");
  const { clips, leftOut } = splitByPlatform(doc.items.filter((c) => c.state === "accepted").flatMap(unitsOf), dir);
  if (!clips.length) throw new ClipsError(400, "no_clips", "Nenhum recorte aceito na lista. Aceite ao menos um para renderizar.");
  if (!doc.source) throw new ClipsError(400, "no_source", "A lista nao tem video de origem.");
  return { source: doc.source, clips, leftOut };
}

/** A fresh state for an approved plan: every clip queued. @param {BatchClip[]} clips @param {{ rev: number, by: string, at: string, source?: string }} approval @returns {BatchDoc} */
function newBatch(clips, { rev, by, at, source }) {
  /** @type {BatchDoc} */ const doc = { schema: SCHEMA, approvedRev: rev, approvedAt: at, approvedBy: by, jobId: null, items: clips.map(queuedItem) };
  if (source) doc.snapshot = { source, clips };
  return doc;
}

/** @param {BatchClip} clip @returns {BatchItem} */
function queuedItem(clip) {
  return { clipId: clip.id, ...(clip.parentId ? { parentId: clip.parentId } : {}), title: clip.title, target: clip.target, folder: folderFor(clip), status: "queued", output: null, check: null, error: null, code: null, durationMs: null };
}

/**
 * The render request of one clip: one stretch of the source, the destination of the clip, captions from the words
 * already transcribed. A horizontal destination has no captions yet (EP-28.06).
 * @param {BatchClip} clip @param {string} source
 */
function clipRequest(clip, source) {
  const target = /** @type {import("./video-targets").Target} */ (targetFor(clip.target));
  return { source, keep: [{ from: clip.startMs, to: clip.endMs }], target: clip.target, style: DEFAULT_STYLE, captions: isVertical(target.size), ...(clip.layout === "fit" || clip.view === 1 ? { fit: "contain" } : {}), ...(clip.view !== undefined && clip.view < 1 ? { view: clip.view } : {}), ...(clip.cropX === undefined ? {} : { cropX: clip.cropX }), ...(clip.cropKeys ? { cropKeys: clip.cropKeys } : {}), ...(clip.facecam ? { facecam: clip.facecam } : {}) };
}

module.exports = { SCHEMA, slugify, folderFor, unitsOf, outputDirFor, readBatch, writeBatch, patchBatch, patchItem, planBatch, newBatch, queuedItem, clipRequest };
