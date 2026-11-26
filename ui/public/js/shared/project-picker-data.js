// @ts-check
// EP-22.04: data of the project picker (load, reduced list, sections) and the switch through the page <select>.
import { filterProjects, groupForPicker, highlightRange, normalizeText, sortProjects } from "./projetos-model.js";

const blank = (/** @type {string} */ slug, /** @type {string} */ name) => ({
  slug, name, category: null, tags: [name], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, extra: true,
});

/** The list the page <select> already offers, for when the API is not available. @param {{ value: string, label: string }[]} options */
export const reducedProjects = (options) => options.filter((o) => o.value).map((o) => blank(o.value, o.label.trim() || o.value));

/** API projects plus the select entries the API does not know (the personal workspace). @param {any[]} projects @param {{ value: string, label: string }[]} options */
export function mergeWithOptions(projects, options) {
  const known = new Set(projects.map((p) => p.slug));
  return [...projects, ...reducedProjects(options).filter((p) => !known.has(p.slug))];
}

/** @param {(url: string) => Promise<any>} fetchImpl @returns {Promise<{ ok: false } | { ok: true, projects: any[], taxonomy: any[] }>} */
export async function fetchProjects(fetchImpl) {
  try {
    const response = await fetchImpl("/api/projects");
    const body = response.ok ? await response.json() : null;
    if (!body || !Array.isArray(body.projects)) return { ok: false };
    return { ok: true, projects: body.projects, taxonomy: Array.isArray(body.taxonomy) ? body.taxonomy : [] };
  } catch {
    return { ok: false };
  }
}

const label = (/** @type {any} */ project) => project.name || project.slug;

/**
 * Sections of the panel. Without text: Fixados, Recentes and Todos; with text: one Resultados list.
 * Reduced mode (no API) searches by name only and has no pinned or recent groups.
 * @param {{ projects: any[], taxonomy?: any[], query?: string, category?: string | null, activeSlug?: string, reduced?: boolean }} input
 */
export function buildSections({ projects, taxonomy = [], query = "", category = null, activeSlug = "", reduced = false }) {
  const text = query.trim();
  const tax = { categories: taxonomy };
  const item = (/** @type {any} */ project) => ({ project, range: text ? highlightRange(label(project), text) : null });
  const section = (/** @type {string} */ id, /** @type {string} */ title, /** @type {any[]} */ list) => ({ id, title, items: list.map(item) });
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  const visible = reduced
    ? projects.filter((p) => words.every((w) => normalizeText(`${p.slug} ${label(p)}`).includes(w)))
    : filterProjects(projects, { query: text, category }, tax);
  // Reduced mode keeps the order of the select. Otherwise projects go by slug, and the personal workspace (an extra
  // entry that comes only from the select) stays after them.
  const ordered = reduced ? visible : sortProjects(visible, { field: "slug", asc: true }).sort((a, b) => Number(Boolean(a.extra)) - Number(Boolean(b.extra)));
  /** @type {ReturnType<typeof section>[]} */
  let sections = [];
  if (text) {
    if (ordered.length) sections = [section("results", `Resultados (${ordered.length})`, ordered)];
  } else if (ordered.length) {
    const groups = reduced ? { pinned: [], recent: [] } : groupForPicker(visible, { activeSlug });
    sections = [
      section("pinned", "Fixados", groups.pinned),
      section("recent", "Recentes", groups.recent),
      section("all", `Todos (${ordered.length})`, ordered),
    ].filter((s) => s.items.length);
  }
  return { sections, count: ordered.length };
}

/**
 * Switches by setting the page <select> and firing its change event, so the page keeps its own rules:
 * unsaved-changes dialog (save, discard, cancel), block while an answer streams, layout save and restore.
 * @param {any} select @param {string} slug @param {{ current?: string }} [options]
 * @returns {boolean} true when a switch was requested
 */
export function chooseProject(select, slug, { current = select.value } = {}) {
  if (!slug || select.disabled || slug === current) return false;
  if (![...select.options].some((o) => o.value === slug)) {
    const option = select.ownerDocument.createElement("option");
    option.value = slug;
    option.textContent = slug;
    select.append(option);
  }
  select.value = slug;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
