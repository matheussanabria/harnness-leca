// @ts-check
// Estado compartilhado de design-scrum (mutável, importado pelos módulos).

import { normalizePrefs } from "./design-scrum-prefs-model.js";

export const ds = {
  viewPrefs: normalizePrefs(null), // preferencias de visualizacao (EP: UX do quadro)
  sprintPicker: { open: false, query: "" }, // estado transitorio do seletor
  currentScrumData: null,
  currentScrumTab: "sprint", // 'sprint' | 'backlog' | 'epics' | 'coordination'
  coordinationPayload: null, // last GET /coordination/lanes result
  currentEpicFilter: "all",
  currentSearchQuery: "",
  currentAssigneeFilter: "all",
  onlyImpediments: false,
  currentPriorityFilter: "all",
  currentLaneFilter: "all",
  selectedSprintFilter: "active", // 'active' | 'all' | sprintId
  selectedStoryId: null,
  storyDrawerReturnFocus: null,
};
