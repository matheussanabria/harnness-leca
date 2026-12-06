// @ts-check
"use strict";
/**
 * Music of a generated video (EP-30.18): which file may be mixed and under which licence. The music file never lives in the
 * repository: it is a file of the person, found only inside one music folder (HARNESS_MUSIC_DIR, else Music/harness-video
 * in the home folder). A request names the file relative to that folder; nothing else is ever read. Checks, in order: the
 * licence is declared (`own`, `cc0` or `generated`), the name is a plain relative path (no URL, drive, `..`, device names),
 * the type is allowed, the real path (symbolic links resolved) stays inside the folder, it is a regular file under the size
 * limit and it has the WAV signature. Errors name the field and show the relative name only, never an absolute path.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const LICENCES = Object.freeze(["own", "cc0", "generated"]);
const ALLOWED_EXTENSIONS = Object.freeze([".wav"]); // decoded in Node, no ffmpeg; other containers are an open item of the story
const MAX_BYTES = 64 * 1024 * 1024;
const MIN_BYTES = 44;
const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const NAME_SEGMENT = /^[\p{L}\p{N}][\p{L}\p{N} _.()-]*$/u;
const DEVICE_NAME = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const KNOWN = new Set(["kind", "file", "licence", "gainDb", "duck", "fadeInMs", "fadeOutMs"]);
const DEFAULTS = Object.freeze({ gainDb: -10, duck: { underVoiceDb: -10, attackMs: 80, releaseMs: 300 }, fadeInMs: 500, fadeOutMs: 1000 });

/** @typedef {{ path: string, message: string }} FieldError */
/** @typedef {{ file: string, licence: string, gainDb: number, duck: { underVoiceDb: number, attackMs: number, releaseMs: number }, fadeInMs: number, fadeOutMs: number }} MusicSpec */

/** @param {NodeJS.ProcessEnv} [env] @returns {string} the folder music files are read from */
function musicDirOf(env = process.env) {
  return path.resolve(env.HARNESS_MUSIC_DIR || path.join(os.homedir(), "Music", "harness-video"));
}

/** @param {string} dir @returns {boolean} true when the folder is inside this repository (the music must stay outside) */
function insideRepository(dir) {
  const real = (/** @type {string} */ p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } }; // a link into the repository counts as inside
  const rel = path.relative(real(REPO_ROOT), real(dir));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/** @param {unknown} v @param {number} lo @param {number} hi @returns {boolean} */
const inRange = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** @param {any} raw @param {string} base @param {FieldError[]} errors @returns {Omit<MusicSpec, "file" | "licence">} */
function numbersOf(raw, base, errors) {
  const pick = (/** @type {any} */ v, /** @type {string} */ name, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ fallback) => {
    if (v === undefined) return fallback;
    if (!inRange(v, lo, hi)) errors.push({ path: `${base}.${name}`, message: `must be a number from ${lo} to ${hi}` });
    return /** @type {number} */ (v);
  };
  const duck = raw.duck === undefined ? {} : raw.duck;
  if (!duck || typeof duck !== "object" || Array.isArray(duck)) errors.push({ path: `${base}.duck`, message: "must be an object" });
  const d = duck && typeof duck === "object" ? duck : {};
  return {
    gainDb: pick(raw.gainDb, "gainDb", -40, 0, DEFAULTS.gainDb),
    duck: {
      underVoiceDb: pick(d.underVoiceDb, "duck.underVoiceDb", -40, 0, DEFAULTS.duck.underVoiceDb),
      attackMs: pick(d.attackMs, "duck.attackMs", 10, 1000, DEFAULTS.duck.attackMs),
      releaseMs: pick(d.releaseMs, "duck.releaseMs", 50, 3000, DEFAULTS.duck.releaseMs),
    },
    fadeInMs: pick(raw.fadeInMs, "fadeInMs", 0, 5000, DEFAULTS.fadeInMs),
    fadeOutMs: pick(raw.fadeOutMs, "fadeOutMs", 1000, 5000, DEFAULTS.fadeOutMs), // the music always ends with a fade of at least 1 s (RF5)
  };
}

/**
 * Checks the name of the file and finds it inside the music folder.
 * @param {unknown} file @param {string} dir the music folder @param {string} base field path of the music object
 * @returns {{ abs: string } | { error: FieldError }}
 */
