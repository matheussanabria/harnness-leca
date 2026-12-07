// @ts-check
// Banner e quadro Kanban da sprint.
import { esc } from "../shared/dom.js";
import { ds } from "./design-scrum-store.js";
import { visibleStories } from "./design-scrum-filters.js";
import { renderSprintPicker } from "./design-scrum-sprint-picker.js";
import { renderLaneColumn } from "./design-scrum-lane-column.js";
import { renderBoardToolbar } from "./design-scrum-board-toolbar.js";
import { sprintGroupId, SPRINT_STATUS_LABEL } from "./design-scrum-sprint-model.js";

const BADGE_ICON = { active: "person-running", planned: "calendar-days", completed: "circle-check" };

export function renderSprintBanner(scrum) {
  const summary = scrum.summary || {};
  const currentFilter = ds.selectedSprintFilter || (scrum.activeSprintId ? "active" : "all");
  const isAll = currentFilter === "all";
  const activeSprint = summary.activeSprint || scrum.sprints?.[0] || { name: "Sprint 1", goal: "Sprint em andamento" };
  const currentSprint = isAll ? null : (scrum.sprints?.find((s) => s.id === currentFilter) || activeSprint);

  const group = sprintGroupId(currentSprint);
  const badgeHtml = isAll
    ? '<span class="scrum-badge-active"><i class="fa-solid fa-layer-group"></i> TODAS AS SPRINTS</span>'
    : `<span class="scrum-badge-active sprint-badge-${group}"><i class="fa-solid fa-${BADGE_ICON[group]}"></i> SPRINT ${esc(SPRINT_STATUS_LABEL[group]).toUpperCase()}</span>`;

  const titleHtml = isAll ? "Visão Geral de Todas as Sprints" : esc(currentSprint?.name || "Sprint");
  const goalHtml = isAll
    ? "Exibindo todas as histórias do projeto distribuídas nas etapas."
    : `<b>Meta:</b> ${esc(currentSprint?.goal || "Sem meta declarada.")} ${currentSprint?.startDate && currentSprint?.endDate ? `<span><i class="fa-regular fa-calendar"></i> ${esc(currentSprint.startDate)} ate ${esc(currentSprint.endDate)}</span>` : ""}`;

  const sprintPointsDone = isAll
    ? (scrum.stories || []).filter((s) => s.status === "done").reduce((t, s) => t + (s.points || 0), 0)
    : (summary.sprintPointsDone || 0);
  const sprintPointsTotal = isAll
    ? (scrum.stories || []).reduce((t, s) => t + (s.points || 0), 0)
    : (summary.sprintPointsTotal || 0);
  const sprintPercent = sprintPointsTotal ? Math.round((sprintPointsDone / sprintPointsTotal) * 100) : 0;

  return `<div class="scrum-sprint-banner"><div class="scrum-sprint-banner-row">
    <div><div class="scrum-sprint-heading">${badgeHtml}${renderSprintPicker(scrum, currentFilter)}</div>
      <h2>${titleHtml}</h2><div class="scrum-sprint-goal">${goalHtml}</div></div>
    <div class="scrum-sprint-controls"><div class="sprint-stats-box"><small>${isAll ? "Progresso Global" : "Progresso da Sprint"}</small><b>${sprintPointsDone} / ${sprintPointsTotal} <span>pts (${sprintPercent}%)</span></b><div class="scorecard-progress-bar"><div class="scorecard-progress-fill" style="width:${sprintPercent}%"></div></div></div>
      <div class="scrum-button-group"><button type="button" class="btn-card-action" onclick="openLaneConfigModal()"><i class="fa-solid fa-sliders"></i> Configurar raias</button><button type="button" class="btn-card-action" onclick="openStatusMappingModal()"><i class="fa-solid fa-shuffle"></i> Mapear status</button><button type="button" class="btn-card-action" onclick="openNewStoryModal()"><i class="fa-solid fa-plus"></i> Nova historia</button><button type="button" class="btn-card-action" onclick="openNewSprintModal()"><i class="fa-regular fa-calendar-plus"></i> Nova sprint</button></div></div>
  </div></div>`;
}

export function renderSprintKanban(scrum) {
  const stories = visibleStories(scrum, { scope: "sprint" });
  const prefs = ds.viewPrefs;

  // Raia oculta na configuracao mas com historias: aparece (marcada), senao os cards somem sem aviso.
  const visibleLanes = (scrum.lanes || []).filter((lane) => lane.visible || stories.some((story) => story.laneId === lane.id));
  const columns = visibleLanes.map((lane, index) => renderLaneColumn(lane, stories.filter((story) => story.laneId === lane.id), { index, last: visibleLanes.length - 1, scrum, prefs })).join("");
  return `<div class="scrum-sprint-view density-${esc(prefs.density)}">${renderSprintBanner(scrum)}${renderBoardToolbar()}<div class="scrum-kanban-board">${columns}</div></div>`;
}
