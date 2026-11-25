// @ts-check
// EP-26.02: reads and writes <project>/context/perfil-negocio.json with optimistic concurrency (rev = sha256 prefix).
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { getProjects } = require("../../config");
const { CanvasError } = require("../canvas/canvas-errors");
const { resolveProject } = require("../canvas/canvas-validate");
const { ensureDirectory, assertRegularFile, atomicWrite } = require("../canvas/canvas-fs");
const { validateProfile } = require("./profile-schema");

const FILE_NAME = "perfil-negocio.json";
const MAX_FILE_BYTES = 256 * 1024;

/** @param {string | Buffer} bytes */
const revOf = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 16);

/**
 * @param {unknown} project
 * @returns {{ dir: string, file: string }}
 */
function locate(project) {
  let slug;
  try {
    slug = resolveProject(project);
  } catch (error) {
    if (error instanceof CanvasError) throw new CanvasError(error.message, error.code, 400, error.details);
    throw error;
  }
  const dir = path.join(getProjects(), slug, "context");
  return { dir, file: path.join(dir, FILE_NAME) };
}

/**
 * @param {string} file
 * @returns {{ profile: Record<string, any>, rev: string } | null}
 */
function load(file) {
  if (!assertRegularFile(file, MAX_FILE_BYTES)) return null;
  const bytes = fs.readFileSync(file);
  try {
    return { profile: JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, "")), rev: revOf(bytes) };
  } catch {
    throw new CanvasError("Arquivo do perfil invalido.", "CORRUPT_FILE", 500);
  }
}

/**
 * @param {unknown} project
 * @returns {{ profile: Record<string, any> | null, rev: string | null }}
 */
function readProfile(project) {
  const found = load(locate(project).file);
  return found ? { profile: found.profile, rev: found.rev } : { profile: null, rev: null };
}

/**
 * @param {unknown} project
 * @param {unknown} profile
 * @param {unknown} baseRev null creates; a string must match the current rev
 * @returns {{ profile: Record<string, any>, rev: string }}
 */
function saveProfile(project, profile, baseRev) {
  const { dir, file } = locate(project);
  if (baseRev !== null && typeof baseRev !== "string") {
    throw new CanvasError("O campo baseRev deve ser null ou um texto.", "INVALID_PROFILE", 400, { field: "baseRev" });
  }
  const checked = validateProfile(profile);
  if (!checked.ok) {
    const code = checked.secret ? "SECRET_REFUSED" : "INVALID_PROFILE";
    throw new CanvasError(checked.error, code, 400, { field: checked.field });
  }
  const current = load(file);
  const stale = baseRev === null ? current !== null : !current || current.rev !== baseRev;
  if (stale) {
    throw new CanvasError("O perfil mudou desde a última leitura.", "REV_CONFLICT", 409, {
      rev: current ? current.rev : null,
      profile: current ? current.profile : null,
    });
  }
  const content = `${JSON.stringify(checked.profile, null, 2)}\n`;
  ensureDirectory(dir);
  atomicWrite(file, content);
  return { profile: checked.profile, rev: revOf(content) };
}

module.exports = { readProfile, saveProfile, revOf };