function locate(file, dir, base) {
  const at = `${base}.file`;
  const bad = (/** @type {string} */ message) => ({ error: { path: at, message } });
  if (typeof file !== "string" || !file || file.length > 200) return bad("required: the name of a file in the music folder");
  if (/^[a-z][a-z0-9+.-]*:/i.test(file) || file.startsWith("//") || file.startsWith("\\\\")) return bad("a URL or a drive path is not accepted: use a name relative to the music folder");
  const parts = file.split(/[\\/]/);
  if (parts.some((p) => !p || p === "." || p === "..")) return bad("must be a plain relative path (no empty part, \".\" or \"..\")");
  if (parts.some((p) => !NAME_SEGMENT.test(p) || DEVICE_NAME.test(p) || p.endsWith(".") || p.endsWith(" "))) return bad("has a character or a name that is not accepted");
  if (!ALLOWED_EXTENSIONS.includes(path.extname(file).toLowerCase())) return bad(`type not accepted: use ${ALLOWED_EXTENSIONS.join(", ")}`);
  if (insideRepository(dir)) return bad("the music folder is inside the repository: set HARNESS_MUSIC_DIR to a folder of yours");
  let real;
  let root;
  try { root = fs.realpathSync(dir); } catch { return bad("the music folder does not exist"); }
  try { real = fs.realpathSync(path.join(root, ...parts)); } catch { return bad("file not found in the music folder"); }
  if (!real.startsWith(root + path.sep)) return bad("resolves outside the music folder");
  const stat = fs.statSync(real);
  if (!stat.isFile()) return bad("is not a regular file");
  if (stat.size < MIN_BYTES || stat.size > MAX_BYTES) return bad(`size must be from ${MIN_BYTES} bytes to ${MAX_BYTES / 1024 / 1024} MB`);
  const fd = fs.openSync(real, "r");
  try {
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    if (head.toString("latin1", 0, 4) !== "RIFF" || head.toString("latin1", 8, 12) !== "WAVE") return bad("is not a WAV file");
  } finally { fs.closeSync(fd); }
  return { abs: real };
}

/**
 * Validates a music track of audio-mix@1. A track without a valid licence is refused with the path of the field.
 * @param {unknown} raw the track @param {{ dir?: string, base?: string }} [options] dir: music folder; base: field path (default "music")
 * @returns {{ ok: true, music: MusicSpec } | { ok: false, errors: FieldError[] }} on success `music.abs` (non-enumerable) is the file to read
 */
function validateMusic(raw, options = {}) {
  const base = options.base || "music";
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, errors: [{ path: base, message: "must be an object" }] };
  const track = /** @type {any} */ (raw);
  /** @type {FieldError[]} */ const errors = [];
  for (const key of Object.keys(track)) if (!KNOWN.has(key)) errors.push({ path: `${base}.${key}`, message: "is not a known field" });
  if (track.kind !== undefined && track.kind !== "music") errors.push({ path: `${base}.kind`, message: "must be \"music\"" });
  if (!LICENCES.includes(track.licence)) errors.push({ path: `${base}.licence`, message: `required: ${LICENCES.join(", ")} (without a licence the music does not enter the mix)` });
  const numbers = numbersOf(track, base, errors);
  const found = locate(track.file, options.dir || musicDirOf(), base);
  if ("error" in found) errors.push(found.error);
  if (errors.length || !("abs" in found)) return { ok: false, errors };
  const music = /** @type {MusicSpec} */ ({ file: track.file.replace(/\\/g, "/"), licence: track.licence, ...numbers });
  Object.defineProperty(music, "abs", { value: found.abs, enumerable: false });
  return { ok: true, music };
}

/** @param {{ abs?: string, file?: string }} music @returns {Buffer} the file, read again under the size limit */
function readMusicFile(music) {
  if (!music.abs) throw new Error("The music file was not validated.");
  const name = `Music "${music.file}"`; // errors name the file as the person wrote it, never the absolute path
  let fd;
  try {
    if (fs.realpathSync(music.abs) !== music.abs) throw new Error("moved");
    fd = fs.openSync(music.abs, "r");
  } catch { throw new Error(`${name} is no longer readable in the music folder.`); }
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error("The music file is not a regular file under the size limit.");
    const out = Buffer.alloc(stat.size);
    fs.readSync(fd, out, 0, stat.size, 0);
    return out;
  } finally { fs.closeSync(fd); }
}

module.exports = { LICENCES, ALLOWED_EXTENSIONS, MAX_BYTES, DEFAULTS, musicDirOf, validateMusic, readMusicFile, insideRepository };
