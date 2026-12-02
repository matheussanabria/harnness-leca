// @ts-check
// EP-22.03: pure model of the project list shared by the header picker and the Projetos tab.
// No DOM, no network, no global clock. Every function returns new data and never mutates its input.

export const SORT_FIELDS = ["lastChatAt", "slug", "chatCount", "pendingReviews"];
export const VIEWS = ["cards", "table"];
export const NO_CATEGORY = "none"; // category filter value that selects projects without a category
export const MAX_TAG_LENGTH = 24;
export const MAX_TAGS = 8;
const MAX_QUERY = 200;
const DEFAULT_RECENT = 3;
const NO_CATEGORY_LABEL = "Sem categoria";

/** Lowercase and without accents: "Saúde" -> "saude". @param {unknown} value */
export function normalizeText(value) {
  return String(value ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const words = (/** @type {unknown} */ query) => normalizeText(query).split(/\s+/).filter(Boolean);

/** Category label as the screens show it. @param {any} project @param {any} taxonomy */
function categoryLabel(project, taxonomy) {
  if (project.category == null) return NO_CATEGORY_LABEL;
  const found = (taxonomy?.categories || []).find((/** @type {any} */ c) => c.id === project.category);
  return found ? found.label : NO_CATEGORY_LABEL;
}

/** Every word must match the slug, the category label or a tag (rule AND). @param {any} project @param {string} query @param {any} taxonomy */
export function matchesQuery(project, query, taxonomy) {
  const wanted = words(query);
  if (!wanted.length) return true;
  const fields = [project.slug, categoryLabel(project, taxonomy), ...(project.tags || [])].map(normalizeText);
  return wanted.every((word) => fields.some((field) => field.includes(word)));
}

/**
 * @param {any[]} projects
 * @param {{ query?: string, category?: string | null, tags?: string[], showArchived?: boolean }} [filters]
 * @param {any} [taxonomy]
 */
export function filterProjects(projects, filters = {}, taxonomy) {
  const { query = "", category = null, tags = [], showArchived = false } = filters;
  return projects.filter((project) => {
    if (project.archived && !showArchived) return false;
    if (category === NO_CATEGORY ? project.category != null : category && project.category !== category) return false;
    if (!tags.every((tag) => (project.tags || []).includes(tag))) return false;
    return matchesQuery(project, query, taxonomy);
  });
}

const bySlug = (/** @type {any} */ a, /** @type {any} */ b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

/**
 * Stable order: ties fall back to slug; a project without lastChatAt goes last in either direction.
 * @param {any[]} projects @param {{ field?: string, asc?: boolean }} [order]
 */
export function sortProjects(projects, order = {}) {
  const field = SORT_FIELDS.includes(/** @type {string} */ (order.field)) ? /** @type {string} */ (order.field) : "lastChatAt";
  const sign = order.asc ? 1 : -1;
  return [...projects].sort((a, b) => {
    if (field === "lastChatAt") {
      const x = a.lastChatAt ? Date.parse(a.lastChatAt) : NaN;
      const y = b.lastChatAt ? Date.parse(b.lastChatAt) : NaN;
      if (Number.isNaN(x) !== Number.isNaN(y)) return Number.isNaN(x) ? 1 : -1;
      if (!Number.isNaN(x) && x !== y) return (x - y) * sign;
    } else if (field === "slug") {
      return bySlug(a, b) * sign;
    } else if (a[field] !== b[field]) {
      return ((a[field] || 0) - (b[field] || 0)) * sign;
    }
    return bySlug(a, b);
  });
}

/**
 * Counts per category and per tag, each one applying every OTHER filter. A tag that would leave no result is
 * flagged `empty` (the screen dims it, it does not hide it).
 * @param {any[]} projects @param {any} [filters] @param {any} [taxonomy]
 */
export function facetCounts(projects, filters = {}, taxonomy) {
  const count = (/** @type {any} */ extra) => filterProjects(projects, { ...filters, ...extra }, taxonomy).length;
  /** @type {Record<string, number>} */
  const categories = { all: count({ category: null }), [NO_CATEGORY]: count({ category: NO_CATEGORY }) };
  for (const c of taxonomy?.categories || []) categories[c.id] = count({ category: c.id });
  const selected = filters.tags || [];
  const shown = projects.filter((project) => !project.archived || filters.showArchived);
  const universe = [...new Set(shown.flatMap((project) => project.tags || []))].sort();
  const tags = universe.map((tag) => {
    const n = count({ tags: [...new Set([...selected, tag])] });
    return { tag, count: n, empty: n === 0 };
  });
  return { categories, tags };
}

/**
 * Header picker sections. A project appears in at most one of `pinned` and `recent`, and the active project is
 * never offered as a recent one. Archived projects are left out of every section.
 * @param {any[]} projects @param {{ activeSlug?: string, recentLimit?: number }} [options]
 */
export function groupForPicker(projects, options = {}) {
  const { activeSlug = "", recentLimit = DEFAULT_RECENT } = options;
  const visible = projects.filter((project) => !project.archived);
  const pinned = visible.filter((project) => project.pinned).sort(bySlug);
  const recent = sortProjects(visible.filter((p) => !p.pinned && p.slug !== activeSlug && p.lastChatAt), { field: "lastChatAt", asc: false }).slice(0, Math.max(0, recentLimit));
  return { pinned, recent, all: [...visible].sort(bySlug) };
}

/** Range of the first query word found in the slug, for the search highlight. @param {string} slug @param {string} query */
export function highlightRange(slug, query) {
  const text = normalizeText(slug);
  for (const word of words(query)) {
    const start = text.indexOf(word);
    if (start >= 0) return { start, end: start + word.length };
  }
  return null;
}

/** Same rule as the API; the server stays the authority. @param {unknown} text @returns {{ ok: boolean, value: string | null, error: string | null }} */
export function normalizeTagInput(text) {
  if (typeof text !== "string") return { ok: false, value: null, error: "not-text" };
  const value = text.trim().toLowerCase();
  if (!value) return { ok: false, value: null, error: "empty" };
  if (value.length > MAX_TAG_LENGTH) return { ok: false, value: null, error: "too-long" };
  return { ok: true, value, error: null };
}

/** Screen state fields, restored tolerantly: anything invalid falls back to the default, nothing throws. @param {unknown} raw */
export function fromScreenState(raw) {
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? /** @type {Record<string, any>} */ (raw) : {};
  const tags = Array.isArray(s.tags)
    ? [...new Set(s.tags.map(normalizeTagInput).filter((t) => t.ok).map((t) => t.value))].slice(0, MAX_TAGS)
    : [];
  return {
    query: typeof s.query === "string" ? s.query.slice(0, MAX_QUERY) : "",
    category: typeof s.category === "string" && /^[a-z0-9][a-z0-9-]*$/i.test(s.category) ? s.category : null,
    tags,
    showArchived: s.showArchived === true,
    sortField: SORT_FIELDS.includes(s.sortField) ? s.sortField : "lastChatAt",
    sortAsc: s.sortAsc === true,
    view: VIEWS.includes(s.view) ? s.view : "cards",
  };
}

/** Filters to the JSON-safe state the screen persists (same shape, sanitized). @param {unknown} filters */
export const toScreenState = (filters) => fromScreenState(filters);
