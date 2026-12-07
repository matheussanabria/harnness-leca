// @ts-check
// Filtros compartilhados entre Kanban e Backlog (EP-05.05).
import { ds } from "./design-scrum-store.js";

export function isStoryBlocked(story) {
  return Boolean(story?.impediment?.active);
}

export function normalizeFilterText(value) {
  return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function currentStoryFilters() {
  return {
    query: ds.currentSearchQuery || "",
    assignee: ds.currentAssigneeFilter || "all",
    priority: ds.currentPriorityFilter || "all",
    lane: ds.currentLaneFilter || "all",
    onlyImpediments: Boolean(ds.onlyImpediments),
  };
}

/**
 * @param {any} story
 * @param {{ query?: string, assignee?: string, priority?: string, lane?: string, onlyImpediments?: boolean }} [filters]
 */
export function storyMatchesFilters(story, filters = {}) {
  if (filters.onlyImpediments && !isStoryBlocked(story)) return false;
  if (filters.assignee && filters.assignee !== "all" && String(story.assignee || "") !== filters.assignee) return false;
  if (filters.priority && filters.priority !== "all" && String(story.priority || "") !== filters.priority) return false;
  if (filters.lane && filters.lane !== "all" && story.laneId !== filters.lane) return false;
  const query = normalizeFilterText(filters.query);
  if (!query) return true;
  const haystack = normalizeFilterText([
    story.key,
    story.title,
    story.description,
    story.assignee,
    story.impediment?.reason,
  ].filter(Boolean).join(" "));
  return haystack.includes(query);
}

export function applyStoryFilters(stories = [], filters = {}) {
  return stories.filter((story) => storyMatchesFilters(story, filters));
}

export function storiesForSprint(stories = [], scrum = {}, selectedFilter = ds.selectedSprintFilter) {
  const current = selectedFilter || (scrum.activeSprintId ? "active" : "all");
  if (current === "all") return stories;
  const targetSprintId = current === "active" ? scrum.activeSprintId : current;
  const own = stories.filter((story) => story.sprintId === targetSprintId);
  return targetSprintId && targetSprintId === scrum.activeSprintId ? own.concat(carriedOver(stories, scrum, targetSprintId)) : own;
}

const NOT_CARRIED_LANES = new Set(["concluido", "backlog"]);

/** Historias abertas de sprints anteriores ainda ativas no Jira, com a sprint de origem em carryFrom. */
export function carriedOver(stories = [], scrum = {}, activeSprintId = scrum.activeSprintId) {
  const open = new Map((scrum.sprints || []).filter((sprint) => sprint.status === "active" && sprint.id !== activeSprintId).map((sprint) => [sprint.id, sprint.name]));
  return stories
    .filter((story) => open.has(story.sprintId) && story.status !== "done" && !NOT_CARRIED_LANES.has(story.laneId))
    .map((story) => ({ ...story, carryFrom: open.get(story.sprintId) }));
}

/**
 * @param {any} scrum
 * @param {{ scope?: "sprint" | "all", filters?: Record<string, any> }} [options]
 */
export function visibleStories(scrum = {}, { scope = "all", filters = currentStoryFilters() } = {}) {
  const stories = Array.isArray(scrum.stories) ? scrum.stories : [];
  const scoped = scope === "sprint" ? storiesForSprint(stories, scrum) : stories;
  return applyStoryFilters(scoped, filters);
}

export function listStoryAssignees(stories = []) {
  return [...new Set(stories.map((story) => String(story.assignee || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function listStoryPriorities(stories = []) {
  return [...new Set(stories.map((story) => String(story.priority || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/** Quantidade de filtros ativos (a busca conta como um). */
export function activeFilterCount(filters = currentStoryFilters()) {
  return [filters.query, filters.assignee !== "all", filters.priority !== "all", filters.lane !== "all", filters.onlyImpediments].filter(Boolean).length;
}
