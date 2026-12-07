// @ts-check
// Markup of one story card, compact or expanded. Pure and escaped; only fields of the story model are shown.
import { esc } from "../../shared/dom.js";
import { laneTargets } from "./scrum-board-model.js";
import { isCardExpanded } from "../../modules/design-scrum-prefs-model.js";

/** @param {any} scrum @param {string} laneId */
const laneName = (scrum, laneId) => (scrum.lanes || []).find((lane) => lane.id === laneId)?.name || laneId;

/** @param {any} scrum @param {any} story @param {boolean} busy */
function moveButtons(scrum, story, busy) {
  const { backward, forward } = laneTargets(scrum, story);
  const button = (/** @type {string | null} */ to, /** @type {string} */ icon, /** @type {string} */ label) => to
    ? `<button type="button" class="sb-move" data-move="${esc(story.id)}" data-to="${esc(to)}" title="${esc(`${label}: ${laneName(scrum, to)}`)}" aria-label="${esc(`${label}: ${laneName(scrum, to)}`)}"${busy ? " disabled" : ""}><i class="fa-solid ${icon}" aria-hidden="true"></i></button>`
    : `<button type="button" class="sb-move" disabled aria-hidden="true" tabindex="-1"><i class="fa-solid ${icon}" aria-hidden="true"></i></button>`;
  return `<span class="sb-moves">${button(backward, "fa-arrow-left", "Voltar para")}${button(forward, "fa-arrow-right", "Avancar para")}</span>`;
}

/** Extra metadata of the expanded card: epic, source status, assignee, priority, criteria and links, when present. */
function detailsHtml(scrum, story) {
  const epic = (scrum.epics || []).find((item) => item.id === story.epicId);
  const criteria = story.acceptanceCriteriaCount ?? story.acceptanceCriteria?.length ?? 0;
  const relations = story.relationshipCount ?? story.relationships?.length ?? 0;
  const chip = (/** @type {string} */ icon, /** @type {string} */ text, /** @type {string} */ title) => `<span class="sb-chip" title="${esc(title)}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i> ${esc(text)}</span>`;
  return `<div class="sb-meta sb-meta-extra">
    ${epic ? chip("layer-group", epic.title, "Epico") : ""}
    ${story.sourceStatus?.name ? chip("circle-dot", story.sourceStatus.name, "Status de origem") : ""}
    ${story.assignee ? chip("user", story.assignee, "Responsavel") : ""}
    ${story.priority ? chip("flag", story.priority, "Prioridade") : ""}
    ${criteria ? chip("list-check", String(criteria), "Criterios de aceite") : ""}
    ${relations ? chip("link", String(relations), "Dependencias e relacionamentos") : ""}
  </div>`;
}

/** @param {any} scrum @param {any} story @param {boolean} selected @param {boolean} busy @param {any} prefs */
export function cardHtml(scrum, story, selected, busy, prefs) {
  const expanded = prefs ? isCardExpanded(prefs, story.id) : true;
  const blocked = Boolean(story.impediment?.active);
  const draft = story.maturity && story.maturity !== "ready";
  const label = `${story.key || story.id}: ${story.title}`;
  return `<article class="sb-card ${expanded ? "is-expanded" : "is-compact"}${blocked ? " is-blocked" : ""}${selected ? " is-selected" : ""}" draggable="true" tabindex="0" role="button" data-story="${esc(story.id)}" aria-label="${esc(label)}" aria-pressed="${selected}">
    <div class="sb-card-top"><span class="sb-key">${esc(story.key || story.id)}</span><span class="sb-card-end">${story.points != null ? `<span class="sb-points">${esc(String(story.points))} pts</span>` : ""}<button type="button" class="sb-card-toggle" data-card-toggle="${esc(story.id)}" aria-expanded="${expanded}" title="${expanded ? "Recolher card" : "Expandir card"}" aria-label="${expanded ? "Recolher" : "Expandir"} ${esc(story.key || story.id)}"><i class="fa-solid fa-chevron-${expanded ? "up" : "down"}" aria-hidden="true"></i></button></span></div>
    <div class="sb-title">${esc(story.title)}</div>
    ${story.carryFrom ? `<div class="sb-chip is-carry" title="Historia aberta de sprint anterior"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> veio da ${esc(story.carryFrom)}</div>` : ""}
    ${expanded ? detailsHtml(scrum, story) : ""}
    <div class="sb-meta">
      ${blocked ? `<span class="sb-chip is-danger"><i class="fa-solid fa-ban" aria-hidden="true"></i> impedida</span>` : ""}
      ${draft ? `<span class="sb-chip"><i class="fa-solid fa-seedling" aria-hidden="true"></i> ${esc(story.maturity)}</span>` : ""}
      ${moveButtons(scrum, story, busy)}
    </div>
  </article>`;
}
