// @ts-check
// EP-22.01: pure normalization and validation of project metadata. No I/O, so tests and a client can reuse it.
// Every rejection is a structured { code, field, message }; nothing is truncated or fixed silently.

const SCHEMA = 1;
const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 24;
const FLAGS = ["pinned", "archived"];

/** @typedef {{ code: string, field: string, message: string }} MetaError */
/** @typedef {{ ok: true, value: any } | { ok: false, error: MetaError }} Checked */

/** @param {string} code @param {string} field @param {string} message @returns {{ ok: false, error: MetaError }} */
const fail = (code, field, message) => ({ ok: false, error: { code, field, message } });

/** @returns {{ schema: number, category: string | null, tags: string[], pinned: boolean, archived: boolean, updatedAt: string | null }} */
function defaultMeta() {
  return { schema: SCHEMA, category: null, tags: [], pinned: false, archived: false, updatedAt: null };
}

/** @param {unknown} value @param {string} [field] @returns {Checked} */
function normalizeTag(value, field = "tag") {
  if (typeof value !== "string") return fail("INVALID_TAG", field, "A tag deve ser um texto.");
  const tag = value.trim().toLowerCase();
  if (!tag) return fail("INVALID_TAG", field, "A tag nao pode ficar vazia.");
  if (tag.length > MAX_TAG_LENGTH) return fail("INVALID_TAG", field, `A tag tem no maximo ${MAX_TAG_LENGTH} caracteres.`);
  return { ok: true, value: tag };
}

/** Lowercase, trimmed, no duplicates, original order. @param {unknown} list @returns {Checked} */
function normalizeTags(list) {
  if (!Array.isArray(list)) return fail("INVALID_FIELD", "tags", "As tags devem ser uma lista.");
  /** @type {string[]} */
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    const one = normalizeTag(list[i], `tags[${i}]`);
    if (!one.ok) return one;
    if (!out.includes(one.value)) out.push(one.value);
  }
  if (out.length > MAX_TAGS) return fail("TOO_MANY_TAGS", "tags", `No maximo ${MAX_TAGS} tags por projeto.`);
  return { ok: true, value: out };
}

/** @param {unknown} category @param {{ categories?: { id: string }[] } | null | undefined} taxonomy @returns {Checked} */
function validateCategory(category, taxonomy) {
  if (category === null) return { ok: true, value: null };
  const known = (taxonomy && Array.isArray(taxonomy.categories) ? taxonomy.categories : []).map((c) => c.id);
  if (typeof category !== "string" || !known.includes(category)) return fail("INVALID_CATEGORY", "category", "Categoria fora da taxonomia.");
  return { ok: true, value: category };
}

/** A whole meta object as stored on disk. @param {unknown} meta @param {any} taxonomy @returns {Checked} */
function validateMeta(meta, taxonomy) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return fail("INVALID_FIELD", "meta", "Os metadados devem ser um objeto.");
  const m = /** @type {Record<string, unknown>} */ (meta);
  if (m.schema !== SCHEMA) return fail("INVALID_FIELD", "schema", `Schema desconhecido; esperado ${SCHEMA}.`);
  const category = validateCategory(m.category === undefined ? null : m.category, taxonomy);
  if (!category.ok) return category;
  const tags = normalizeTags(m.tags === undefined ? [] : m.tags);
  if (!tags.ok) return tags;
  /** @type {Record<string, boolean>} */
  const flags = {};
  for (const name of FLAGS) {
    const raw = m[name] === undefined ? false : m[name];
    if (typeof raw !== "boolean") return fail("INVALID_FIELD", name, `O campo ${name} deve ser verdadeiro ou falso.`);
    flags[name] = raw;
  }
  const at = m.updatedAt === undefined ? null : m.updatedAt;
  if (at !== null && (typeof at !== "string" || Number.isNaN(Date.parse(at)))) return fail("INVALID_FIELD", "updatedAt", "updatedAt deve ser uma data ISO.");
  return { ok: true, value: { schema: SCHEMA, category: category.value, tags: tags.value, pinned: flags.pinned, archived: flags.archived, updatedAt: at } };
}

module.exports = { SCHEMA, MAX_TAGS, MAX_TAG_LENGTH, FLAGS, defaultMeta, normalizeTag, normalizeTags, validateCategory, validateMeta };
