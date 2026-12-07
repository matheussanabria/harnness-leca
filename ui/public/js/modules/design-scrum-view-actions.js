// @ts-check
// Handlers de visualizacao do quadro: seletor de sprints, raias, cards, densidade e filtros extras.
// Mudam apenas preferencias de tela (persistidas no estado da tela); nunca gravam no historico de transicoes.
import { ds } from "./design-scrum-store.js";
import { renderCurrentScrumView } from "./design-scrum-view.js";
import { persistScrumState } from "./design-scrum-state.js";
import { renderSprintPickerList } from "./design-scrum-sprint-picker.js";
import { toggleLane, setAllLanes, toggleCard, setCardMode, setDensity } from "./design-scrum-prefs-model.js";

/** Aplica um novo conjunto de preferencias, redesenha e persiste. */
function updatePrefs(next, redraw = true) {
  ds.viewPrefs = next;
  if (redraw) renderCurrentScrumView();
  void persistScrumState({ prefs: next });
}

function refreshPickerList() {
  const list = document.getElementById("sprintPickerList");
  const scrum = ds.currentScrumData;
  if (!list || !scrum) return;
  list.innerHTML = renderSprintPickerList(scrum, ds.selectedSprintFilter || "active", ds.sprintPicker.query);
}

function laneIds() {
  return (ds.currentScrumData?.lanes || []).map((lane) => lane.id);
}

export function registerViewActions() {
  const w = /** @type {any} */ (window);
  w.toggleSprintPicker = () => {
    ds.sprintPicker = { open: !ds.sprintPicker.open, query: "" };
    renderCurrentScrumView();
    document.getElementById("sprintPickerSearch")?.focus();
  };
  w.onSprintPickerSearch = (value) => {
    ds.sprintPicker.query = String(value || "");
    refreshPickerList();
  };
  w.pickScrumSprint = (sprintId) => {
    ds.sprintPicker = { open: false, query: "" };
    void w.onSelectSprintChange(sprintId);
  };
  w.toggleHideCompletedSprints = () => {
    updatePrefs({ ...ds.viewPrefs, hideCompleted: !ds.viewPrefs.hideCompleted });
    document.getElementById("sprintPickerSearch")?.focus();
  };
  w.toggleSprintOrder = () => {
    updatePrefs({ ...ds.viewPrefs, sprintOrder: ds.viewPrefs.sprintOrder === "desc" ? "asc" : "desc" });
  };

  w.toggleScrumLane = (laneId) => updatePrefs(toggleLane(ds.viewPrefs, laneId));
  w.setAllScrumLanes = (collapsed) => updatePrefs(setAllLanes(ds.viewPrefs, laneIds(), Boolean(collapsed)));
  w.toggleScrumCard = (storyId) => updatePrefs(toggleCard(ds.viewPrefs, storyId));
  w.setScrumCardMode = (mode) => updatePrefs(setCardMode(ds.viewPrefs, mode));
  w.setScrumDensity = (density) => updatePrefs(setDensity(ds.viewPrefs, density));

  w.onScrumPriorityFilterChange = (value) => {
    ds.currentPriorityFilter = value;
    renderCurrentScrumView();
    void persistScrumState({ priorityFilter: value });
  };
  w.onScrumLaneFilterChange = (value) => {
    ds.currentLaneFilter = value;
    renderCurrentScrumView();
    void persistScrumState({ laneFilter: value });
  };

  // Fecha o painel do seletor ao clicar fora ou com Escape.
  const closePicker = () => {
    if (!ds.sprintPicker.open) return;
    ds.sprintPicker = { open: false, query: "" };
    renderCurrentScrumView();
  };
  document.addEventListener("click", (event) => {
    if (ds.sprintPicker.open && !(/** @type {Element} */ (event.target)).closest?.(".sprint-picker")) closePicker();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePicker(); });
}
