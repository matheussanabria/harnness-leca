// @ts-check
// EP-22.04: markup of the project picker. Strings only; every value that comes from data is escaped.
import { esc } from "./dom.js";

const NO_CATEGORY = { id: "none", label: "Sem categoria", icon: "fa-regular fa-circle" };
const icon = (/** @type {string} */ cls) => `<i class="${esc(cls)}" aria-hidden="true"></i>`;

export function renderTrigger({ label = "" } = {}) {
  // The initial shows only where the button is too narrow for the name (the rail of the side menu).
  const initial = `<span class="hp-initial" aria-hidden="true">${esc([...label.trim()][0]?.toUpperCase() || "?")}</span>`;
  return `${icon("fa-solid fa-folder-open")}${initial}<span class="hp-trigger__name">${esc(label || "Escolher projeto")}</span><kbd class="hp-kbd">Ctrl K</kbd>`;
}

/** Category chips; none in reduced mode. @param {{ taxonomy: any[], category: string | null }} state */
export function renderChips({ taxonomy, category }) {
  const chip = (/** @type {string} */ id, /** @type {string} */ inner) =>
    `<button type="button" class="hp-chip" data-category="${esc(id)}" aria-pressed="${(category || "") === id}">${inner}</button>`;
  return chip("", "Todas") + taxonomy.map((c) => chip(c.id, `${icon(c.icon)} ${esc(c.label)}`)).join("");
}

/** Fixed frame of the dialog: search field, chips, result region and hints. */
export function renderPanel({ taxonomy = /** @type {any[]} */ ([]), category = /** @type {string | null} */ (null), reduced = false }) {
  const chips = reduced ? "" : `<div class="hp-chips" role="group" aria-label="Categoria">${renderChips({ taxonomy, category })}</div>`;
  return `<div class="hp-search">${icon("fa-solid fa-magnifying-glass")}<input class="hp-input" type="text" role="combobox" aria-expanded="true" aria-controls="hp-list" aria-autocomplete="list" aria-label="Buscar projeto" placeholder="Buscar projeto ou tag…" autocomplete="off" spellcheck="false"><button type="button" class="hp-close" data-action="close" aria-label="Fechar">${icon("fa-solid fa-xmark")}</button></div>`
    + `${chips}<p class="hp-count" role="status" aria-live="polite"></p><div class="hp-body"></div>`
    + `<a class="hp-all" href="/projetos">${icon("fa-solid fa-table-cells")} Ver todos os projetos</a>`
    + `<div class="hp-hints" aria-hidden="true"><span>${icon("fa-solid fa-arrow-up")} ${icon("fa-solid fa-arrow-down")} mover</span><span><kbd class="hp-kbd">Enter</kbd> abrir</span><span><kbd class="hp-kbd">Esc</kbd> fechar</span></div>`;
}

function name(/** @type {any} */ project, /** @type {{ start: number, end: number } | null} */ range) {
  const text = project.name || project.slug;
  if (!range) return esc(text);
  return `${esc(text.slice(0, range.start))}<mark>${esc(text.slice(range.start, range.end))}</mark>${esc(text.slice(range.end))}`;
}

function option(/** @type {any} */ item, /** @type {number} */ index, /** @type {any} */ state) {
  const { project, range } = item;
  const found = state.taxonomy.find((/** @type {any} */ c) => c.id === project.category);
  const category = project.extra ? null : found || NO_CATEGORY;
  const active = index === state.activeIndex;
  return `<div class="hp-option${active ? " is-active" : ""}" role="option" id="hp-opt-${index}" aria-selected="${active}" data-slug="${esc(project.slug)}">`
    + `${icon(project.pinned ? "fa-solid fa-thumbtack" : "fa-regular fa-folder")}<span class="hp-option__name">${name(project, range)}</span>`
    + (project.slug === state.activeSlug ? '<span class="hp-pill">ativo</span>' : "")
    + (category && !state.reduced ? `<span class="hp-cat hp-cat--${esc(category.id)}">${icon(category.icon)} ${esc(category.label)}</span>` : "")
    + "</div>";
}

const retry = `<button type="button" class="hp-btn" data-action="retry">${icon("fa-solid fa-rotate-right")} Tentar de novo</button>`;

/** Result region for the current state: loading, error, empty or the grouped list. @param {any} state */
export function renderBody(state) {
  const { status, sections = [], query = "" } = state;
  let top = "";
  if (status === "error") {
    if (!sections.length && !query) return `<div class="hp-state">${icon("fa-solid fa-triangle-exclamation")}<p>Não foi possível carregar os projetos.</p>${retry}</div>`;
    top = `<div class="hp-banner">${icon("fa-solid fa-triangle-exclamation")}<span>Categorias e fixados indisponíveis.</span>${retry}</div>`;
  } else if (status === "loading") {
    if (!sections.length) return `<div class="hp-skeleton" aria-label="Carregando projetos"><span></span><span></span><span></span><span></span></div>`;
    top = `<p class="hp-banner">${icon("fa-solid fa-spinner")}<span>Carregando categorias…</span></p>`;
  }
  if (!sections.length) {
    const what = query ? `com “${esc(query)}”` : "nesta categoria";
    const create = query.trim() ? `<button type="button" class="hp-btn" data-action="create">${icon("fa-solid fa-plus")} Criar projeto “${esc(query.trim())}”</button>` : "";
    return `${top}<div class="hp-state"><p>Nenhum projeto ${what}.</p>${create}<button type="button" class="hp-btn" data-action="clear">${icon("fa-solid fa-xmark")} Limpar busca</button></div>`;
  }
  let index = 0;
  const groups = sections.map((/** @type {any} */ s) =>
    `<div role="group" aria-labelledby="hp-group-${esc(s.id)}"><div class="hp-group" id="hp-group-${esc(s.id)}">${esc(s.title)}</div>`
    + s.items.map((/** @type {any} */ item) => option(item, index++, state)).join("") + "</div>");
  return `${top}<div class="hp-list" id="hp-list" role="listbox" aria-label="Projetos">${groups.join("")}</div>`;
}
