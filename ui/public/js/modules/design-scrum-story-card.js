// @ts-check
// Cartao da historia: modo compacto (ID, titulo, pontos) e expandido (metadados e acoes). Abrir detalhes e editar sao acoes explicitas.
import { esc } from "../shared/dom.js";
import { isCardExpanded } from "./design-scrum-prefs-model.js";

function icon(name, label = "") {
  return `<i class="fa-solid fa-${name}" aria-hidden="true"></i>${label ? ` ${label}` : ""}`;
}

function stepButtons(story, previous, next) {
  const id = esc(story.id);
  const key = esc(story.key);
  return `<button type="button" class="btn-step-col story-drag-handle" aria-label="Arrastar ${key} para outra etapa" title="Arrastar historia"><i class="fa-solid fa-grip-vertical" aria-hidden="true"></i></button>
    <button type="button" class="btn-step-col" ${previous ? "" : "disabled"} onclick="moveScrumStoryByStep('${id}',-1)" aria-label="Mover ${key} para etapa anterior${previous ? `: ${esc(previous.name)}` : ""}"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
    <button type="button" class="btn-step-col" ${next ? "" : "disabled"} onclick="moveScrumStoryByStep('${id}',1)" aria-label="Mover ${key} para proxima etapa${next ? `: ${esc(next.name)}` : ""}"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`;
}

function extraButtons(story, blocked) {
  const id = esc(story.id);
  return `<button type="button" class="btn-step-col story-impediment-toggle${blocked ? " is-blocked" : ""}" onclick="toggleStoryImpedimentById('${id}')" title="${blocked ? "Resolver impedimento" : "Marcar impedimento"}" aria-label="${blocked ? "Resolver impedimento" : "Marcar impedimento"}">${icon("triangle-exclamation")}</button>
    <button type="button" class="btn-step-col" onclick="openEditStoryById('${id}')" title="Editar historia" aria-label="Editar historia">${icon("pen")}</button>
    <button type="button" class="btn-step-col" onclick="sendStoryToChatById('${id}')" title="Enviar ao chat" aria-label="Enviar ao chat">${icon("message")}</button>`;
}

function metaHtml(story, epic, blocked, blockedReason) {
  const criteria = story.acceptanceCriteriaCount ?? story.acceptanceCriteria?.length ?? 0;
  const relations = story.relationshipCount ?? story.relationships?.length ?? 0;
  const blockers = (story.relationships || []).filter((item) => item.direction === "inward" && item.relation.toLowerCase().includes("blocked")).length;
  const priorityClass = story.priority ? `priority-${esc(story.priority)}` : "";
  return `${epic ? `<span class="story-epic-chip" style="--epic-color:${esc(epic.color || "#6366f1")}">${esc(epic.title)}</span>` : ""}
    <div class="story-card-source-status">${icon("circle-dot")} ${esc(story.sourceStatus?.name || "Status local")}</div>
    ${story.assignee ? `<div class="story-card-assignee" title="Responsável">${icon("user")} ${esc(story.assignee)}</div>` : ""}
    <div class="story-card-signals">
      ${blocked ? `<span class="story-impediment-badge" title="${esc(blockedReason)}">${icon("triangle-exclamation", "Impedida")}</span>` : ""}
      ${story.priority ? `<span class="${priorityClass}">${icon("flag")} ${esc(story.priority)}</span>` : ""}
      <span title="Criterios de aceite">${icon("list-check")} ${criteria}</span>
      ${blockers ? `<span title="Bloqueadores">${icon("ban")} ${blockers}</span>` : ""}
      ${relations ? `<span title="Dependencias e relacionamentos">${icon("link")} ${relations}</span>` : ""}
    </div>`;
}

/**
 * @param {any} story @param {any[]} [epics] @param {any} [transitions] @param {any[]} [lanes]
 * @param {{ cardMode: string, cardOverrides: string[] }} [prefs] sem preferencias o card sai expandido (compatibilidade)
 */
export function renderStoryCard(story, epics = [], transitions = {}, lanes = [], prefs) {
  const expanded = prefs ? isCardExpanded(prefs, story.id) : true;
  const epic = epics.find((item) => item.id === story.epicId);
  const blocked = Boolean(story.impediment?.active);
  const blockedReason = blocked ? story.impediment?.reason || "Sem motivo informado." : "";
  const previous = lanes.find((lane) => lane.id === (transitions || {}).backward);
  const next = lanes.find((lane) => lane.id === (transitions || {}).forward);
  const hasPoints = story.points !== null && story.points !== undefined;
  const flag = blocked && !expanded ? `<span class="story-impediment-badge" title="${esc(blockedReason)}">${icon("triangle-exclamation")}</span>` : "";
  return `
    <article class="scrum-story-card ${expanded ? "is-expanded" : "is-compact"}" id="story_${esc(story.id)}" tabindex="0" draggable="true"
      ondragstart="startScrumStoryDrag(event,'${esc(story.id)}','${esc(story.laneId)}')" ondragend="endScrumStoryDrag()"
      onclick="openStoryDetailsById('${esc(story.id)}')"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openStoryDetailsById('${esc(story.id)}')}"
      aria-label="Abrir detalhes de ${esc(story.key)}">
      <div class="story-card-top">
        <div class="story-card-identifiers"><span class="story-key-badge">${esc(story.key)}</span>${flag}</div>
        <div class="story-card-top-end" onclick="event.stopPropagation()">
          ${hasPoints ? `<span class="story-pts-badge">${esc(story.points)} pts</span>` : ""}
          <button type="button" class="story-card-toggle" aria-expanded="${expanded}" title="${expanded ? "Recolher card" : "Expandir card"}" aria-label="${expanded ? "Recolher" : "Expandir"} ${esc(story.key)}" onclick="toggleScrumCard('${esc(story.id)}')"><i class="fa-solid fa-chevron-${expanded ? "up" : "down"}" aria-hidden="true"></i></button>
        </div>
      </div>
      <div class="story-card-title">${esc(story.title)}</div>
      ${story.carryFrom ? `<div class="story-card-carry" title="Historia aberta de sprint anterior">${icon("clock-rotate-left", `veio da ${esc(story.carryFrom)}`)}</div>` : ""}
      ${expanded ? metaHtml(story, epic, blocked, blockedReason) : ""}
      <div class="story-card-foot"><div class="story-card-nav-btns" onclick="event.stopPropagation()">${stepButtons(story, previous, next)}${expanded ? extraButtons(story, blocked) : ""}</div></div>
    </article>`;
}
