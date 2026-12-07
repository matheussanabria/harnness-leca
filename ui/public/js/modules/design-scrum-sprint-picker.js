// @ts-check
// Seletor de sprints: botao com a selecao atual e painel com busca, grupos, toggle de concluidas e ordem.
import { esc } from "../shared/dom.js";
import { ds } from "./design-scrum-store.js";
import { groupSprints, countCompleted, sprintGroupId, sprintSelectionLabel, SPRINT_STATUS_LABEL } from "./design-scrum-sprint-model.js";

function selectedSprintId(scrum, filter) {
  if (filter === "all") return null;
  return filter === "active" ? scrum.activeSprintId : filter;
}

function statusPill(status) {
  return status ? `<span class="sprint-state sprint-state-${status}">${SPRINT_STATUS_LABEL[status]}</span>` : "";
}

function optionHtml(sprint, selected) {
  const group = sprintGroupId(sprint);
  const dates = sprint.startDate && sprint.endDate ? `<small>${esc(sprint.startDate.slice(5))} a ${esc(sprint.endDate.slice(5))}</small>` : "";
  return `<button type="button" role="option" aria-selected="${selected}" class="sprint-option${selected ? " is-selected" : ""}" onclick="pickScrumSprint('${esc(sprint.id)}')">
    <span class="sprint-option-name">${selected ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ""}${esc(sprint.name)}</span>${dates}${statusPill(group)}</button>`;
}

/** Lista de opcoes; redesenhada sozinha durante a digitacao para manter o foco na busca. */
export function renderSprintPickerList(scrum, filter, query) {
  const prefs = ds.viewPrefs;
  const selectedId = selectedSprintId(scrum, filter);
  const groups = groupSprints(scrum.sprints || [], { query, hideCompleted: prefs.hideCompleted && !query.trim(), order: prefs.sprintOrder, selectedId });
  const allOption = `<button type="button" role="option" aria-selected="${filter === "all"}" class="sprint-option${filter === "all" ? " is-selected" : ""}" onclick="pickScrumSprint('all')"><span class="sprint-option-name">${filter === "all" ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ""}Todas as sprints</span><small>${scrum.stories?.length || 0} histórias</small></button>`;
  const body = groups.map((group) => `<div class="sprint-group" role="group" aria-label="${group.label}">
    <div class="sprint-group-head"><i class="fa-solid fa-${group.icon}" aria-hidden="true"></i> ${group.label} <span>${group.items.length}${group.items.length !== group.total ? ` de ${group.total}` : ""}</span></div>
    ${group.items.map((sprint) => optionHtml(sprint, sprint.id === selectedId)).join("")}</div>`).join("");
  return `${query.trim() ? "" : allOption}${body || '<div class="sprint-empty">Nenhuma sprint encontrada.</div>'}`;
}

export function renderSprintPicker(scrum, filter) {
  const { open, query } = ds.sprintPicker;
  const prefs = ds.viewPrefs;
  const current = sprintSelectionLabel(scrum, filter);
  const hiddenCount = prefs.hideCompleted ? countCompleted(scrum.sprints || []) : 0;
  const panel = open ? `<div class="sprint-picker-panel" role="dialog" aria-label="Escolher sprint">
    <div class="sprint-picker-tools">
      <label class="scrum-filter-field"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span class="sr-only">Buscar sprint</span>
        <input type="search" id="sprintPickerSearch" class="chats-search-input" placeholder="Número ou nome" value="${esc(query)}" oninput="onSprintPickerSearch(this.value)" autocomplete="off"></label>
      <button type="button" class="btn-card-action" onclick="toggleSprintOrder()" title="Ordem das sprints" aria-label="Ordem ${prefs.sprintOrder === "desc" ? "decrescente" : "crescente"}"><i class="fa-solid fa-arrow-${prefs.sprintOrder === "desc" ? "down-9-1" : "up-1-9"}" aria-hidden="true"></i></button>
    </div>
    <label class="scrum-filter-toggle"><input type="checkbox" ${prefs.hideCompleted ? "checked" : ""} onchange="toggleHideCompletedSprints()"><span>Ocultar concluídas${hiddenCount ? ` (${hiddenCount})` : ""}</span></label>
    <div class="sprint-picker-list" id="sprintPickerList" role="listbox">${renderSprintPickerList(scrum, filter, query)}</div></div>` : "";
  return `<div class="sprint-picker">
    <button type="button" class="sprint-picker-button" aria-haspopup="listbox" aria-expanded="${open}" onclick="toggleSprintPicker()">
      <i class="fa-solid fa-flag-checkered" aria-hidden="true"></i><span>${esc(current.name)}</span>${statusPill(current.status)}<i class="fa-solid fa-chevron-${open ? "up" : "down"}" aria-hidden="true"></i></button>${panel}</div>`;
}
