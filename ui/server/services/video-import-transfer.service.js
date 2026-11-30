// @ts-check
"use strict";
/**
 * Brings a checked file into bruto/ (EP-28.08): hard link first (same volume, no extra space), else a streaming copy
 * with progress and cancel. Writes trabalho/origem.json and computes the sha256 in the background. `link` and `copy`
 * are injectable so tests can force the cross-volume path.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { pipeline } = require("stream/promises");
const { Transform } = require("stream");
const { resolveInside } = require("../../../tools/lib/video/paths");
const { ImportError } = require("./video-import-roots.service");

const LINK_FALLBACK = new Set(["EXDEV", "EPERM", "ENOTSUP", "EMLINK", "EACCES", "EOPNOTSUPP"]);

/**
 * Streaming copy of `src` into the new file `dest` (flag "wx").
 * @param {string} src @param {string} dest
 * @param {{ onProgress?: (p: { copiedBytes: number, totalBytes: number, percent: number }) => void, signal?: AbortSignal }} [options]
 */
async function copyStream(src, dest, { onProgress, signal } = {}) {
  const totalBytes = fs.statSync(src).size;
  let copiedBytes = 0;
  const report = new Transform({
    transform(chunk, _enc, done) {
      copiedBytes += chunk.length;
      onProgress?.({ copiedBytes, totalBytes, percent: totalBytes ? Math.min(100, Math.floor((copiedBytes / totalBytes) * 100)) : 100 });
      done(null, chunk);
    },
  });
  await pipeline(fs.createReadStream(src), report, fs.createWriteStream(dest, { flags: "wx" }), { signal });
  if (!totalBytes) onProgress?.({ copiedBytes: 0, totalBytes: 0, percent: 100 });
}

/** @param {string} file @returns {Promise<string>} */
function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    fs.createReadStream(file).on("data", (d) => hash.update(d)).on("error", reject).on("end", () => resolve(hash.digest("hex")));
  });
}

/** @param {string} file @param {object} data atomic write */
function writeJson(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

const exists = () => new ImportError("file_exists", "Ja existe um arquivo com este nome em bruto/. Escolha outro nome.");

/** Copy to a temp name, then publish it with an exclusive link; the temp file never survives. */
async function copyInto(src, target, { copy, signal, onProgress }) {
  const tmp = `${target}.${process.pid}.tmp`;
  try {
    if (signal?.aborted) throw new ImportError("import_aborted", "Importacao cancelada.");
    await copy(src, tmp, { signal, onProgress });
    try { fs.linkSync(tmp, target); } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code === "EEXIST" || fs.existsSync(target)) throw exists();
      fs.renameSync(tmp, target); // file systems without hard links
    }
  } catch (err) {
    if (err instanceof ImportError) throw err;
    if (signal?.aborted || /** @type {any} */ (err)?.name === "AbortError") throw new ImportError("import_aborted", "Importacao cancelada.");
    throw new ImportError("import_failed", "Falha ao copiar o arquivo.");
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

/**
 * @param {{ dir: string, realPath: string, name: string, sizeBytes: number, modifiedAt: string, signal?: AbortSignal,
 *   onProgress?: (p: { copiedBytes: number, totalBytes: number, percent: number }) => void,
 *   link?: (src: string, dest: string) => void, copy?: typeof copyStream, hash?: typeof sha256File }} spec
 * @returns {Promise<{ file: string, method: "hardlink" | "copy", origin: Record<string, any>, hashDone: Promise<{ sha256: string | null }> }>}
 */
async function transferImport(spec) {
  const { dir, realPath, name, signal, onProgress } = spec;
  const link = spec.link || fs.linkSync;
  const copy = spec.copy || copyStream;
  const relative = `bruto/${name}`;
  const target = resolveInside(dir, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (fs.existsSync(target)) throw exists();
  /** @type {"hardlink" | "copy"} */
  let method = "hardlink";
  try {
    link(realPath, target);
  } catch (err) {
    const code = /** @type {NodeJS.ErrnoException} */ (err).code || "";
    if (code === "EEXIST") throw exists();
    if (!LINK_FALLBACK.has(code)) throw new ImportError("import_failed", "Nao foi possivel importar o arquivo.");
    method = "copy";
    await copyInto(realPath, target, { copy, signal, onProgress });
  }
  const origin = {
    schema: "video-origin@1", originalPath: realPath, sizeBytes: spec.sizeBytes, modifiedAt: spec.modifiedAt,
    importedAt: new Date().toISOString(), method, name, sha256: null,
  };
  const originFile = resolveInside(dir, "trabalho/origem.json");
  fs.mkdirSync(path.dirname(originFile), { recursive: true });
  writeJson(originFile, origin);
  const hashDone = (spec.hash || sha256File)(target).then((sha256) => {
    writeJson(originFile, { ...origin, sha256, hashedAt: new Date().toISOString() });
    return { sha256 };
  }).catch(() => ({ sha256: null }));
  return { file: relative, method, origin, hashDone };
}

module.exports = { transferImport, copyStream, sha256File };
