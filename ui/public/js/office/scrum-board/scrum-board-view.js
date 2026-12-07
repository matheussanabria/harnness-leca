// @ts-check
// Markup of the lanes. Pure: state in, string out. Every dynamic value is escaped; icons are FontAwesome only.
import { esc } from "../../shared/dom.js";
import { groupByLane, lanesForView, viewStories } from "./scrum-board-model.js";
import { cardHtml } from "./scrum-board-card-view.js";
import { applyStoryFilters } from "../../modules/design-scrum-filters.js";
import { isLaneCollapsed } from "../../modules/design-scrum-prefs-model.js";

const ICON_RE = /^[a-z0-9-]{1,40}$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;

/**
 * @param {{ scrum: any, viewId: string, selectedId: string | null, busy: boolean, prefs?: any, filters?: any }} input
 */
export function boardHtml({ scrum, viewId, selectedId, busy, prefs, filters }) {
  const stories = applyStoryFilters(viewStories(scrum, viewId), filters || {});
  const groups = groupByLane(lanesForView(scrum, viewStories(scrum, viewId)), stories);
  const lanes = groups.map(({ lane, stories: items, points }) => {
    const icon = ICON_RE.test(String(lane.icon)) ? lane.icon : "circle";
    const color = COLOR_RE.test(String(lane.color)) ? lane.color : "#64748b";
    const collapsed = prefs ? isLaneCollapsed(prefs, lane.id) : false;
    const cards = collapsed ? "" : `<div class="sb-lane-body">${items.map((story) => cardHtml(scrum, story, story.id === selectedId, busy, prefs)).join("") || `<p class="sb-empty">Nenhuma historia</p>`}</div>`;
    return `<section class="sb-lane${collapsed ? " is-collapsed" : ""}" data-lane="${esc(lane.id)}" style="--lane-color:${color}" aria-label="${esc(lane.name)}">
      <header class="sb-lane-head"><button type="button" class="sb-lane-toggle" data-lane-toggle="${esc(lane.id)}" aria-expanded="${!collapsed}" title="${collapsed ? "Expandir raia" : "Recolher raia"}" aria-label="${collapsed ? "Expandir" : "Recolher"} raia ${esc(lane.name)}"><i class="fa-solid fa-chevron-${collapsed ? "right" : "down"}" aria-hidden="true"></i></button><i class="fa-solid fa-${icon}" aria-hidden="true"></i><span class="sb-lane-name">${esc(lane.name)}</span>${lane.visible === false ? `<span class="sb-chip" title="Raia oculta na configuracao, mostrada porque tem historias">Oculta</span>` : ""}<span class="sb-count" title="Historias">${items.length}</span><span class="sb-lane-points" title="Pontos">${points} pts</span></header>
      ${cards}
    </section>`;
  }).join("");
  return `<div class="sb-lanes${prefs ? ` density-${esc(prefs.density)}` : ""}">${lanes}</div>`;
}
