// @ts-check
"use strict";
// Static site to native import from an uploaded folder: validates the file list, writes it to a throwaway folder,
// converts it, and removes the folder. Nothing of the site is kept in the project, only the native prototype.
const fs = require("fs");
const os = require("os");
const path = require("path");

const ALLOWED = /\.(html?|css|m?js|json|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|otf|txt|md)$/i;
const MAX_FILES = 400;
const MAX_TOTAL = 24 * 1024 * 1024;

/** @param {number} status @param {string} message */
function fail(status, message) {
  const error = new Error(message);
  // @ts-ignore
  error.status = status;
  // @ts-ignore
  error.expose = true;
  return error;
}

/** "Vale do Aroma · Gestão e catálogo" -> "vale-do-aroma-gestao-e-catalogo" @param {string} name */
function idFromFolder(name) {
  const id = String(name || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
  if (!id) throw fail(400, "Nome de pasta inválido.");
  return id;
}

/**
 * Safe relative path inside the site folder, or null. The browser sends "<folder>/<sub>/<file>": the first segment is dropped.
 * @param {string} raw
 */
function safeRelative(raw) {
  const parts = String(raw || "").replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const rest = parts.slice(1);
  if (rest.some((p) => p === ".." || p === "." || /[:*?"<>|]/.test(p) || p.startsWith("."))) return null;
  return rest.join("/");
}

/** First suffix where the target prototype id is free. @param {string} protosDir @param {string} id */
function freeId(protosDir, id) {
  for (let n = 1; n < 500; n += 1) {
    const candidate = n === 1 ? `${id}-nativo` : `${id}-${n}-nativo`;
    if (!fs.existsSync(path.join(protosDir, candidate))) return candidate;
  }
  throw fail(409, "Não foi possível escolher um id livre para o protótipo.");
}

/**
 * @param {{ projectDir: string, folder: string, files: Array<{ path: string, data: string }> }} input data is base64
 * @param {{ toNative?: Function }} [deps]
 */
async function convertSiteUpload(input, deps = {}) {
  const toNative = deps.toNative || require("./site-native-import.service").importSiteAsNative;
  if (!Array.isArray(input.files) || !input.files.length) throw fail(400, "Nenhum arquivo recebido.");
  if (input.files.length > MAX_FILES) throw fail(413, `A pasta tem mais de ${MAX_FILES} arquivos.`);

  /** @type {Array<{ rel: string, buffer: Buffer }>} */
  const accepted = [];
  let total = 0;
  let skipped = 0;
  for (const f of input.files) {
    const rel = safeRelative(f.path);
    if (!rel || !ALLOWED.test(rel) || typeof f.data !== "string") { skipped += 1; continue; }
    const buffer = Buffer.from(f.data, "base64");
    total += buffer.length;
    if (total > MAX_TOTAL) throw fail(413, "A pasta é maior que 24 MB.");
    accepted.push({ rel, buffer });
  }
  if (!accepted.some((f) => f.rel === "index.html")) throw fail(415, "A pasta precisa ter um index.html na raiz.");

  const id = idFromFolder(input.folder);
  const protosDir = path.join(input.projectDir, "design", "prototypes");
  fs.mkdirSync(protosDir, { recursive: true });
  const targetId = freeId(protosDir, id);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-native-"));
  try {
    for (const f of accepted) {
      const abs = path.join(tmp, f.rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, f.buffer);
    }
    const result = await toNative({ projectDir: input.projectDir, siteDir: tmp, targetId, title: input.folder });
    const warnings = skipped ? [...result.report.warnings, `${skipped} arquivo(s) de tipo não suportado foram ignorados.`] : result.report.warnings;
    return { ok: true, targetId, screens: result.report.screens.length, report: { ...result.report, warnings } };
  } catch (err) {
    if (/** @type {any} */ (err)?.status) throw err;
    throw fail(422, `A conversão falhou: ${/** @type {Error} */ (err).message}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = { convertSiteUpload, idFromFolder, safeRelative, freeId };
