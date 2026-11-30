// @ts-check
"use strict";
/**
 * Validation of an import request (EP-28.08), done before any byte of the file is read: roots configured, real path
 * (links resolved) inside a real root, regular file, video extension, name free in bruto/. Only then the probe runs.
 */
const fs = require("fs");
const path = require("path");
const { importRoots, isInside, ImportError } = require("./video-import-roots.service");
const { targetOf } = require("./video-upload.service");
const { probeFile } = require("./video-probe.service");
const { resolveInside } = require("../../../tools/lib/video/paths");

const VIDEO_EXT = [".mp4", ".mov", ".mkv", ".webm"];
/** Test seam: a replacement probe for callers that cannot inject one (the queue job, the route). */
const seam = { /** @type {typeof probeFile | null} */ probe: null };
const OUTSIDE = () => new ImportError("outside_roots", "O arquivo esta fora das pastas permitidas (HARNESS_VIDEO_IMPORT_ROOTS).");

const MAX_NAME = 120;

/**
 * Name of the file in bruto/: the typed name, or the original file name, made safe. Path separators and ".." are
 * refused (never silently fixed); other characters bruto/ does not accept become "-"; the extension is always the one
 * of the real file, so "live-gta" becomes "live-gta.mp4" and "x.mkv" for an mp4 becomes "x.mp4". Null when nothing
 * usable is left.
 * @param {string | undefined} typed @param {string} filePath @param {string} real
 */
function importFileName(typed, filePath, real) {
  const raw = typed === undefined ? path.basename(filePath) : typed.trim();
  if (/[\\/]/.test(raw) || raw.includes("..")) return null;
  const ext = path.extname(real).toLowerCase();
  const stem = (VIDEO_EXT.includes(path.extname(raw).toLowerCase()) ? raw.slice(0, -path.extname(raw).length) : raw)
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} ._()-]/gu, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/[ .-]+$/, "")
    .slice(0, MAX_NAME - ext.length)
    .trim();
  return stem ? `${stem}${ext}` : null;
}

/** Real path of the nearest existing ancestor plus the missing tail (so short 8.3 names and links still compare). @param {string} file */
function realIfMissing(file) {
  let head = path.resolve(file);
  const tail = [];
  while (!fs.existsSync(head) && path.dirname(head) !== head) { tail.unshift(path.basename(head)); head = path.dirname(head); }
  try { return path.join(fs.realpathSync.native(head), ...tail); } catch { return path.resolve(file); }
}

/**
 * @param {{ filePath: string, dir: string, name?: string, env?: Record<string, string | undefined>,
 *   probe?: (file: string) => Promise<{ probe: Record<string, any>, warnings: { code: string, message: string }[] }> }} request
 * @returns {Promise<{ realPath: string, name: string, sizeBytes: number, modifiedAt: string, probe: Record<string, any>, warnings: { code: string, message: string }[] }>}
 */
async function checkImport({ filePath, dir, name, env = process.env, probe = (f) => (seam.probe || probeFile)(f) }) {
  const { roots } = importRoots(env);
  if (!roots.length) throw new ImportError("import_disabled", "A importacao esta desligada. Defina HARNESS_VIDEO_IMPORT_ROOTS com as pastas permitidas (separadas por ;).");
  if (typeof filePath !== "string" || !filePath || filePath.includes("\u0000") || !path.isAbsolute(filePath)) {
    throw new ImportError("outside_roots", "Informe o caminho absoluto do arquivo, dentro das pastas permitidas.");
  }
  let real;
  try { real = fs.realpathSync.native(filePath); } catch {
    // The file is missing: answer with the same code as a path outside the roots unless the path is lexically inside one.
    if (roots.some((r) => isInside(r, realIfMissing(filePath)))) throw new ImportError("not_a_file", "O arquivo nao foi encontrado.");
    throw OUTSIDE();
  }
  if (!roots.some((r) => isInside(r, real))) throw OUTSIDE();
  const stat = fs.statSync(real);
  if (!stat.isFile()) throw new ImportError("not_a_file", "O caminho nao e um arquivo.");
  if (!VIDEO_EXT.includes(path.extname(real).toLowerCase())) {
    throw new ImportError("not_a_video", `O arquivo nao e um video. Use ${VIDEO_EXT.join(", ")}.`);
  }
  const finalName = importFileName(name, filePath, real);
  if (!finalName) throw new ImportError("invalid_name", "Nome de arquivo invalido. Use letras, numeros, espaco, ponto, hifen ou sublinhado.");
  let relative;
  try { relative = targetOf(finalName); } catch (err) { // same name rule as the upload
    const code = /** @type {any} */ (err).code === "unsupported_type" ? "not_a_video" : "invalid_name";
    throw new ImportError(code, code === "invalid_name" ? "Nome de arquivo invalido." : "O nome escolhido nao e de um video.");
  }
  if (!relative.startsWith("bruto/")) throw new ImportError("not_a_video", "O nome escolhido nao e de um video.");
  if (fs.existsSync(resolveInside(dir, relative))) throw new ImportError("file_exists", "Ja existe um arquivo com este nome em bruto/. Escolha outro nome.");
  const result = await probe(real);
  return { realPath: real, name: finalName, sizeBytes: stat.size, modifiedAt: stat.mtime.toISOString(), probe: result.probe, warnings: result.warnings };
}

module.exports = { checkImport, importFileName, VIDEO_EXT, seam };
