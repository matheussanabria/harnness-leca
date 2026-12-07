// @ts-check
// Coluna (raia) do quadro: cabecalho recolhivel com contagem e pontos sempre visiveis.
// Recolher e apenas apresentacao: as historias continuam na raia e as regras de movimento nao mudam.
import { esc } from "../shared/dom.js";
import { renderStoryCard } from "./design-scrum-story-card.js";
import { isLaneCollapsed } from "./design-scrum-prefs-model.js";

/** Contagem e soma de pontos das historias estimadas de uma raia. */
export function laneTotals(items) {
  const estimated = items.filter((story) => story.points !== null && story.points !== undefined);
  return { count: items.length, estimated: estimated.length, points: estimated.reduce((total, story) => total + story.points, 0) };
}

function headHtml(lane, totals, collapsed, arrows) {
  const name = esc(lane.name);
  const state = collapsed ? "Expandir" : "Recolher";
  return `<div class="scrum-col-head"><div class="scrum-col-title">
    <button type="button" class="scrum-lane-toggle" aria-expanded="${!collapsed}" aria-label="${state} raia ${name}" title="${state} raia" onclick="toggleScrumLane('${esc(lane.id)}')"><i class="fa-solid fa-chevron-${collapsed ? "right" : "down"}" aria-hidden="true"></i></button>
    <button type="button" class="scrum-lane-drag" draggable="true" ondragstart="startScrumLaneDrag(event,'${esc(lane.id)}')" aria-label="Arrastar raia ${name}"><i class="fa-solid fa-grip-vertical" aria-hidden="true"></i></button>
    <i class="fa-solid fa-${esc(lane.icon)}" aria-hidden="true"></i><span class="scrum-col-name">${name}</span> <span class="scrum-col-count" title="Histórias">${totals.count}</span>${totals.estimated ? `<span class="scrum-col-points" title="Pontos">${totals.points} pts</span>` : ""}</div>
    <div class="scrum-lane-order-actions">${lane.active ? "" : '<span class="scrum-lane-state">Inativa</span>'}${lane.visible ? "" : '<span class="scrum-lane-state" title="Raia oculta na configuracao, mostrada porque tem historias">Oculta</span>'}${arrows}</div></div>`;
}

function arrowsHtml(lane, index, last) {
  const left = index === 0 || !lane.visible ? "disabled" : "";
  const right = index === last || !lane.visible ? "disabled" : "";
  const id = esc(lane.id);
  const name = esc(lane.name);
  return `<button type="button" ${left} onclick="moveScrumLane('${id}',-1)" aria-label="Mover raia ${name} para a esquerda"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button><button type="button" ${right} onclick="moveScrumLane('${id}',1)" aria-label="Mover raia ${name} para a direita"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`;
}

/**
 * @param {any} lane @param {any[]} items @param {{ index: number, last: number, scrum: any, prefs: any }} ctx
 */
export function renderLaneColumn(lane, items, { index, last, scrum, prefs }) {
  const collapsed = isLaneCollapsed(prefs, lane.id);
  const totals = laneTotals(items);
  const cards = collapsed ? "" : `<p class="scrum-lane-description">${esc(lane.description)}</p><div class="scrum-cards-container" ondragover="allowScrumStoryDrop(event,'${esc(lane.id)}')" ondrop="dropScrumStory(event,'${esc(lane.id)}')">${items.map((story) => renderStoryCard(story, scrum.epics || [], scrum.storyTransitions?.[story.id], scrum.lanes || [], prefs)).join("") || '<div class="scrum-empty-column">Nenhuma historia nesta etapa</div>'}</div>`;
  return `<section class="scrum-kanban-col${lane.active ? "" : " is-inactive"}${collapsed ? " is-collapsed" : ""}" data-lane-id="${esc(lane.id)}" style="--lane-color:${esc(lane.color)}" aria-label="Raia ${esc(lane.name)}" ondragover="allowScrumLaneDrop(event)" ondrop="dropScrumLane(event,'${esc(lane.id)}')">${headHtml(lane, totals, collapsed, arrowsHtml(lane, index, last))}${cards}</section>`;
}
