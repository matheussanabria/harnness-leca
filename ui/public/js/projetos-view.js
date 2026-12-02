// @ts-check
// EP-22.05: markup of the project list (table, cards, states, counter). Receives ready data and returns strings;
// every value that comes from the data is escaped with esc(). No state and no events here.
import { esc } from "./shared/dom.js";
import { categoryOf } from "./projetos-filters.js";

export const MAX_TAGS_SHOWN = 3; // the rest collapses into a "+N" pill
const ic = (/** @type {string} */ cls) => `<i class="${cls}" aria-hidden="true"></i>`;

/** dd/mm/aaaa, or a text when the project has no chat yet. @param {string | null} iso */
export function formatDate(iso) {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? "sem conversas" : new Date(time).toLocaleDateString("pt-BR");
}

/** Up to 3 tags and a "+N" pill that names the hidden ones. @param {string[]} tags */
export function renderTags(tags) {
  if (!tags.length) return '<span class="pj-muted">sem tags</span>';
  const shown = tags.slice(0, MAX_TAGS_SHOWN).map((t) => `<span class="pj-tag">${esc(t)}</span>`).join("");
  const hidden = tags.slice(MAX_TAGS_SHOWN);
  const more = hidden.length ? `<span class="pj-tag pj-tag--more" title="${esc(hidden.join(", "))}" aria-label="mais ${hidden.length}: ${esc(hidden.join(", "))}">+${hidden.length}</span>` : "";
  return `<span class="pj-tags">${shown}${more}</span>`;
}

/** @param {number} pending */
const reviews = (pending) => (pending > 0 ? `<span class="pj-pill pj-pill--warn">${ic("fa-solid fa-circle-exclamation")} ${pending} pendentes</span>` : `<span class="pj-pill pj-pill--ok">${ic("fa-solid fa-check")} em dia</span>`);

/** Category with icon and text, so the colour is never the only cue. */
function category(/** @type {any} */ project, /** @type {any[]} */ taxonomy) {
  const c = categoryOf(project.category, taxonomy);
  return `<span class="pj-cat pj-cat--${esc(c.id)}">${ic(esc(c.icon))} ${esc(c.label)}</span>`;
}

/** Name with the "ativo", pinned and archived marks. */
function nameOf(/** @type {any} */ project, /** @type {string} */ activeSlug) {
  return `<span class="pj-name">${esc(project.slug)}</span>`
    + (project.slug === activeSlug ? ' <span class="pj-pill pj-pill--active">ativo</span>' : "")
    + (project.pinned ? ` <span class="pj-pin" title="Fixado">${ic("fa-solid fa-thumbtack")}<span class="sr-only">fixado</span></span>` : "")
    + (project.archived ? ' <span class="pj-pill">arquivado</span>' : "");
}

/** "..." menu: the actions exist but stay disabled and labelled until EP-22.06. @param {string} slug */
function menu(slug) {
  const item = (/** @type {string} */ icon, /** @type {string} */ text) => `<button type="button" class="pj-menu__item" disabled aria-disabled="true">${ic(icon)} ${text} <span class="pj-muted">(em breve)</span></button>`;
  return `<details class="pj-menu"><summary class="pj-btn pj-btn--icon" aria-label="Mais ações de ${esc(slug)}" title="Mais ações">${ic("fa-solid fa-ellipsis")}</summary>`
    + `<div class="pj-menu__list" role="group" aria-label="Ações de ${esc(slug)}">${item("fa-solid fa-tags", "Editar categoria e tags")}${item("fa-solid fa-thumbtack", "Fixar")}${item("fa-solid fa-box-archive", "Arquivar")}</div></details>`;
}

const openButton = (/** @type {string} */ slug) => `<button type="button" class="pj-btn pj-btn--primary" data-open="${esc(slug)}" aria-label="Abrir ${esc(slug)}">Abrir ${ic("fa-solid fa-arrow-right")}</button>`;

const COLUMNS = [
  { field: "slug", label: "Projeto" }, { field: "", label: "Categoria" }, { field: "", label: "Tags" },
  { field: "chatCount", label: "Conversas" }, { field: "lastChatAt", label: "Último chat" }, { field: "pendingReviews", label: "Revisões" },
];

