// @ts-check
// View-only controls of the office board: sprint picker, filters and the persisted display preferences.
// Nothing here talks to the server about stories; preferences go through the injected store.
import { toggleLane, setAllLanes, toggleCard, setCardMode, setDensity } from "../../modules/design-scrum-prefs-model.js";

export const NO_FILTERS = Object.freeze({ query: "", assignee: "all", priority: "all", lane: "all", onlyImpediments: false });

/**
 * @param {{ prefsStore: { get: () => any, set: (next: any) => void }, emit: () => void, laneIds: () => string[] }} options
 */
export function createViewControls({ prefsStore, emit, laneIds }) {
  const view = {
    pickerOpen: false,
    pickerQuery: "",
    filtersOpen: false,
    filters: { ...NO_FILTERS },
  };
  const update = (/** @type {(prefs: any) => any} */ change) => { prefsStore.set(change(prefsStore.get())); emit(); };

  return {
    view,
    prefs: () => prefsStore.get(),
    togglePicker() { view.pickerOpen = !view.pickerOpen; view.pickerQuery = ""; emit(); },
    closePicker() { if (view.pickerOpen) { view.pickerOpen = false; view.pickerQuery = ""; emit(); } },
    setPickerQuery(/** @type {string} */ query) { view.pickerQuery = String(query || ""); emit(); },
    toggleHideCompleted: () => update((prefs) => ({ ...prefs, hideCompleted: !prefs.hideCompleted })),
    toggleSprintOrder: () => update((prefs) => ({ ...prefs, sprintOrder: prefs.sprintOrder === "desc" ? "asc" : "desc" })),
    toggleLane: (/** @type {string} */ id) => update((prefs) => toggleLane(prefs, id)),
    setAllLanes: (/** @type {boolean} */ collapsed) => update((prefs) => setAllLanes(prefs, laneIds(), collapsed)),
    toggleCard: (/** @type {string} */ id) => update((prefs) => toggleCard(prefs, id)),
    setCardMode: (/** @type {string} */ mode) => update((prefs) => setCardMode(prefs, mode)),
    setDensity: (/** @type {string} */ density) => update((prefs) => setDensity(prefs, density)),
    toggleFilters() { view.filtersOpen = !view.filtersOpen; emit(); },
    setFilter(/** @type {string} */ name, /** @type {any} */ value) {
      if (!(name in NO_FILTERS)) return;
      view.filters = { ...view.filters, [name]: value };
      emit();
    },
    clearFilters() { view.filters = { ...NO_FILTERS }; emit(); },
  };
}
