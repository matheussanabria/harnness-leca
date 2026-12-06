// @ts-check
"use strict";
// DC to native from an uploaded file: save the .dc.html under design/prototypes, make the inspection copy the
// importer reads, then convert it. Never overwrites: a repeated name gets a numeric suffix on every id.
const fs = require("fs");
const path = require("path");

/** @param {number} status @param {string} message */
function fail(status, message) {
  const error = new Error(message);
  // @ts-ignore
  error.status = status;
  // @ts-ignore
  error.expose = true;
  return error;
}

/** "57Multimarcas Protótipo.dc.html" -> "57multimarcas-prototipo" @param {string} name */
function idFromName(name) {
  const base = String(name || "").replace(/\\/g, "/").split("/").pop() || "";
  if (!/\.html?$/i.test(base)) throw fail(415, "Envie um arquivo .dc.html.");
  const stem = base.replace(/\.html?$/i, "").replace(/\.dc$/i, "");
  const id = stem.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
  if (!id) throw fail(400, "Nome de arquivo inválido.");
  return id;
}

/** First suffix where the file and both prototype ids are free. @param {string} protosDir @param {string} id */
function freeId(protosDir, id) {
  for (let n = 1; n < 500; n += 1) {
    const candidate = n === 1 ? id : `${id}-${n}`;
    const taken = [`${candidate}.dc.html`, `${candidate}-inspecao`, `${candidate}-nativo`].some((p) => fs.existsSync(path.join(protosDir, p)));
    if (!taken) return candidate;
  }
  throw fail(409, "Não foi possível escolher um id livre para o protótipo.");
}

/**
 * @param {{ projectDir: string, repoRoot: string, slug: string, name: string, buffer: Buffer }} input
 * @param {{ isDc?: (html: string) => boolean, inspect?: Function, toNative?: Function }} [deps]
 */
async function convertDcUpload(input, deps = {}) {
  const isDc = deps.isDc || require("../dc-artifact-adapter.service").isDcArtifact;
  const inspect = deps.inspect || require("../prototype-artifact-import.service").importArtifactForInspection;
  const toNative = deps.toNative || require("./dc-native-import.service").importDcAsNative;

  const baseId = idFromName(input.name);
  const html = input.buffer.toString("utf8");
  if (!isDc(html)) throw fail(415, "O arquivo não é um artefato DC (.dc.html).");

  const protosDir = path.join(input.projectDir, "design", "prototypes");
  fs.mkdirSync(protosDir, { recursive: true });
  const id = freeId(protosDir, baseId);
  const file = path.join(protosDir, `${id}.dc.html`);
  fs.writeFileSync(file, input.buffer, { flag: "wx" });
  const rel = path.relative(input.projectDir, file).replace(/\\/g, "/");

  let inspection;
  try {
    inspection = inspect(input.projectDir, input.slug, { id, title: id, file: rel });
  } catch (err) {
    fs.rmSync(file, { force: true });
    throw fail(400, `Não foi possível ler o artefato: ${/** @type {Error} */ (err).message}`);
  }
  const inspectionId = inspection?.protoId || `${id}-inspecao`;
  const targetId = `${id}-nativo`;
  try {
    const result = await toNative({ projectDir: input.projectDir, repoRoot: input.repoRoot, sourceId: inspectionId, targetId, title: id });
    return { ok: true, sourceFile: rel, inspectionId, targetId, screens: result.report.screens.length, report: result.report };
  } catch (err) {
    throw fail(422, `A conversão falhou: ${/** @type {Error} */ (err).message}`);
  }
}

module.exports = { convertDcUpload, idFromName, freeId };
