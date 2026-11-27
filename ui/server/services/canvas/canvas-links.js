// @ts-check
const { canvasError } = require("./canvas-errors");

const LINK_TYPES = ["story", "epic", "agent", "project"];
const MAX_LINKS = 20;
const LINK_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

function invalidLinks() {
  return canvasError(
    `links deve ser uma lista de ate ${MAX_LINKS} itens {type, id}, com type em ${LINK_TYPES.join(", ")}.`,
    "INVALID_LINKS",
    400,
  );
}

/** @param {{ type: string, id: string }} link */
function linkKey(link) {
  return `${link.type}:${link.id}`;
}

/**
 * Validates and deduplicates the links of a board (order of first appearance).
 * @param {unknown} value
 * @returns {Array<{ type: string, id: string }>}
 */
function validateLinks(value) {
  if (!Array.isArray(value)) throw invalidLinks();
  const seen = new Set();
  const links = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw invalidLinks();
    const { type, id } = /** @type {Record<string, unknown>} */ (item);
    if (typeof type !== "string" || !LINK_TYPES.includes(type)) throw invalidLinks();
    if (typeof id !== "string" || !LINK_ID_RE.test(id)) throw invalidLinks();
    const key = linkKey({ type, id });
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ type, id });
  }
  if (links.length > MAX_LINKS) throw invalidLinks();
  return links;
}

/**
 * Parses the `?link=type:id` filter.
 * @param {unknown} value
 * @returns {string | null}
 */
function parseLinkFilter(value) {
  if (value === undefined || value === null || value === "") return null;
  const text = String(value);
  const at = text.indexOf(":");
  const [parsed] = validateLinks([{ type: text.slice(0, at), id: text.slice(at + 1) }]);
  return linkKey(parsed);
}

/**
 * @param {{ links?: unknown }} entry
 * @param {string} key
 * @returns {boolean}
 */
function hasLink(entry, key) {
  return Array.isArray(entry.links) && entry.links.some((link) => linkKey(link) === key);
}

module.exports = { LINK_TYPES, MAX_LINKS, validateLinks, parseLinkFilter, hasLink };
