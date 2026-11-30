// @ts-check
"use strict";
/**
 * Folders a recording may be imported from (EP-28.08). HARNESS_VIDEO_IMPORT_ROOTS is a list separated by ";" or by the
 * platform delimiter. Only absolute folders that exist count; each one is stored with its real path (links resolved).
 * No valid root means every import is refused (CP-09).
 */
const fs = require("fs");
const path = require("path");

class ImportError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ roots: string[], warnings: string[] }}
 */
function importRoots(env = process.env) {
  const raw = env.HARNESS_VIDEO_IMPORT_ROOTS || "";
  const roots = [];
  const warnings = [];
  for (const entry of raw.split(new RegExp(`[;${path.delimiter === ";" ? "" : path.delimiter}]`)).map((s) => s.trim()).filter(Boolean)) {
    if (!path.isAbsolute(entry)) { warnings.push(`Raiz ignorada (nao e um caminho absoluto): ${entry.slice(0, 80)}`); continue; }
    try {
      const real = fs.realpathSync.native(entry);
      if (!fs.statSync(real).isDirectory()) throw new Error("not a folder");
      if (!roots.includes(real)) roots.push(real);
    } catch {
      warnings.push(`Raiz ignorada (a pasta nao existe): ${entry.slice(0, 80)}`);
    }
  }
  return { roots, warnings };
}

/** @param {string} a @param {string} b */
const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);

/**
 * True when `file` (a real path) is a descendant of `root` (a real path); compared with path.relative.
 * @param {string} root @param {string} file
 */
function isInside(root, file) {
  if (process.platform === "win32") { root = root.toLowerCase(); file = file.toLowerCase(); }
  const rel = path.relative(root, file);
  return rel !== "" && rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

module.exports = { importRoots, isInside, same, ImportError };