/** @param {{ projects: any[], taxonomy: any[], activeSlug: string, sortField: string, sortAsc: boolean }} input */
export function renderTable({ projects, taxonomy, activeSlug, sortField, sortAsc }) {
  const head = COLUMNS.map((c) => {
    if (!c.field) return `<th scope="col">${c.label}</th>`;
    const on = c.field === sortField;
    const arrow = on ? (sortAsc ? "fa-arrow-up" : "fa-arrow-down") : "fa-sort";
    return `<th scope="col" aria-sort="${on ? (sortAsc ? "ascending" : "descending") : "none"}"><button type="button" class="pj-sort" data-sort="${c.field}">${c.label} ${ic(`fa-solid ${arrow}`)}</button></th>`;
  }).join("") + '<th scope="col">Ações</th>';
  const rows = projects.map((p) => `<tr><th scope="row">${nameOf(p, activeSlug)}</th><td>${category(p, taxonomy)}</td><td>${renderTags(p.tags || [])}</td>`
    + `<td class="pj-num">${p.chatCount || 0}</td><td>${formatDate(p.lastChatAt)}</td><td>${reviews(p.pendingReviews || 0)}</td><td class="pj-actions">${openButton(p.slug)}${menu(p.slug)}</td></tr>`).join("");
  return `<div class="pj-table-wrap"><table class="pj-table"><caption class="sr-only">Projetos</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** @param {{ projects: any[], taxonomy: any[], activeSlug: string }} input */
export function renderCards({ projects, taxonomy, activeSlug }) {
  const cards = projects.map((p) => `<li class="pj-card"><div class="pj-card__head">${nameOf(p, activeSlug)}</div>`
    + `<div>${category(p, taxonomy)}</div><div>${renderTags(p.tags || [])}</div>`
    + `<p class="pj-card__meta">${p.chatCount || 0} conversas · último chat ${formatDate(p.lastChatAt)}</p><div>Revisões: ${reviews(p.pendingReviews || 0)}</div>`
    + `<div class="pj-actions">${openButton(p.slug)}${menu(p.slug)}</div></li>`).join("");
  return `<ul class="pj-cards" aria-label="Projetos">${cards}</ul>`;
}

/** Placeholder shapes while GET /api/projects answers (a cold cache can take seconds). */
export function renderSkeleton() {
  return `<div class="pj-skeleton" role="status" aria-label="Carregando projetos">${'<span class="pj-skeleton__row"></span>'.repeat(6)}</div>`;
}

/** @param {"error" | "empty-all" | "empty-filter"} kind */
export function renderState(kind) {
  const btn = (/** @type {string} */ action, /** @type {string} */ icon, /** @type {string} */ text) => `<button type="button" class="pj-btn" data-action="${action}">${ic(icon)} ${text}</button>`;
  if (kind === "error") return `<div class="pj-state" role="alert">${ic("fa-solid fa-triangle-exclamation")}<p>Não foi possível carregar os projetos.</p>${btn("retry", "fa-solid fa-rotate-right", "Tentar de novo")}</div>`;
  if (kind === "empty-all") return `<div class="pj-state">${ic("fa-regular fa-folder-open")}<p>Nenhum projeto ainda.</p><p class="pj-muted">Copie a pasta <code>projects/_template</code> para criar o primeiro.</p></div>`;
  return `<div class="pj-state">${ic("fa-solid fa-filter-circle-xmark")}<p>Nenhum projeto com esses filtros.</p>${btn("clear-filters", "fa-solid fa-xmark", "Limpar filtros")}</div>`;
}

/** @param {number} count */
export const invalidNotice = (count) => (count > 0 ? `${ic("fa-solid fa-circle-info")} ${count} ${count === 1 ? "projeto com metadados inválidos" : "projetos com metadados inválidos"}; ${count === 1 ? "aparece" : "aparecem"} como "Sem categoria".` : "");

/** Text of the live region. @param {number} shown @param {number} total */
export const counterText = (shown, total) => `Mostrando ${shown} de ${total} ${total === 1 ? "projeto" : "projetos"}`;
