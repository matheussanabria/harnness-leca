// @ts-check
"use strict";
/**
 * Receives a recorded video or a music file straight to disk (EP-27.07): extension allow list, size limit enforced
 * while streaming, atomic rename and no overwrite. Videos go to bruto/, music to imagens/.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Transform } = require("stream");
const { pipeline } = require("stream/promises");
const { resolveInside } = require("../../../tools/lib/video/paths");

const VIDEO_EXT = [".mp4", ".mov", ".mkv", ".webm"];
const MUSIC_EXT = [".mp3", ".wav", ".m4a", ".ogg"];
const DEFAULT_MAX_MB = 2048;
// Starts with a letter or digit, no separators; accents and spaces are fine.
const FILE_NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._()-]{0,119}$/u;

class UploadError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {Record<string, string | undefined>} [env] */
function maxUploadBytes(env = process.env) {
  const mb = Number(env.HARNESS_VIDEO_MAX_UPLOAD_MB);
  return (Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_MB) * 1024 * 1024;
}

/** @param {string} name @returns {string} path relative to the video folder */
function targetOf(name) {
  if (!FILE_NAME_RE.test(name) || name.includes("..")) throw new UploadError(400, "invalid_name", "Nome de arquivo invalido.");
  const ext = path.extname(name).toLowerCase();
  if (VIDEO_EXT.includes(ext)) return `bruto/${name}`;
  if (MUSIC_EXT.includes(ext)) return `imagens/${name}`;
  throw new UploadError(415, "unsupported_type", `Tipo nao suportado. Use ${[...VIDEO_EXT, ...MUSIC_EXT].join(", ")}.`);
}

/**
 * @param {NodeJS.ReadableStream} stream @param {{ dir: string, name: string, declaredBytes?: number, maxBytes?: number }} spec
 * @returns {Promise<{ file: string, bytes: number }>}
 */
async function receiveUpload(stream, { dir, name, declaredBytes, maxBytes = maxUploadBytes() }) {
  const relative = targetOf(name);
  const tooLarge = () => new UploadError(413, "too_large", `Arquivo maior que o limite de ${Math.floor(maxBytes / (1024 * 1024))} MB.`);
  const exists = () => new UploadError(409, "file_exists", "Ja existe um arquivo com este nome. Envie com outro nome.");
  if (declaredBytes !== undefined && declaredBytes > maxBytes) throw tooLarge();
  const target = resolveInside(dir, relative);
  if (fs.existsSync(target)) throw exists();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  let bytes = 0;
  const limit = new Transform({
    transform(chunk, _enc, done) {
      bytes += chunk.length;
      done(bytes > maxBytes ? tooLarge() : null, chunk);
    },
  });
  try {
    await pipeline(stream, limit, fs.createWriteStream(tmp, { flags: "wx" }));
    if (!bytes) throw new UploadError(400, "empty_file", "Arquivo vazio.");
    // A hard link fails when the name exists, so two uploads of the same name can never replace each other.
    try { fs.linkSync(tmp, target); } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code === "EEXIST") throw exists();
      if (fs.existsSync(target)) throw exists();
      fs.renameSync(tmp, target); // file systems without hard links
    }
    return { file: relative, bytes };
  } catch (err) {
    if (err instanceof UploadError) throw err;
    throw new UploadError(400, "upload_failed", "Falha ao receber o arquivo.");
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

module.exports = { receiveUpload, targetOf, maxUploadBytes, UploadError, DEFAULT_MAX_MB };
