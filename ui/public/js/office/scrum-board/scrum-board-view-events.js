// @ts-check
// Event routing of the view-only controls (picker, filters, lanes, cards, density). Returns true when it handled the event.
import { pickerListHtml } from "./scrum-board-picker-view.js";

const attr = (/** @type {Element | null} */ node, /** @type {string} */ name) => node?.getAttribute(name) ?? null;

/** @param {Element} target @param {ReturnType<typeof import("./scrum-board-controller.js").createBoardController>} controller */
export function handleViewClick(target, controller) {
  const { controls } = controller;
  const closest = (/** @type {string} */ selector) => target.closest(selector);
  const pick = closest("[data-pick]");
  if (pick) { controller.selectView(/** @type {string} */ (attr(pick, "data-pick"))); return true; }
  if (closest("[data-picker-toggle]")) { controls.togglePicker(); return true; }
  if (closest("[data-picker-order]")) { controls.toggleSprintOrder(); return true; }
  const laneToggle = closest("[data-lane-toggle]");
  if (laneToggle) { controls.toggleLane(/** @type {string} */ (attr(laneToggle, "data-lane-toggle"))); return true; }
  const cardToggle = closest("[data-card-toggle]");
  if (cardToggle) { controls.toggleCard(/** @type {string} */ (attr(cardToggle, "data-card-toggle"))); return true; }
  const all = closest("[data-lanes-all]");
  if (all) { controls.setAllLanes(attr(all, "data-lanes-all") === "collapse"); return true; }
  const mode = closest("[data-card-mode]");
  if (mode) { controls.setCardMode(/** @type {string} */ (attr(mode, "data-card-mode"))); return true; }
  const density = closest("[data-density]");
  if (density) { controls.setDensity(/** @type {string} */ (attr(density, "data-density"))); return true; }
  if (closest("[data-filters-toggle]")) { controls.toggleFilters(); return true; }
  if (closest("[data-filters-clear]")) { controls.clearFilters(); return true; }
  if (controls.view.pickerOpen && !closest(".sb-picker")) { controls.closePicker(); }
  return false;
}

/** @param {Element} target @param {ReturnType<typeof import("./scrum-board-controller.js").createBoardController>} controller */
export function handleViewChange(target, controller) {
  const { controls } = controller;
  if (target.matches("[data-picker-hide]")) { controls.toggleHideCompleted(); return true; }
  const filter = target.closest("[data-filter]");
  if (filter && !(filter instanceof HTMLInputElement && filter.type === "search")) {
    const input = /** @type {any} */ (filter);
    controls.setFilter(/** @type {string} */ (attr(filter, "data-filter")), input.type === "checkbox" ? input.checked : input.value);
    return true;
  }
  return false;
}

/** Typing: the picker list and the search box update without redrawing the whole board (keeps focus). */
export function handleViewInput(el, target, controller) {
  const { controls } = controller;
  const input = /** @type {HTMLInputElement} */ (target);
  if (target.matches("[data-picker-search]")) {
    controls.view.pickerQuery = input.value;
    const list = el.querySelector("[data-picker-list]");
    if (list && controller.state.scrum) list.innerHTML = pickerListHtml({ scrum: controller.state.scrum, viewId: controller.state.viewId, query: input.value, prefs: controls.prefs() });
    return true;
  }
  if (target.matches('[data-filter="query"]')) { controls.setFilter("query", input.value); return true; }
  return false;
}
