// @ts-check
// Sprint picker of the office board: button with the current selection and a panel with search, groups and toggles.
import { esc } from "../../shared/dom.js";
import { ALL } from "./scrum-board-model.js";
import { groupSprints, countCompleted, sprintGroupId, SPRINT_STATUS_LABEL } from "../../modules/design-scrum-sprint-model.js";

const pill = (/** @type {string | null} */ status) => (status ? `<span class="sb-state is-${status}">${SPRINT_STATUS_LABEL[status]}</span>` : "");

function optionHtml(sprint, selected) {
  const dates = sprint.startDate && sprint.endDate ? `<small>${esc(String(sprint.startDate).slice(5, 10))} a ${esc(String(sprint.endDate).slice(5, 10))}</small>` : "";
  return `<button type="button" role="option" aria-selected="${selected}" class="sb-option${selected ? " is-selected" : ""}" data-pick="${esc(sprint.id)}"><span class="sb-option-name">${selected ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ""}${esc(sprint.name)}</span>${dates}${pill(sprintGroupId(sprint))}</button>`;
}

/** List of options; the glue redraws only this part while the user types so the search keeps focus. */
export function pickerListHtml({ scrum, viewId, query, prefs }) {
  const groups = groupSprints(scrum.sprints || [], { query, hideCompleted: prefs.hideCompleted && !String(query).trim(), order: prefs.sprintOrder, selectedId: viewId });
  const all = String(query).trim() ? "" : `<button type="button" role="option" aria-selected="${viewId === ALL}" class="sb-option${viewId === ALL ? " is-selected" : ""}" data-pick="${ALL}"><span class="sb-option-name">${viewId === ALL ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ""}Todas as historias</span><small>${scrum.stories?.length || 0}</small></button>`;
  const body = groups.map((group) => `<div class="sb-group" role="group" aria-label="${group.label}"><div class="sb-group-head"><i class="fa-solid fa-${group.icon}" aria-hidden="true"></i> ${group.label} <span>${group.items.length}${group.items.length !== group.total ? ` de ${group.total}` : ""}</span></div>${group.items.map((sprint) => optionHtml(sprint, sprint.id === viewId)).join("")}</div>`).join("");
  return `${all}${body || '<p class="sb-empty">Nenhuma sprint encontrada.</p>'}`;
}

/** @param {{ scrum: any, viewId: string, open: boolean, query: string, prefs: any }} input */
export function sprintPickerHtml({ scrum, viewId, open, query, prefs }) {
  const sprint = (scrum.sprints || []).find((item) => item.id === viewId);
  const label = viewId === ALL ? "Todas as historias" : sprint?.name || "Sprint";
  const hidden = prefs.hideCompleted ? countCompleted(scrum.sprints || []) : 0;
  const panel = open ? `<div class="sb-picker-panel" role="dialog" aria-label="Escolher sprint">
    <div class="sb-picker-tools"><label class="sb-field"><span class="sb-sr">Buscar sprint</span><input type="search" data-picker-search placeholder="Numero ou nome" value="${esc(query)}" autocomplete="off" aria-label="Buscar sprint"></label>
      <button type="button" class="sb-btn" data-picker-order title="Ordem das sprints" aria-label="Ordem ${prefs.sprintOrder === "desc" ? "decrescente" : "crescente"}"><i class="fa-solid fa-arrow-${prefs.sprintOrder === "desc" ? "down-9-1" : "up-1-9"}" aria-hidden="true"></i></button></div>
    <label class="sb-check"><input type="checkbox" data-picker-hide${prefs.hideCompleted ? " checked" : ""}> Ocultar concluidas${hidden ? ` (${hidden})` : ""}</label>
    <div class="sb-picker-list" data-picker-list role="listbox">${pickerListHtml({ scrum, viewId, query, prefs })}</div></div>` : "";
  return `<div class="sb-picker"><button type="button" class="sb-picker-button" data-picker-toggle aria-haspopup="listbox" aria-expanded="${open}"><i class="fa-solid fa-flag-checkered" aria-hidden="true"></i><span>${esc(label)}</span>${pill(sprint ? sprintGroupId(sprint) : null)}<i class="fa-solid fa-chevron-${open ? "up" : "down"}" aria-hidden="true"></i></button>${panel}</div>`;
}
