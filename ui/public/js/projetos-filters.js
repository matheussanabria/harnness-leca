// @ts-check
// EP-22.05: filter controls of the Projetos tab (category radiogroup, tag chips, archived switch, active filters).
// Strings only, no DOM access: the page wiring decides where each block goes. Data values are escaped with esc().
import { esc } from "./shared/dom.js";
import { NO_CATEGORY } from "./shared/projetos-model.js";

export const VISIBLE_TAGS = 12; // tags shown before "Mostrar todas"; selected tags are always shown
const icon = (/** @type {string} */ cls) => (cls ? `<i class="${esc(cls)}" aria-hidden="true"></i> ` : "");
const SEM_CATEGORIA = { id: NO_CATEGORY, label: "Sem categoria", icon: "fa-regular fa-circle" };

/** @typedef {{ query: string, category: string | null, tags: string[], showArchived: boolean }} Filters */

/** Number of filters the drawer controls (category, tags, archived); the search text has its own field. @param {Filters} filters */
export const countActive = (filters) => (filters.category ? 1 : 0) + filters.tags.length + (filters.showArchived ? 1 : 0);

/** Label and icon of a category id, as chips and cells show it. @param {string | null} id @param {any[]} taxonomy */
export function categoryOf(id, taxonomy) {
  if (id == null) return SEM_CATEGORIA;
  if (id === NO_CATEGORY) return SEM_CATEGORIA;
  return taxonomy.find((c) => c.id === id) || SEM_CATEGORIA;
}

function categoryChips(/** @type {Filters} */ filters, /** @type {any} */ facets, /** @type {any[]} */ taxonomy, /** @type {boolean} */ disabled) {
  const current = filters.category || "";
  let items = [{ id: "", key: "all", label: "Todas", icon: "" }, ...taxonomy.map((c) => ({ id: c.id, key: c.id, label: c.label, icon: c.icon })), { id: NO_CATEGORY, key: NO_CATEGORY, label: SEM_CATEGORIA.label, icon: SEM_CATEGORIA.icon }];
  // Without data (loading or error) only the chosen category is drawn, so the choice stays visible.
  if (!facets) items = items.filter((i) => i.id === "" || i.id === current);
  if (current && !items.some((i) => i.id === current)) items.push({ id: current, key: current, label: current, icon: "" });
  return items.map((i) => {
    const checked = i.id === current;
    const n = facets ? `<span class="pj-chip__n">${facets.categories[i.key] ?? 0}</span>` : "";
    return `<button type="button" role="radio" class="pj-chip" data-cat="${esc(i.id)}" aria-checked="${checked}" tabindex="${checked ? 0 : -1}"${disabled ? " disabled" : ""}>${icon(i.icon)}${esc(i.label)} ${n}</button>`;
  }).join("");
}

function tagChips(/** @type {Filters} */ filters, /** @type {any} */ facets, /** @type {boolean} */ expanded, /** @type {boolean} */ disabled) {
  const all = facets ? facets.tags : filters.tags.map((tag) => ({ tag, count: 0, empty: false }));
  const shown = expanded ? all : all.filter((t, i) => i < VISIBLE_TAGS || filters.tags.includes(t.tag));
  const chips = shown.map((t) => {
    const on = filters.tags.includes(t.tag);
    const dim = t.empty && !on; // a tag with no result is dimmed, never hidden
    const state = dim ? '<span class="sr-only"> (sem resultados)</span>' : "";
    const n = facets ? `<span class="pj-chip__n">${t.count}</span>` : "";
    return `<button type="button" class="pj-chip pj-chip--tag${dim ? " is-zero" : ""}" data-tag="${esc(t.tag)}" aria-pressed="${on}"${dim ? ' aria-disabled="true"' : ""}${disabled ? " disabled" : ""}>${icon("fa-solid fa-tag")}${esc(t.tag)}${state} ${n}</button>`;
  }).join("");
  const more = all.length > VISIBLE_TAGS
    ? `<button type="button" class="pj-link" data-action="toggle-tags" aria-expanded="${expanded}">${expanded ? "Mostrar menos" : `Mostrar todas (${all.length})`}</button>`
    : "";
  return chips + more;
}

/**
 * The filter block: category (one), tags (many, rule AND) and the archived switch.
 * `facets` is null while there is no data; the controls are then disabled and show only the chosen values.
 * @param {{ filters: Filters, facets: any, taxonomy: any[], expanded?: boolean, disabled?: boolean }} input
 */
export function renderFilters({ filters, facets, taxonomy, expanded = false, disabled = false }) {
  const tags = tagChips(filters, facets, expanded, disabled) || '<span class="pj-muted">Nenhuma tag cadastrada.</span>';
  return `<div class="pj-filter-row"><span class="pj-filter-label">Categoria</span><div class="pj-chips" role="radiogroup" aria-label="Categoria">${categoryChips(filters, facets, taxonomy, disabled)}</div></div>`
    + `<div class="pj-filter-row"><span class="pj-filter-label">Tags</span><div class="pj-chips" role="group" aria-label="Tags (o projeto precisa ter todas as escolhidas)">${tags}</div></div>`
    + `<label class="pj-check"><input type="checkbox" data-archived${filters.showArchived ? " checked" : ""}${disabled ? " disabled" : ""}> Mostrar arquivados</label>`;
}

/** Row of removable chips plus "Limpar filtros"; empty string when nothing is active. @param {Filters} filters @param {any[]} taxonomy */
export function renderActive(filters, taxonomy) {
  /** @type {{ kind: string, value: string, label: string }[]} */
  const items = [];
  if (filters.query.trim()) items.push({ kind: "query", value: "", label: `Busca: “${filters.query.trim()}”` });
  if (filters.category) items.push({ kind: "cat", value: filters.category, label: categoryOf(filters.category, taxonomy).label });
  for (const tag of filters.tags) items.push({ kind: "tag", value: tag, label: tag });
  if (filters.showArchived) items.push({ kind: "archived", value: "", label: "Arquivados" });
  if (!items.length) return "";
  const chips = items.map((i) => `<button type="button" class="pj-active-chip" data-remove="${i.kind}" data-value="${esc(i.value)}" aria-label="Remover filtro ${esc(i.label)}">${esc(i.label)} <i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`).join("");
  return `<span class="pj-filter-label">Filtros ativos</span>${chips}<button type="button" class="pj-link" data-action="clear-filters">Limpar filtros</button>`;
}
