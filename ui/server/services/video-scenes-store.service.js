// @ts-check
"use strict";
/**
 * Store for a video made from scenes (ADR-023, EP-30.04). The source `data/video-scenes.json` lives in an ordinary
 * Atelier prototype next to the compiled screen `screens/video.html` and its `video.motion.json`, so the player,
 * the history and the export (EP-24) work without change. Editing the source recompiles the other two.
 * Atomic writes and the `rev` check reuse the motion store (hash of the stored text).
 * A video-scenes@2 source (EP-30.17) is stored in the same file and compiled with the approved script; a stored v1
 * source is never rewritten: `readVideoScenesV2` upgrades it in memory.
 */
const fs = require("fs");
const path = require("path");
const { getPrototypesBaseDir, initPrototype, savePrototypeFiles } = require("./prototype-storage.service");
const { readMotion, writeMotion, revOf } = require("./motion-store.service");
const { compileScenes } = require("./video-scenes-compile.service");
const { compileScenesV2 } = require("./video-scenes-compile-v2.service");
const { upgradeScenes } = require("./video-scenes-upgrade.service");
const { readScript, readScriptV2 } = require("./video-script.service");

const SCREEN = "video";
const SOURCE = "data/video-scenes.json";
const ID_RE = /^[\w-]{1,80}$/;

class VideoScenesError extends Error {
  /** @param {number} status @param {string} code @param {string} message @param {object} [details] */
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** @param {string} projectDir @param {string} protoId */
function protoDirOf(projectDir, protoId) {
  if (!ID_RE.test(protoId)) throw new VideoScenesError(400, "invalid_id", "Invalid prototype id.");
  return path.join(getPrototypesBaseDir(projectDir), protoId);
}

/** @param {string} file @returns {string | null} */
function readOrNull(file) {
  try { return fs.readFileSync(file, "utf8"); } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT") return null;
    throw new VideoScenesError(500, "storage_error", "Could not read the video source.");
  }
}

/** @param {string} projectDir @param {string} protoId @returns {{ doc: object, rev: string } | null} */
function readVideoScenes(projectDir, protoId) {
  const text = readOrNull(path.join(protoDirOf(projectDir, protoId), SOURCE));
  if (text === null) return null;
  try { return { doc: JSON.parse(text), rev: revOf(text) }; } catch { throw new VideoScenesError(500, "corrupt_source", "Stored video source is not valid JSON."); }
}

/** @param {string} projectDir @param {string} protoId @returns {{ doc: object, rev: string } | null} the source read as video-scenes@2 (a v1 file is upgraded, not rewritten) */
function readVideoScenesV2(projectDir, protoId) {
  const read = readVideoScenes(projectDir, protoId);
  if (!read) return null;
  const script = fs.existsSync(protoDirOf(projectDir, protoId)) ? readScript(projectDir, protoId) : null;
  return { doc: upgradeScenes(read.doc, script), rev: read.rev };
}

/** @param {string} projectDir @param {string} protoId @param {any} doc compiles by schema; v2 needs the stored script for its texts */
function compileAny(projectDir, protoId, doc) {
  if (!doc || doc.schema !== "video-scenes@2") return compileScenes(doc);
  const script = fs.existsSync(protoDirOf(projectDir, protoId)) ? readScriptV2(projectDir, protoId) : null;
  if (!script) return { ok: false, errors: [{ path: "script_hash", code: "script_missing", message: "a video-scenes@2 document needs the approved script of the prototype" }], warnings: [] };
  return compileScenesV2(doc, { script });
}

/**
 * What the compiler knows about a video-scenes@2 source and the export needs: `entries` (when each block of every scene
 * enters, which the sound cue anchors need) and `durs` (the duration of every scene, also of one without `dur`).
 * A v1 source, or one that does not compile, gives undefined.
 * @param {string} projectDir @param {string} protoId @param {any} doc @returns {{ entries: any[], durs: number[] } | undefined}
 */
function compiledStatsOf(projectDir, protoId, doc) {
  if (!doc || doc.schema !== "video-scenes@2") return undefined;
  const out = compileAny(projectDir, protoId, doc);
  return out.ok && out.stats ? { entries: /** @type {any} */ (out.stats).entries, durs: /** @type {any} */ (out.stats).durs } : undefined;
}

/** A freshly created prototype starts with a placeholder home screen; the video has only its own screen. @param {string} protoDir */
function dropPlaceholderHome(protoDir) {
  const file = path.join(protoDir, "proto.json");
  const proto = JSON.parse(fs.readFileSync(file, "utf8"));
  proto.screens = (proto.screens || []).filter((/** @type {any} */ s) => s.id !== "home");
  proto.activeScreen = SCREEN;
  fs.writeFileSync(file, JSON.stringify(proto, null, 2), "utf8");
  try { fs.unlinkSync(path.join(protoDir, "screens", "home.html")); } catch { /* already gone */ }
}

/**
 * Validates, compiles and stores a video. `rev` must match the stored source; a new video accepts only `rev: null`.
 * @param {string} projectDir @param {string} protoId @param {unknown} doc
 * @param {{ rev?: string | null, author?: string, message?: string }} [options]
 * @returns {{ rev: string, version: number, warnings: object[], stats: object }}
 */
function saveVideoScenes(projectDir, protoId, doc, options = {}) {
  const protoDir = protoDirOf(projectDir, protoId);
  const out = compileAny(projectDir, protoId, doc);
  if (!out.ok) throw new VideoScenesError(422, "invalid_video", "The video could not be compiled.", { errors: out.errors, warnings: out.warnings });

  const current = readOrNull(path.join(protoDir, SOURCE));
  const currentRev = current === null ? null : revOf(current);
  if (currentRev !== (options.rev ?? null)) throw new VideoScenesError(409, "rev_conflict", "The video changed since it was read.", { rev: currentRev });

  const fresh = !fs.existsSync(protoDir);
  if (fresh) {
    initPrototype(projectDir, protoId, /** @type {any} */ (doc).title, { engine: "video-scenes", author: options.author });
    dropPlaceholderHome(protoDir);
  }
  const text = JSON.stringify(doc, null, 2) + "\n";
  const saved = savePrototypeFiles(projectDir, protoId, [
    { path: `screens/${SCREEN}.html`, content: /** @type {string} */ (out.html) },
    { path: SOURCE, content: text },
  ], { engine: "video-scenes", author: options.author || "user", message: options.message || (fresh ? "Video created from scenes" : "Video scenes edited") });
  const prev = readMotion(projectDir, protoId, SCREEN);
  writeMotion(projectDir, protoId, SCREEN, out.motion, { rev: prev.rev });
  return { rev: revOf(text), version: saved.version, warnings: out.warnings, stats: /** @type {object} */ (out.stats) };
}

module.exports = { saveVideoScenes, readVideoScenes, readVideoScenesV2, compiledStatsOf, VideoScenesError, SCREEN, SOURCE };
