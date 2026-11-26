// @ts-check
// EP-22.01: reads and writes projects/<slug>/project-meta.json (category, tags, pinned, archived) and the global taxonomy.
// project.json stays untouched: ADR-017 reserves it for machine-specific values.
const fs = require("node:fs");
const path = require("node:path");
const { getProjects, getRoot, slugs } = require("../config");
const { assertRegularFile, atomicWrite } = require("./canvas/canvas-fs");
const { SCHEMA, defaultMeta, validateCategory, validateMeta, normalizeTags } = require("./project-meta-normalize");

const FILE_NAME = "project-meta.json";
const TAXONOMY_FILE = "project-taxonomy.json";
const MAX_BYTES = 64 * 1024;
const PATCH_FIELDS = ["category", "tags", "pinned", "archived"];
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/;

class ProjectMetaError extends Error {
  /** @param {string} code @param {string} field @param {string} message @param {number} [status] */
  constructor(code, field, message, status = 400) {
    super(message);
    this.name = "ProjectMetaError";
    this.code = code;
    this.field = field;
    this.status = status;
  }
}

/** The slug must be a real project folder; checked before any path is built. @param {unknown} slug @returns {string} */
function assertSlug(slug, known = null) {
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || !(known ? known.has(slug) : slugs().includes(slug))) {
    throw new ProjectMetaError("INVALID_PROJECT", "slug", "Projeto inexistente ou identificador invalido.", 404);
  }
  return slug;
}

const fileOf = (/** @type {string} */ slug) => path.join(getProjects(), slug, FILE_NAME);

/** Missing, unreadable or broken taxonomy yields an empty one: reads never throw. @returns {{ schema: number, categories: { id: string, label: string, icon: string }[] }} */
function readTaxonomy() {
  const empty = { schema: SCHEMA, categories: [] };
  try {
    const file = path.join(getRoot(), "global", TAXONOMY_FILE);
    if (!assertRegularFile(file, MAX_BYTES)) return empty;
    const data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
    return data && data.schema === SCHEMA && Array.isArray(data.categories) ? data : empty;
  } catch {
    return empty;
  }
}

/** @param {string} slug @returns {{ meta: any } | { invalid: { code: string, field: string, message: string } } | null} null when the file is absent */
function load(slug, taxonomy = null) {
  const file = fileOf(slug);
  let text;
  try {
    if (!assertRegularFile(file, MAX_BYTES)) return null;
    text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
  } catch {
    return { invalid: { code: "UNREADABLE", field: "file", message: "Arquivo ilegivel, grande demais ou nao e um arquivo comum." } };
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { invalid: { code: "INVALID_JSON", field: "file", message: text.trim() ? "JSON invalido." : "Arquivo vazio." } };
  }
  const checked = validateMeta(data, taxonomy || readTaxonomy());
  return checked.ok ? { meta: checked.value } : { invalid: checked.error };
}

/** The slug is already validated. @param {string} slug @param {any} [taxonomy] */
function readChecked(slug, taxonomy = null) {
  const found = load(slug, taxonomy);
  if (!found) return { ...defaultMeta(), invalid: false };
  if ("invalid" in found) return { ...defaultMeta(), invalid: true, reason: found.invalid };
  return { ...found.meta, invalid: false };
}

/** Never throws for content problems; throws only for a bad slug. @param {string} slug */
function readMeta(slug) {
  assertSlug(slug);
  return readChecked(slug);
}

/** One slug listing and one taxonomy read for the whole list. @param {string[]} [list] defaults to every real project */
function listMeta(list) {
  const known = new Set(slugs());
  const wanted = list || [...known];
  for (const slug of wanted) assertSlug(slug, known);
  const taxonomy = readTaxonomy();
  return wanted.map((slug) => ({ slug, ...readChecked(slug, taxonomy) }));
}

/** Merge write: only the sent fields change; updatedAt is the server's. @param {string} slug @param {Record<string, unknown>} patch */
function writeMeta(slug, patch) {
  assertSlug(slug);
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new ProjectMetaError("INVALID_FIELD", "patch", "O corpo deve ser um objeto.");
  for (const key of Object.keys(patch)) {
    if (!PATCH_FIELDS.includes(key)) throw new ProjectMetaError("INVALID_FIELD", key, `Campo nao editavel: ${key}.`);
  }
  const current = load(slug);
  const base = current && "meta" in current ? current.meta : defaultMeta(); // a broken file is replaced by defaults plus the patch
  const merged = { ...base, ...patch, updatedAt: new Date().toISOString() };
  if (merged.tags !== base.tags) {
    const tags = normalizeTags(merged.tags);
    if (!tags.ok) throw new ProjectMetaError(tags.error.code, tags.error.field, tags.error.message);
    merged.tags = tags.value;
  }
  const category = validateCategory(merged.category, readTaxonomy());
  if (!category.ok) throw new ProjectMetaError(category.error.code, category.error.field, category.error.message);
  const checked = validateMeta(merged, readTaxonomy());
  if (!checked.ok) throw new ProjectMetaError(checked.error.code, checked.error.field, checked.error.message);
  try {
    atomicWrite(fileOf(slug), `${JSON.stringify(checked.value, null, 2)}\n`);
  } catch {
    throw new ProjectMetaError("STORAGE_ERROR", "file", "Nao foi possivel gravar os metadados.", 500);
  }
  return checked.value;
}

module.exports = { ProjectMetaError, FILE_NAME, readTaxonomy, readMeta, writeMeta, listMeta };
