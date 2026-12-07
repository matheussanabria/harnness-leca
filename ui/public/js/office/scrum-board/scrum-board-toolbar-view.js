// @ts-check
// Toolbar of the office board: filters (ID or title, assignee, priority, lane) and display controls.
import { esc } from "../../shared/dom.js";
import { listStoryAssignees, listStoryPriorities, activeFilterCount } from "../../modules/design-scrum-filters.js";

const option = (/** @type {string} */ value, /** @type {string} */ label, /** @type {string} */ current) => `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`;

function segmented(label, attr, current, options) {
  return `<div class="sb-segmented" role="group" aria-label="${label}">${options.map(({ value, icon, text }) => `<button type="button" class="${current === value ? "is-active" : ""}" aria-pressed="${current === value}" title="${text}" aria-label="${text}" ${attr}="${value}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i></button>`).join("")}</div>`;
}

/** @param {{ scrum: any, prefs: any, filters: any, filtersOpen: boolean }} input */
export function toolbarHtml({ scrum, prefs, filters, filtersOpen }) {
  const count = activeFilterCount(filters);
  const stories = scrum.stories || [];
  const panel = filtersOpen ? `<div class="sb-filters" role="search" aria-label="Filtros de historias">
    <label class="sb-field"><i class="fa-solid fa-user" aria-hidden="true"></i><span class="sb-sr">Responsavel</span><select data-filter="assignee">${[option("all", "Todos os responsaveis", filters.assignee), ...listStoryAssignees(stories).map((item) => option(item, item, filters.assignee))].join("")}</select></label>
    <label class="sb-field"><i class="fa-solid fa-flag" aria-hidden="true"></i><span class="sb-sr">Prioridade</span><select data-filter="priority">${[option("all", "Todas as prioridades", filters.priority), ...listStoryPriorities(stories).map((item) => option(item, item, filters.priority))].join("")}</select></label>
    <label class="sb-field"><i class="fa-solid fa-table-columns" aria-hidden="true"></i><span class="sb-sr">Situacao</span><select data-filter="lane">${[option("all", "Todas as situacoes", filters.lane), ...(scrum.lanes || []).map((lane) => option(lane.id, lane.name, filters.lane))].join("")}</select></label>
    <label class="sb-check"><input type="checkbox" data-filter="onlyImpediments"${filters.onlyImpediments ? " checked" : ""}> So impedidas</label>
    <button type="button" class="sb-btn" data-filters-clear${count ? "" : " disabled"}><i class="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i> Limpar${count ? ` (${count})` : ""}</button></div>` : "";
  return `<div class="sb-toolbar" role="toolbar" aria-label="Visualizacao do quadro">
    <label class="sb-field sb-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span class="sb-sr">Buscar por ID ou titulo</span><input type="search" data-filter="query" placeholder="ID ou titulo" value="${esc(filters.query)}" autocomplete="off" aria-label="Buscar por ID ou titulo"></label>
    <button type="button" class="sb-btn${count ? " is-primary" : ""}" data-filters-toggle aria-expanded="${filtersOpen}" title="Filtros"><i class="fa-solid fa-filter" aria-hidden="true"></i>${count ? ` ${count}` : ""}</button>
    <div class="sb-segmented" role="group" aria-label="Raias"><button type="button" data-lanes-all="expand" title="Expandir todas as raias" aria-label="Expandir todas as raias"><i class="fa-solid fa-angles-down" aria-hidden="true"></i></button><button type="button" data-lanes-all="collapse" title="Recolher todas as raias" aria-label="Recolher todas as raias"><i class="fa-solid fa-angles-up" aria-hidden="true"></i></button></div>
    ${segmented("Modo dos cards", "data-card-mode", prefs.cardMode, [{ value: "compact", icon: "bars", text: "Cards compactos" }, { value: "expanded", icon: "table-list", text: "Cards expandidos" }])}
    ${segmented("Densidade", "data-density", prefs.density, [{ value: "comfortable", icon: "expand", text: "Densidade confortavel" }, { value: "compact", icon: "compress", text: "Densidade compacta" }])}
    ${panel}</div>`;
}
